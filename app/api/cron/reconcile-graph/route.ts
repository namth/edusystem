import { NextResponse } from "next/server";
import { executeReconciliation } from "@/lib/reconciliation-engine";

const CRON_SECRET = process.env.CRON_SECRET || "edutech_internal_cron_secret";

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get("authorization");
    const secret = req.headers.get("x-cron-secret");

    const isAuthorized =
      authHeader === `Bearer ${CRON_SECRET}` || secret === CRON_SECRET;

    if (!isAuthorized && process.env.NODE_ENV === "production") {
      return NextResponse.json(
        { success: false, error: "Unauthorized cron execution." },
        { status: 401 }
      );
    }

    const result = await executeReconciliation({
      action: "SCHEDULED_RECONCILE",
      executedBy: null, // Executed by System Cron
    });

    return NextResponse.json({
      success: true,
      action: "SCHEDULED_RECONCILE",
      result,
    });
  } catch (error: any) {
    console.error("CRON /api/cron/reconcile-graph error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
