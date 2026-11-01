import { NextResponse } from "next/server";
import { queryPg } from "@/lib/db-pg";
import { getAuthenticatedUserFromCookie, hashPassword } from "@/lib/auth";
import { syncStudentEnrolledInClass } from "@/lib/neo4j";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ classId: string }> }
) {
  try {
    const authUser = await getAuthenticatedUserFromCookie();
    if (!authUser || (authUser.role !== "TEACHER" && authUser.role !== "ADMIN")) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const resolvedParams = await params;
    const classId = resolvedParams.classId;

    const body = await req.json();
    const { submission_id, candidate_email, candidate_name, candidate_phone } = body;

    if (!classId) {
      return NextResponse.json({ success: false, error: "Thiếu mã lớp học" }, { status: 400 });
    }

    if (!candidate_email) {
      return NextResponse.json({ success: false, error: "Thiếu email ứng viên để kích hoạt tài khoản" }, { status: 400 });
    }

    // 1. Verify class exists and teacher has rights
    const classRes = await queryPg(`SELECT * FROM classes WHERE id = $1;`, [classId]);
    const classRow = classRes.rows[0];
    if (!classRow) {
      return NextResponse.json({ success: false, error: "Không tìm thấy lớp học" }, { status: 404 });
    }

    if (authUser.role !== "ADMIN" && classRow.teacher_id !== authUser.userId) {
      return NextResponse.json(
        { success: false, error: "Bạn không có quyền quản lý lớp học này" },
        { status: 403 }
      );
    }

    // 2. Find or create user account for student
    const existingUserRes = await queryPg(`SELECT id, email, name, role FROM users WHERE email = $1;`, [
      candidate_email.trim().toLowerCase(),
    ]);

    let studentUser = existingUserRes.rows[0];

    if (!studentUser) {
      const defaultPasswordHash = hashPassword("123456");
      const insertUserRes = await queryPg(
        `INSERT INTO users (name, email, password, role, phone, status, must_change_password)
         VALUES ($1, $2, $3, 'STUDENT', $4, 'ACTIVE', TRUE)
         RETURNING id, name, email, role;`,
        [
          candidate_name || "Học viên mới",
          candidate_email.trim().toLowerCase(),
          defaultPasswordHash,
          candidate_phone || null,
        ]
      );
      studentUser = insertUserRes.rows[0];
    }

    const studentId = studentUser.id;

    // 3. Update submission if provided
    if (submission_id) {
      await queryPg(
        `UPDATE submissions 
         SET student_id = $1, class_id = $2, status = 'GRADED' 
         WHERE id = $3;`,
        [studentId, classId, submission_id]
      );
    }

    // 4. Sync enrollment in Neo4j Graph DB
    try {
      await syncStudentEnrolledInClass(studentId, classId);
    } catch (graphErr: any) {
      console.warn("Neo4j enrollment sync warning:", graphErr?.message);
    }

    return NextResponse.json({
      success: true,
      message: `Đã phê duyệt thí sinh ${studentUser.name} vào lớp thành công!`,
      student: studentUser,
    });
  } catch (err: any) {
    console.error("API /api/teacher/classes/[classId]/approve-candidate Error:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Lỗi máy chủ khi duyệt thí sinh" },
      { status: 500 }
    );
  }
}
