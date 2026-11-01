import neo4j, { Driver } from "neo4j-driver";

const uri = process.env.NEO4J_URI || "neo4j://localhost:7687";
const user = process.env.NEO4J_USERNAME || "neo4j";
const password = process.env.NEO4J_PASSWORD || "";
const databaseName = process.env.NEO4J_DATABASE || "neo4j";

let driver: Driver | null = null;

export function getNeo4jDriver(): Driver | null {
  if (!driver) {
    try {
      driver = neo4j.driver(uri, neo4j.auth.basic(user, password), {
        maxConnectionLifetime: 3 * 60 * 1000,
        maxConnectionPoolSize: 50,
        connectionAcquisitionTimeout: 5000,
      });
    } catch (err) {
      console.warn("Neo4j driver init warning:", err);
    }
  }
  return driver;
}

export async function runCypherQuery(query: string, params: Record<string, any> = {}) {
  const drv = getNeo4jDriver();
  if (!drv) {
    console.warn("Neo4j driver unavailable, skipping Cypher execution.");
    return [];
  }
  const session = drv.session({ database: databaseName });
  try {
    const result = await session.run(query, params);
    return result.records;
  } catch (error) {
    console.error("Cypher Query Error:", error);
    return [];
  } finally {
    await session.close();
  }
}

// Graph Relationship Helpers per PRD Specification
export async function syncTeacherManagesClass(teacherId: string, classId: string) {
  const cypher = `
    MERGE (t:Teacher {id: $teacherId})
    MERGE (c:Class {id: $classId})
    MERGE (t)-[:MANAGES]->(c)
  `;
  return await runCypherQuery(cypher, { teacherId, classId });
}

export async function syncStudentEnrolledInClass(studentId: string, classId: string) {
  const cypher = `
    MERGE (s:Student {id: $studentId})
    MERGE (c:Class {id: $classId})
    MERGE (s)-[:ENROLLED_IN]->(c)
  `;
  return await runCypherQuery(cypher, { studentId, classId });
}

export async function recordStudentSkillScore(studentId: string, skillId: string, score: number) {
  const cypher = `
    MERGE (s:Student {id: $studentId})
    MERGE (sk:SkillNode {id: $skillId})
    MERGE (s)-[r:LEARNED]->(sk)
    ON CREATE SET r.score = $score, r.date = datetime()
    ON MATCH SET r.score = $score, r.date = datetime()
  `;
  return await runCypherQuery(cypher, { studentId, skillId, score });
}

export async function syncCourseExam(courseId: string, courseTitle: string, examId: string, examTitle: string) {
  const cypher = `
    MERGE (c:Course {id: $courseId})
    SET c.title = $courseTitle
    MERGE (e:Exam {id: $examId})
    SET e.title = $examTitle
    MERGE (c)-[:HAS_EXAM]->(e)
  `;
  return await runCypherQuery(cypher, { courseId, courseTitle, examId, examTitle });
}

export async function getExamCourseMapping() {
  const cypher = `
    MATCH (c:Course)-[:HAS_EXAM]->(e:Exam)
    RETURN e.id AS examId, c.id AS courseId, c.title AS courseTitle
  `;
  const records = await runCypherQuery(cypher);
  return records.map(r => ({
    examId: r.get("examId") as string,
    courseId: r.get("courseId") as string,
    courseTitle: r.get("courseTitle") as string,
  }));
}

export async function syncCandidateAppliedForClass(
  candidate: { id?: string; name: string; email: string; phone?: string },
  classId: string,
  submissionId: string,
  score?: number
) {
  const cypher = `
    MERGE (s:Student {email: $email})
    ON CREATE SET s.id = $id, s.name = $name, s.phone = $phone, s.created_at = datetime()
    ON MATCH SET s.name = $name, s.phone = $phone
    MERGE (c:Class {id: $classId})
    MERGE (s)-[r:APPLIED_FOR]->(c)
    SET r.submission_id = $submissionId, r.score = $score, r.status = 'PENDING', r.applied_at = datetime()
  `;
  return await runCypherQuery(cypher, {
    id: candidate.id || candidate.email,
    name: candidate.name,
    email: candidate.email,
    phone: candidate.phone || "",
    classId,
    submissionId,
    score: score || 0,
  });
}

export async function getEnrolledStudentsForClass(classId: string) {
  const cypher = `
    MATCH (s:Student)-[:ENROLLED_IN]->(c:Class {id: $classId})
    RETURN s.id AS id, s.name AS name, s.email AS email, s.phone AS phone, toString(s.created_at) AS created_at
  `;
  const records = await runCypherQuery(cypher, { classId });
  return records.map((r) => ({
    id: r.get("id"),
    name: r.get("name"),
    email: r.get("email"),
    phone: r.get("phone"),
    created_at: r.get("created_at"),
  }));
}

