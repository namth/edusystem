import { queryPg } from "@/lib/db-pg";
import { runCypherQuery, getNeo4jDriver } from "@/lib/neo4j";
import Redis from "ioredis";

const REDIS_URL = process.env.REDIS_URL || "redis://127.0.0.1:6379";
const LOCK_KEY = "lock:graph-reconcile";
const LOCK_TTL_SECONDS = 300; // 5 minutes

let redis: Redis | null = null;
function getRedisClient(): Redis {
  if (!redis) {
    redis = new Redis(REDIS_URL, {
      maxRetriesPerRequest: 1,
      connectTimeout: 2000,
      lazyConnect: true,
    });
  }
  return redis;
}

export interface ServiceHealth {
  postgres: { status: "CONNECTED" | "ERROR"; latencyMs: number; error?: string };
  neo4j: { status: "CONNECTED" | "ERROR"; latencyMs: number; error?: string };
  redis: { status: "ACTIVE" | "OFFLINE"; latencyMs: number; queueLength?: number };
}

export interface DiscrepancyMetrics {
  courses: { postgres: number; neo4j: number; discrepancy: number };
  classes: { postgres: number; neo4j: number; discrepancy: number };
  exams: { postgres: number; neo4j: number; discrepancy: number };
  students: { postgres: number; neo4j: number; discrepancy: number };
}

export interface SyncAuditLogItem {
  id: string;
  action: string;
  status: string;
  entities_healed: any;
  executed_by?: string | null;
  execution_duration_ms: number;
  error_message?: string | null;
  created_at: string;
}

/**
 * 1. Health Check for all 3 Storage & Queue services
 */
export async function checkStorageHealth(): Promise<ServiceHealth> {
  const result: ServiceHealth = {
    postgres: { status: "ERROR", latencyMs: 0 },
    neo4j: { status: "ERROR", latencyMs: 0 },
    redis: { status: "OFFLINE", latencyMs: 0 },
  };

  // Check PostgreSQL
  const pgStart = Date.now();
  try {
    await queryPg("SELECT 1;");
    result.postgres = { status: "CONNECTED", latencyMs: Date.now() - pgStart };
  } catch (err: any) {
    result.postgres = { status: "ERROR", latencyMs: Date.now() - pgStart, error: err.message };
  }

  // Check Neo4j
  const neoStart = Date.now();
  try {
    const drv = getNeo4jDriver();
    if (drv) {
      await runCypherQuery("RETURN 1 AS ping;");
      result.neo4j = { status: "CONNECTED", latencyMs: Date.now() - neoStart };
    } else {
      result.neo4j = { status: "ERROR", latencyMs: Date.now() - neoStart, error: "Driver not initialized" };
    }
  } catch (err: any) {
    result.neo4j = { status: "ERROR", latencyMs: Date.now() - neoStart, error: err.message };
  }

  // Check Redis
  const redisStart = Date.now();
  try {
    const r = getRedisClient();
    if (r.status !== "ready" && r.status !== "connecting") {
      await r.connect().catch(() => {});
    }
    const pong = await r.ping();
    if (pong === "PONG") {
      result.redis = { status: "ACTIVE", latencyMs: Date.now() - redisStart };
    }
  } catch {
    result.redis = { status: "OFFLINE", latencyMs: Date.now() - redisStart };
  }

  return result;
}

/**
 * 2. Audit Discrepancies between PostgreSQL and Neo4j
 */
