import { NextResponse } from "next/server";
import { queryPg } from "@/lib/db-pg";
import { getAuthenticatedUserFromCookie } from "@/lib/auth";
import { syncStudentEnrolledInClass, getEnrolledStudentsForClass } from "@/lib/neo4j";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const authUser = await getAuthenticatedUserFromCookie();
    if (!authUser) {
      return NextResponse.json(
        { success: false, error: "Vui lòng đăng nhập để tham gia lớp học" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const { classId, classCode } = body;

    if (!classId && !classCode) {
      return NextResponse.json(
        { success: false, error: "Thiếu thông tin lớp học (classId hoặc classCode)" },
        { status: 400 }
      );
    }

    // 1. Fetch class details from PostgreSQL
    let classRow = null;
    if (classId) {
      const res = await queryPg(`SELECT * FROM classes WHERE id = $1;`, [classId]);
      classRow = res.rows[0];
    } else if (classCode) {
      const res = await queryPg(`SELECT * FROM classes WHERE code = $1;`, [classCode.trim()]);
      classRow = res.rows[0];
    }

    if (!classRow) {
      return NextResponse.json(
        { success: false, error: "Không tìm thấy lớp học với mã đã cung cấp" },
        { status: 404 }
      );
    }

    const targetClassId = classRow.id;

    // 2. Check current enrollment count against max_slots
    try {
      const currentStudents = await getEnrolledStudentsForClass(targetClassId);
      const isAlreadyEnrolled = currentStudents.some((s: any) => s.id === authUser.userId);
      if (isAlreadyEnrolled) {
        return NextResponse.json({
          success: true,
          message: "Bạn đã tham gia lớp học này rồi",
          class: classRow,
          alreadyEnrolled: true,
        });
      }

      if (currentStudents.length >= (classRow.max_slots || 30)) {
        return NextResponse.json(
          { success: false, error: "Lớp học đã đủ sĩ số tối đa" },
          { status: 400 }
        );
      }
    } catch (countErr) {
      console.warn("Capacity check warning:", countErr);
    }

    // 3. Sync enrollment into Neo4j Graph DB
    try {
      await syncStudentEnrolledInClass(authUser.userId, targetClassId);
    } catch (graphErr: any) {
      console.error("Neo4j enrollment sync error:", graphErr);
      return NextResponse.json(
        { success: false, error: "Không thể hoàn tất ghi danh vào lớp học" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Đã tham gia lớp ${classRow.name} thành công!`,
      class: classRow,
    });
  } catch (err: any) {
    console.error("API /api/classes/join error:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Lỗi máy chủ khi tham gia lớp" },
      { status: 500 }
    );
  }
}
