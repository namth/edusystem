import { NextResponse } from "next/server";
import { queryPg } from "@/lib/db-pg";
import { evaluateWritingSubmission, evaluateSpeakingWithAudio } from "@/lib/ai-engine";
import { syncCandidateAppliedForClass } from "@/lib/neo4j";
import { IdGenerator } from "@/lib/id-generator";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      exam_id,
      student_id,
      class_id,
      candidate_name,
      candidate_email,
      candidate_phone,
      answers = {},
      writing_essay = "",
      writing_prompt = "",
      speaking_audio: explicitAudio = "",
      speaking_prompt = "",
      reading_score,
      listening_score,
      writing_score: inputWritingScore,
      speaking_score: inputSpeakingScore,
      auto_graded_score = 0,
      time_spent_seconds = 0,
    } = body;

    if (!exam_id) {
      return NextResponse.json(
        { success: false, error: "Thiếu mã đề thi (exam_id)" },
        { status: 400 }
      );
    }

    // Helper: validate UUID format or valid alphanumeric entity ID (e.g. exam_..., usr_..., test_...)
    const isValidEntityId = (val?: string | null) =>
      typeof val === "string" && val.trim().length > 0 && /^[a-zA-Z0-9_\-]+$/.test(val.trim());

    const safeStudentId = isValidEntityId(student_id) ? student_id.trim() : null;
    const safeClassId = isValidEntityId(class_id) ? class_id.trim() : null;
    const safeExamId = isValidEntityId(exam_id) ? exam_id.trim() : null;

    if (!safeExamId) {
      return NextResponse.json(
        { success: false, error: "Mã đề thi (exam_id) không hợp lệ" },
        { status: 400 }
      );
    }

    // Check for speaking audio in answers
    let speakingAudio = explicitAudio;
    if (!speakingAudio) {
      for (const [, val] of Object.entries(answers)) {
        if (
          typeof val === "string" &&
          (val.startsWith("data:audio") || val.startsWith("http://") || val.startsWith("https://"))
        ) {
          speakingAudio = val;
          break;
        }
      }
    }

    let speakingEvaluation = null;
    if (speakingAudio) {
      try {
        speakingEvaluation = await evaluateSpeakingWithAudio(
          speakingAudio,
          speaking_prompt || "Describe an educational technology tool that has helped you improve your skills."
        );
      } catch (err: any) {
        console.error("AI Speaking Evaluation warning:", err?.message || err);
      }
    }

    let writingEvaluation = null;
    if (writing_essay && writing_essay.trim().length > 10) {
      try {
        writingEvaluation = await evaluateWritingSubmission(
          writing_essay,
          writing_prompt || "IELTS Writing task prompt"
        );
      } catch (err: any) {
        console.error("AI Writing Evaluation warning:", err?.message || err);
      }
    }

    // Calculate individual skills and overall band
    const calculatedReading = reading_score ?? (auto_graded_score > 0 ? auto_graded_score : null);
    const calculatedListening = listening_score ?? null;
    const calculatedWriting = inputWritingScore ?? writingEvaluation?.overallScore ?? null;
    const calculatedSpeaking = inputSpeakingScore ?? speakingEvaluation?.overallScore ?? null;

    const validScores = [calculatedReading, calculatedListening, calculatedWriting, calculatedSpeaking].filter(
      (s): s is number => typeof s === "number" && !isNaN(s)
    );

    let overallBand: number | null = null;
    if (validScores.length > 0) {
      const avg = validScores.reduce((a, b) => a + b, 0) / validScores.length;
      overallBand = Math.round(avg * 2) / 2; // Round to nearest 0.5 band
    }

    const aiFeedback = {
      writing: writingEvaluation,
      speaking: speakingEvaluation,
      autoGradedScore: auto_graded_score,
      timeSpentSeconds: time_spent_seconds,
    };

    const submissionId = IdGenerator.submission();

    // Real persistence into PostgreSQL via queryPg
    const insertSql = `
      INSERT INTO submissions (
        id, exam_id, student_id, class_id, candidate_name, candidate_email, candidate_phone,
        answers, reading_score, listening_score, writing_score, speaking_score,
        overall_band, ai_feedback, final_score, status, submitted_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 'SUBMITTED', NOW()
      )
      RETURNING *;
    `;

    const params = [
      submissionId,
      safeExamId,
      safeStudentId,
      safeClassId,
      candidate_name || null,
      candidate_email || null,
      candidate_phone || null,
      JSON.stringify(answers),
      calculatedReading,
      calculatedListening,
      calculatedWriting,
      calculatedSpeaking,
      overallBand,
      JSON.stringify(aiFeedback),
      overallBand,
    ];

    const result = await queryPg(insertSql, params);
    const savedSubmission = result.rows[0];

    // If candidate applied for class, sync to Neo4j
    if (safeClassId && (candidate_email || candidate_name)) {
      try {
        await syncCandidateAppliedForClass(
          {
            id: safeStudentId || candidate_email,
            name: candidate_name || "Thí sinh tự do",
            email: candidate_email || `candidate_${savedSubmission.id.slice(0, 8)}@mail.local`,
            phone: candidate_phone,
          },
          safeClassId,
          savedSubmission.id,
          overallBand || 0
        );
      } catch (graphErr: any) {
        console.warn("Neo4j candidate sync warning:", graphErr?.message);
      }
    }

    return NextResponse.json({
      success: true,
      data: savedSubmission,
      message: "Nộp bài thành công!",
    });
  } catch (error: any) {
    console.error("Critical error in POST /api/submissions:", error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Không thể lưu kết quả bài nộp vào CSDL",
      },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const studentId = searchParams.get("student_id");
    const examId = searchParams.get("exam_id");
    const classId = searchParams.get("class_id");

    let sql = `
      SELECT s.*, e.title as exam_title, e.skills as exam_skills
      FROM submissions s
      LEFT JOIN exams e ON s.exam_id = e.id
      WHERE 1=1
    `;
    const params: any[] = [];
    let pIdx = 1;

    if (studentId) {
      sql += ` AND s.student_id = $${pIdx++}`;
      params.push(studentId);
    }
    if (examId) {
      sql += ` AND s.exam_id = $${pIdx++}`;
      params.push(examId);
    }
    if (classId) {
      sql += ` AND s.class_id = $${pIdx++}`;
      params.push(classId);
    }

    sql += ` ORDER BY s.submitted_at DESC LIMIT 100;`;

    const res = await queryPg(sql, params);
    return NextResponse.json({ success: true, data: res.rows });
  } catch (error: any) {
    console.error("Error fetching submissions:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch submissions" },
      { status: 500 }
    );
  }
}
