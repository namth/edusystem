import { NextResponse } from "next/server";
import { runHeartbeat } from "@/lib/heartbeat";

// Mark dynamic to avoid static build-time caching
export const dynamic = "force-dynamic";

/**
 * GET /api/heartbeat
 * Endpoint to ping databases (Supabase Postgres & Neo4j Aura)
 * Can be called by:
 * 1. Docker grading worker (internal scheduler)
 * 2. External cron services (cron-job.org, UptimeRobot, Vercel Cron, GitHub Actions)
 * 3. Health checks and monitoring dashboards
 */
export async function GET(request: Request) {
  try {
    const report = await runHeartbeat();
    const httpStatus = report.status === "error" ? 503 : 200;

    return NextResponse.json(report, {
      status: httpStatus,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
        "Pragma": "no-cache",
        "Expires": "0",
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        status: "error",
        error: error?.message || "Internal server error while executing database heartbeat",
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  return GET(request);
}
export async function HEAD(request: Request) {
  return GET(request);
}
