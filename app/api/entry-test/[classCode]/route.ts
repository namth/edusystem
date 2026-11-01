import { NextResponse } from "next/server";
import { queryPg } from "@/lib/db-pg";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ classCode: string }> }
) {
  try {
    const resolvedParams = await params;
    const classCode = resolvedParams.classCode;

    if (!classCode) {
      return NextResponse.json({ success: false, error: "Thiếu mã code lớp học" }, { status: 400 });
    }

    // 1. Fetch class by code
    const classRes = await queryPg(
      `SELECT c.id, c.name, c.code, c.course_id, c.max_slots, c.schedule, u.name as teacher_name
       FROM classes c
       LEFT JOIN users u ON c.teacher_id = u.id
       WHERE UPPER(c.code) = UPPER($1);`,
      [classCode.trim()]
    );

    const cls = classRes.rows[0];
    if (!cls) {
      return NextResponse.json({ success: false, error: "Không tìm thấy lớp học với mã này" }, { status: 404 });
    }

    // 2. Fetch course curriculum to find the entry exam
    let examId: string | null = null;
    let courseTitle = "";

    if (cls.course_id) {
      const courseRes = await queryPg(`SELECT id, title, curriculum FROM courses WHERE id = $1;`, [cls.course_id]);
      if (courseRes.rows.length > 0) {
        const course = courseRes.rows[0];
        courseTitle = course.title;
        const findExam = (nodes: any[]): string | null => {
          for (const n of nodes || []) {
            if (n.exam_id) return n.exam_id;
            if (n.children) {
              const sub = findExam(n.children);
              if (sub) return sub;
            }
          }
          return null;
        };
        examId = findExam(course.curriculum);
      }
    }

    // Fallback: pick the latest exam if no course bound
    if (!examId) {
      const fallbackExamRes = await queryPg(`SELECT id FROM exams ORDER BY created_at DESC LIMIT 1;`);
      if (fallbackExamRes.rows.length > 0) {
        examId = fallbackExamRes.rows[0].id;
      }
    }

    if (!examId) {
      return NextResponse.json({
        success: false,
        error: "Lớp học này hiện chưa được cấu hình đề thi đầu vào",
      }, { status: 400 });
    }

    // 3. Fetch Exam details
    const examRes = await queryPg(`SELECT * FROM exams WHERE id = $1;`, [examId]);
    const exam = examRes.rows[0];

    // 4. Fetch Questions for this exam
    let questions: any[] = [];
    const questionsRes = await queryPg(
      `SELECT id, skill, category, prompt, stimulus_text, stimulus_audio_url, content 
       FROM questions 
       WHERE skill = ANY($1) 
       ORDER BY created_at ASC LIMIT 40;`,
      [exam.skills || ["Reading", "Listening"]]
    );
    questions = questionsRes.rows;

    return NextResponse.json({
      success: true,
      class: cls,
      courseTitle,
      exam,
      questions,
    });
  } catch (err: any) {
    console.error("API /api/entry-test/[classCode] Error:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Lỗi máy chủ khi tải đề thi đầu vào" },
      { status: 500 }
    );
  }
}