export async function auditGraphIntegrity(): Promise<{
  health: ServiceHealth;
  metrics: DiscrepancyMetrics;
  lastSyncLog: SyncAuditLogItem | null;
}> {
  const health = await checkStorageHealth();

  // Query PostgreSQL Counts
  const [pgCoursesRes, pgClassesRes, pgExamsRes, pgStudentsRes] = await Promise.all([
    queryPg("SELECT count(*)::int AS cnt FROM courses;").catch(() => ({ rows: [{ cnt: 0 }] })),
    queryPg("SELECT count(*)::int AS cnt FROM classes;").catch(() => ({ rows: [{ cnt: 0 }] })),
    queryPg("SELECT count(*)::int AS cnt FROM exams;").catch(() => ({ rows: [{ cnt: 0 }] })),
    queryPg("SELECT count(*)::int AS cnt FROM users WHERE role = 'STUDENT';").catch(() => ({ rows: [{ cnt: 0 }] })),
  ]);

  const pgCourses = Number(pgCoursesRes.rows[0]?.cnt || 0);
  const pgClasses = Number(pgClassesRes.rows[0]?.cnt || 0);
  const pgExams = Number(pgExamsRes.rows[0]?.cnt || 0);
  const pgStudents = Number(pgStudentsRes.rows[0]?.cnt || 0);

  // Query Neo4j Counts
  let neoCourses = 0;
  let neoClasses = 0;
  let neoExams = 0;
  let neoStudents = 0;

  if (health.neo4j.status === "CONNECTED") {
    try {
      const records = await runCypherQuery(`
        CALL { MATCH (c:Course) RETURN count(c) AS cCnt }
        CALL { MATCH (cls:Class) RETURN count(cls) AS clsCnt }
        CALL { MATCH (e:Exam) RETURN count(e) AS eCnt }
        CALL { MATCH (s:Student) RETURN count(s) AS sCnt }
        RETURN cCnt, clsCnt, eCnt, sCnt;
      `);

      if (records.length > 0) {
        const row = records[0];
        neoCourses = Number(row.get("cCnt")?.low ?? row.get("cCnt") ?? 0);
        neoClasses = Number(row.get("clsCnt")?.low ?? row.get("clsCnt") ?? 0);
        neoExams = Number(row.get("eCnt")?.low ?? row.get("eCnt") ?? 0);
        neoStudents = Number(row.get("sCnt")?.low ?? row.get("sCnt") ?? 0);
      }
    } catch (e) {
      console.warn("Audit Neo4j counts warning:", e);
    }
  }

  const metrics: DiscrepancyMetrics = {
    courses: { postgres: pgCourses, neo4j: neoCourses, discrepancy: neoCourses - pgCourses },
    classes: { postgres: pgClasses, neo4j: neoClasses, discrepancy: neoClasses - pgClasses },
    exams: { postgres: pgExams, neo4j: neoExams, discrepancy: neoExams - pgExams },
    students: { postgres: pgStudents, neo4j: neoStudents, discrepancy: neoStudents - pgStudents },
  };

  // Get Last Sync Log
  let lastSyncLog: SyncAuditLogItem | null = null;
  try {
    const logRes = await queryPg(
      "SELECT * FROM sync_audit_logs ORDER BY created_at DESC LIMIT 1;"
    );
    if (logRes.rows.length > 0) {
      lastSyncLog = logRes.rows[0];
    }
  } catch {}

  return { health, metrics, lastSyncLog };
}

/**
 * 3. Distributed Redis Lock for Concurrency Guard
 */
export async function acquireReconciliationLock(): Promise<boolean> {
  try {
    const r = getRedisClient();
    if (r.status !== "ready" && r.status !== "connecting") {
      await r.connect().catch(() => {});
    }
    const res = await r.set(LOCK_KEY, "locked", "EX", LOCK_TTL_SECONDS, "NX");
    return res === "OK";
  } catch {
    // If Redis fails, allow execution but log warning
    return true;
  }
}

export async function releaseReconciliationLock(): Promise<void> {
  try {
    const r = getRedisClient();
    await r.del(LOCK_KEY);
  } catch {}
}

/**
 * 4. Full Reconcile & Self-Healing Execution (Core Entities Only)
 */
