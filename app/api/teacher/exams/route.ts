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
    const examId = searchParams.get("id");

    // Case 1: Fetch single exam details with hydrated questions
    if (examId) {
      const examRes = await queryPg(`SELECT * FROM exams WHERE id = $1;`, [examId]);
      if (examRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: "Không tìm thấy đề thi." }, { status: 404 });
      }

      const examRow = examRes.rows[0];
      const qIds = Array.isArray(examRow.question_ids) ? examRow.question_ids : [];
      let questions: any[] = [];

      if (qIds.length > 0) {
        const qRes = await queryPg(`SELECT * FROM questions WHERE id = ANY($1::text[]);`, [qIds]);
        const qMap = new Map(qRes.rows.map((q: any) => [q.id, q]));
        questions = qIds
          .map((id: string, idx: number) => {
            const row = qMap.get(id);
            if (!row) return null;
            return {
              id: row.id,
              number: idx + 1,
              skill: row.skill,
              category: row.category,
              prompt: row.prompt || "",
              stimulus_text: row.stimulus_text || "",
              stimulus_audio_url: row.stimulus_audio_url || "",
              content: row.content || {},
              options: row.options || row.content?.options || [],
            };
          })
          .filter(Boolean);
      } else {
        // Fallback to reading_questions / listening_questions if stored directly
        if (Array.isArray(examRow.reading_questions)) {
          questions = questions.concat(examRow.reading_questions);
        }
        if (Array.isArray(examRow.listening_questions)) {
          questions = questions.concat(examRow.listening_questions);
        }
      }

      return NextResponse.json({
        success: true,
        exam: {
          id: examRow.id,
          title: examRow.title,
          description: examRow.description || "",
          duration_minutes: examRow.duration_minutes || 60,
          skills: examRow.skills || ["Reading", "Writing"],
          reading_passage: examRow.reading_passage || "",
          listening_audio_url: examRow.listening_audio_url || "",
          writing_prompt: examRow.writing_prompt || "",
          speaking_prompt: examRow.speaking_prompt || "",
          question_ids: qIds,
          questions,
          created_by: examRow.created_by,
          created_at: examRow.created_at,
        },
      });
    }

    // Case 2: Fetch all exams list
    let sql = `
      SELECT e.*,
             COALESCE(
               (
                 SELECT SUM(
                   CASE 
                     WHEN jsonb_typeof(q.content->'sub_questions') = 'array' AND jsonb_array_length(q.content->'sub_questions') > 0 
                     THEN jsonb_array_length(q.content->'sub_questions')
                     ELSE 1 
                   END
                 )
                 FROM questions q
                 WHERE q.id = ANY(ARRAY(SELECT jsonb_array_elements_text(e.question_ids)))
               ),
               jsonb_array_length(e.question_ids),
               0
             ) as total_sub_questions
      FROM exams e 
      ORDER BY e.created_at DESC;
    `;
    let params: any[] = [];

    if (authUser.role === "TEACHER") {
      sql = `
        SELECT e.*,
               COALESCE(
                 (
                   SELECT SUM(
                     CASE 
                       WHEN jsonb_typeof(q.content->'sub_questions') = 'array' AND jsonb_array_length(q.content->'sub_questions') > 0 
                       THEN jsonb_array_length(q.content->'sub_questions')
                       ELSE 1 
                     END
                   )
                   FROM questions q
                   WHERE q.id = ANY(ARRAY(SELECT jsonb_array_elements_text(e.question_ids)))
                 ),
                 jsonb_array_length(e.question_ids),
                 0
               ) as total_sub_questions
        FROM exams e 
        WHERE e.created_by = $1 OR e.created_by IS NULL 
        ORDER BY e.created_at DESC;
      `;
      params = [authUser.userId];
    }

    // Query Neo4j for Course <-> Exam relationships (:Course)-[:HAS_EXAM]->(:Exam)
    const examCourseMap: Record<string, string[]> = {
      test_01: ["crs_01"],
      test_02: ["crs_01"],
      test_03: ["crs_02"],
      test_04: ["crs_02"],
      test_05: ["crs_03"],
    };

    try {
      const { getExamCourseMapping } = await import("@/lib/neo4j");
      const mappings = await getExamCourseMapping();
      mappings.forEach((m) => {
        if (!examCourseMap[m.examId]) {
          examCourseMap[m.examId] = [];
        }
        if (!examCourseMap[m.examId].includes(m.courseId)) {
          examCourseMap[m.examId].push(m.courseId);
        }
      });
    } catch (neoErr) {
      console.warn("Neo4j mapping fetch warning:", neoErr);
    }

    const result = await queryPg(sql, params);
    const exams = result.rows.map((row: any) => {
      const qIds = Array.isArray(row.question_ids) ? row.question_ids : [];
      const courseIds = examCourseMap[row.id] || (row.course_id ? [row.course_id] : []);
      const count = Number(row.total_sub_questions) || qIds.length;
      return {
        id: row.id,
        title: row.title,
        description: row.description || "",
        duration_minutes: row.duration_minutes || 60,
        skills: row.skills || ["Reading", "Writing"],
        question_ids: qIds,
        question_count: count,
        course_ids: courseIds,
        reading_passage: row.reading_passage || "",
        listening_audio_url: row.listening_audio_url || "",
        writing_prompt: row.writing_prompt || "",
        speaking_prompt: row.speaking_prompt || "",
        created_by: row.created_by,
        created_at: row.created_at,
      };
    });

    return NextResponse.json({ success: true, exams });
  } catch (err: any) {
    console.error("API /api/teacher/exams GET Error:", err);
    return NextResponse.json({ success: false, error: err.message || "Lỗi nạp danh sách đề thi." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const authUser = await getAuthenticatedUserFromCookie();
    if (!authUser) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const examId = searchParams.get("id");

    if (!examId) {
      return NextResponse.json({ success: false, error: "Missing examId" }, { status: 400 });
    }

    // Delete questions associated with exam if any
    await queryPg(`DELETE FROM questions WHERE exam_id = $1;`, [examId]).catch(() => {});
    // Delete exam record
    await queryPg(`DELETE FROM exams WHERE id = $1;`, [examId]);

    return NextResponse.json({ success: true, message: "Đã xóa bài học/đề thi thành công!" });
  } catch (err: any) {
    console.error("API /api/teacher/exams DELETE Error:", err);
    return NextResponse.json({ success: false, error: err.message || "Lỗi xóa đề thi." }, { status: 500 });
  }
}
