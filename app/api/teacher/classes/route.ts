import { NextResponse } from "next/server";
import { queryPg } from "@/lib/db-pg";
import { getAuthenticatedUserFromCookie } from "@/lib/auth";

export async function GET(req: Request) {
  try {
    const authUser = await getAuthenticatedUserFromCookie();
    if (!authUser) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const classId = searchParams.get("classId");

    if (!classId) {
      let sql = `
        SELECT c.*, co.title AS course_title, co.description AS course_description, co.curriculum AS course_curriculum
        FROM classes c
        LEFT JOIN courses co ON c.course_id::text = co.id::text
        ORDER BY c.created_at DESC;
      `;
      let params: any[] = [];
      if (authUser.role === "TEACHER") {
        sql = `
          SELECT c.*, co.title AS course_title, co.description AS course_description, co.curriculum AS course_curriculum
          FROM classes c
          LEFT JOIN courses co ON c.course_id::text = co.id::text
          WHERE c.teacher_id = $1
          ORDER BY c.created_at DESC;
        `;
        params = [authUser.userId];
      }
      const res = await queryPg(sql, params);
      return NextResponse.json({ success: true, classes: res.rows });
    }

    // Fetch detail for specific class
    const classRes = await queryPg(`SELECT * FROM classes WHERE id = $1;`, [classId]);
    let cls = classRes.rows[0];

    if (!cls) {
      // Create fallback record if missing
      const newClassId = classId;
      await queryPg(
        `INSERT INTO classes (id, name, code, teacher_id, max_slots, schedule, status) 
         VALUES ($1, $2, $3, $4, 30, $5, 'ACTIVE') ON CONFLICT (id) DO NOTHING;`,
        [newClassId, `Lớp ${newClassId}`, `CODE_${newClassId.slice(-4)}`, authUser.userId, "Thứ 2 - Thứ 4 - Thứ 6 (18:00 - 20:00)"]
      );
      const reFetch = await queryPg(`SELECT * FROM classes WHERE id = $1;`, [classId]);
      cls = reFetch.rows[0] || {
        id: classId,
        name: `Lớp ${classId}`,
        code: `CODE_${classId.slice(-4)}`,
        teacher_id: authUser.userId,
        schedule: "Thứ 2 - Thứ 4 - Thứ 6 (18:00 - 20:00)",
        max_slots: 30,
        course_id: null,
        unlocked_progress: [],
      };
    }

    // Fetch enrolled students from Neo4j Graph + PostgreSQL verified submissions
    let students: any[] = [];
    try {
      const { getEnrolledStudentsForClass } = await import("@/lib/neo4j");
      const graphStudents = await getEnrolledStudentsForClass(classId);
      if (Array.isArray(graphStudents) && graphStudents.length > 0) {
        students = graphStudents;
      }
    } catch (graphErr) {
      console.warn("Neo4j enrolled students fetch warning:", graphErr);
    }

    // Supplement with students who have active submissions in this class
    try {
      const subStudentsRes = await queryPg(
        `SELECT DISTINCT u.id, u.name, u.email, u.phone, u.created_at 
         FROM users u 
         JOIN submissions s ON u.id = s.student_id 
         WHERE s.class_id = $1;`,
        [classId]
      );
      const existingIds = new Set(students.map(s => s.id));
      for (const st of subStudentsRes.rows) {
        if (!existingIds.has(st.id)) {
          students.push(st);
          existingIds.add(st.id);
        }
      }
    } catch (subErr) {
      console.warn("Submissions student query warning:", subErr);
    }

    // Fetch bound course if any
    let course = null;
    let curriculumItems: any[] = [];
    if (cls.course_id) {
      const courseRes = await queryPg(`SELECT * FROM courses WHERE id = $1;`, [cls.course_id]).catch(() => ({ rows: [] }));
      if (courseRes.rows.length > 0) {
        course = courseRes.rows[0];
        curriculumItems = course.curriculum || [];
      }
    }

    // Fetch exams info
    const examsRes = await queryPg(`SELECT id, title, duration_minutes, skills FROM exams;`).catch(() => ({ rows: [] }));

    // Fetch submissions for this class
    const subRes = await queryPg(`SELECT * FROM submissions WHERE class_id = $1;`, [classId]).catch(() => ({ rows: [] }));

    return NextResponse.json({
      success: true,
      class: cls,
      students,
      course,
      curriculumItems,
      exams: examsRes.rows,
      submissions: subRes.rows,
    });
  } catch (err: any) {
    console.error("API /api/teacher/classes GET Error:", err);
    return NextResponse.json({ success: false, error: err.message || "Lỗi máy chủ" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const authUser = await getAuthenticatedUserFromCookie();
    if (!authUser) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { classId, courseId, unlockedProgress } = body;

    if (!classId) {
      return NextResponse.json({ success: false, error: "Missing classId" }, { status: 400 });
    }

    if (courseId !== undefined) {
      await queryPg(`UPDATE classes SET course_id = $1 WHERE id = $2;`, [courseId, classId]);
    }

    if (unlockedProgress !== undefined) {
      const progressJson = JSON.stringify(unlockedProgress);
      await queryPg(`UPDATE classes SET unlocked_progress = $1::jsonb WHERE id = $2;`, [progressJson, classId]);
    }

    return NextResponse.json({ success: true, message: "Đã cập nhật lớp học thành công!" });
  } catch (err: any) {
    console.error("API /api/teacher/classes PUT Error:", err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