export async function executeReconciliation(options: {
  action: "FULL_SYNC" | "PURGE_ORPHANS" | "SCHEDULED_RECONCILE";
  executedBy?: string | null;
  batchSize?: number;
}): Promise<{
  success: boolean;
  durationMs: number;
  merged: { courses: number; classes: number; exams: number; relationships: number };
  purgedOrphans: { courses: number; classes: number; exams: number };
  message: string;
}> {
  const startTime = Date.now();
  const isLocked = await acquireReconciliationLock();
  if (!isLocked) {
    throw new Error("Tiến trình đối soát đang được chạy bởi một phiên khác. Vui lòng thử lại sau!");
  }

  const merged = { courses: 0, classes: 0, exams: 0, relationships: 0 };
  const purgedOrphans = { courses: 0, classes: 0, exams: 0 };
  let status: "SUCCESS" | "FAILED" = "SUCCESS";
  let errorMessage: string | null = null;

  try {
    // A. FETCH VALID POSTGRES ENTITIES
    const [coursesRes, classesRes, examsRes] = await Promise.all([
      queryPg("SELECT id, title, description, curriculum, created_by FROM courses;"),
      queryPg("SELECT id, name, code, teacher_id, course_id FROM classes;"),
      queryPg("SELECT id, title, duration_minutes FROM exams;"),
    ]);

    const validCourses = coursesRes.rows;
    const validClasses = classesRes.rows;
    const validExams = examsRes.rows;

    const validCourseIds = validCourses.map((c: any) => String(c.id));
    const validClassIds = validClasses.map((cls: any) => String(cls.id));
    const validExamIds = validExams.map((e: any) => String(e.id));

    // B. PURGE ORPHAN NODES (IF REQUESTED)
    if (options.action === "FULL_SYNC" || options.action === "PURGE_ORPHANS" || options.action === "SCHEDULED_RECONCILE") {
      // 1. Purge Orphan Courses
      const purgeCoursesCypher = `
        MATCH (c:Course)
        WHERE NOT c.id IN $validCourseIds
        DETACH DELETE c
        RETURN count(c) AS purgedCount;
      `;
      const pCourseRes = await runCypherQuery(purgeCoursesCypher, { validCourseIds });
      if (pCourseRes.length > 0) {
        purgedOrphans.courses = Number(pCourseRes[0].get("purgedCount")?.low ?? pCourseRes[0].get("purgedCount") ?? 0);
      }

      // 2. Purge Orphan Classes
      const purgeClassesCypher = `
        MATCH (cls:Class)
        WHERE NOT cls.id IN $validClassIds
        DETACH DELETE cls
        RETURN count(cls) AS purgedCount;
      `;
      const pClassRes = await runCypherQuery(purgeClassesCypher, { validClassIds });
      if (pClassRes.length > 0) {
        purgedOrphans.classes = Number(pClassRes[0].get("purgedCount")?.low ?? pClassRes[0].get("purgedCount") ?? 0);
      }

      // 3. Purge Orphan Exams
      const purgeExamsCypher = `
        MATCH (e:Exam)
        WHERE NOT e.id IN $validExamIds
        DETACH DELETE e
        RETURN count(e) AS purgedCount;
      `;
      const pExamRes = await runCypherQuery(purgeExamsCypher, { validExamIds });
      if (pExamRes.length > 0) {
        purgedOrphans.exams = Number(pExamRes[0].get("purgedCount")?.low ?? pExamRes[0].get("purgedCount") ?? 0);
      }
    }

    // C. MERGE MISSING NODES & RELATIONSHIPS (IF FULL_SYNC OR SCHEDULED)
    if (options.action === "FULL_SYNC" || options.action === "SCHEDULED_RECONCILE") {
      // 1. Sync Courses & Exams
      for (const course of validCourses) {
        await runCypherQuery(
          `MERGE (c:Course {id: $id}) SET c.title = $title`,
          { id: String(course.id), title: course.title || "Khóa Học" }
        );
        merged.courses++;

        // Parse curriculum tree items to connect Exam relationships
        let curriculumItems: any[] = [];
        if (Array.isArray(course.curriculum)) {
          curriculumItems = course.curriculum;
        } else if (typeof course.curriculum === "string") {
          try {
            curriculumItems = JSON.parse(course.curriculum || "[]");
          } catch {}
        }

        for (const item of curriculumItems) {
          const examId = item.exam_id || item.examId;
          if (examId && validExamIds.includes(String(examId))) {
            await runCypherQuery(
              `
              MERGE (c:Course {id: $courseId})
              MERGE (e:Exam {id: $examId})
              SET e.title = $examTitle
              MERGE (c)-[:HAS_EXAM]->(e)
              `,
              {
                courseId: String(course.id),
                examId: String(examId),
                examTitle: item.title || "Bài thi lộ trình",
              }
            );
            merged.relationships++;
          }
        }
      }

      // 2. Sync Exams independently
      for (const exam of validExams) {
        await runCypherQuery(
          `MERGE (e:Exam {id: $id}) SET e.title = $title, e.duration = $duration`,
          { id: String(exam.id), title: exam.title, duration: exam.duration_minutes || 60 }
        );
        merged.exams++;
      }

      // 3. Sync Classes, Teacher MANAGES, and Course BASED_ON
      for (const cls of validClasses) {
        const classId = String(cls.id);
        const teacherId = cls.teacher_id ? String(cls.teacher_id) : "";
        const courseId = cls.course_id ? String(cls.course_id) : "";

        await runCypherQuery(
          `
          MERGE (cls:Class {id: $classId})
          SET cls.name = $name, cls.code = $code
          WITH cls
          WHERE $teacherId <> ''
          MERGE (t:Teacher {id: $teacherId})
          MERGE (t)-[:MANAGES]->(cls)
          `,
          { classId, name: cls.name, code: cls.code, teacherId }
        );

        if (courseId && validCourseIds.includes(courseId)) {
          await runCypherQuery(
            `
            MERGE (cls:Class {id: $classId})
            MERGE (c:Course {id: $courseId})
            MERGE (cls)-[:BASED_ON]->(c)
            `,
            { classId, courseId }
          );
          merged.relationships++;
        }
        merged.classes++;
      }

      // 4. Sync Enrolled Students (from submissions or users)
      const enrolledRes = await queryPg(`
        SELECT DISTINCT student_id, class_id 
        FROM submissions 
        WHERE student_id IS NOT NULL AND class_id IS NOT NULL;
      `).catch(() => ({ rows: [] }));

      for (const row of enrolledRes.rows) {
        await runCypherQuery(
          `
          MERGE (s:Student {id: $studentId})
          MERGE (cls:Class {id: $classId})
          MERGE (s)-[:ENROLLED_IN]->(cls)
          `,
          { studentId: String(row.student_id), classId: String(row.class_id) }
        );
        merged.relationships++;
      }
    }
  } catch (err: any) {
    status = "FAILED";
    errorMessage = err.message || "Lỗi không xác định khi thực hiện đối soát.";
    console.error("Reconciliation error:", err);
  } finally {
    await releaseReconciliationLock();
  }

  const durationMs = Date.now() - startTime;

  // Insert Audit Log
  try {
    await queryPg(
      `
      INSERT INTO sync_audit_logs (
        action, status, entities_healed, executed_by, execution_duration_ms, error_message
      ) VALUES ($1, $2, $3, $4, $5, $6);
      `,
      [
        options.action,
        status,
        JSON.stringify({ merged, purgedOrphans }),
        options.executedBy || null,
        durationMs,
        errorMessage,
      ]
    );
  } catch (logErr) {
    console.warn("Write sync_audit_logs error:", logErr);
  }

  if (status === "FAILED") {
    throw new Error(errorMessage || "Tiến trình đối soát thất bại.");
  }

  return {
    success: true,
    durationMs,
    merged,
    purgedOrphans,
    message:
      options.action === "PURGE_ORPHANS"
        ? `Đã dọn dẹp ${purgedOrphans.courses + purgedOrphans.classes + purgedOrphans.exams} node mồ côi khỏi Neo4j!`
        : `Đã đối soát & tái lập đồng bộ thành công ${merged.courses} khóa học, ${merged.classes} lớp học và ${merged.relationships} quan hệ!`,
  };
}
