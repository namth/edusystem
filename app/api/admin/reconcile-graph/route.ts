import { NextResponse } from "next/server";
import { getAuthenticatedUserFromCookie } from "@/lib/auth";
import {
  auditGraphIntegrity,
  executeReconciliation,
} from "@/lib/reconciliation-engine";

export async function GET() {
  try {
    const authUser = await getAuthenticatedUserFromCookie();
    if (!authUser || authUser.role !== "ADMIN") {
      return NextResponse.json(
        { success: false, error: "Chỉ Quản trị viên (Admin) mới có quyền truy cập dữ liệu đối soát." },
        { status: 403 }
      );
    }

    const report = await auditGraphIntegrity();

    return NextResponse.json({
      success: true,
      health: report.health,
      metrics: report.metrics,
      lastSyncLog: report.lastSyncLog,
    });
  } catch (error: any) {
    console.error("GET /api/admin/reconcile-graph error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const authUser = await getAuthenticatedUserFromCookie();
    if (!authUser || authUser.role !== "ADMIN") {
      return NextResponse.json(
        { success: false, error: "Chỉ Quản trị viên (Admin) mới có quyền thực thi đối soát CSDL & Đồ thị." },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const action = body.action || "FULL_SYNC"; // "AUDIT" | "FULL_SYNC" | "PURGE_ORPHANS"

    if (action === "AUDIT") {
      const report = await auditGraphIntegrity();
      return NextResponse.json({
        success: true,
        action: "AUDIT",
        health: report.health,
        metrics: report.metrics,
        lastSyncLog: report.lastSyncLog,
      });
    }

    if (action !== "FULL_SYNC" && action !== "PURGE_ORPHANS") {
      return NextResponse.json(
        { success: false, error: "Hành động không hợp lệ (hỗ trợ AUDIT, FULL_SYNC, PURGE_ORPHANS)." },
        { status: 400 }
      );
    }

    const result = await executeReconciliation({
      action,
      executedBy: authUser.userId,
    });

    return NextResponse.json({
      success: true,
      message: result.message,
      result,
    });
  } catch (error: any) {
    console.error("POST /api/admin/reconcile-graph error:", error);
    const statusCode = error.message?.includes("đang được chạy") ? 409 : 500;
    return NextResponse.json({ success: false, error: error.message }, { status: statusCode });
  }
}
