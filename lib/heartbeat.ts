import { getPgPool } from "./db-pg";
import { getNeo4jDriver } from "./neo4j";

export interface DatabasePingResult {
  status: "ok" | "error";
  latencyMs: number;
  message?: string;
  error?: string;
  serverTime?: string;
}

export interface HeartbeatReport {
  status: "ok" | "degraded" | "error";
  timestamp: string;
  uptimeSeconds: number;
  databases: {
    postgres: DatabasePingResult;
    neo4j: DatabasePingResult;
  };
}

/**
 * Ping Supabase PostgreSQL with the most lightweight query possible
 * (SELECT 1 AS heartbeat, NOW() AS server_time;)
 * Prevents Supabase project from going to sleep / pause due to inactivity.
 */
export async function pingPostgres(): Promise<DatabasePingResult> {
  const start = Date.now();
  try {
    const pool = getPgPool();
    // Query directly from pool without ensureSchema() overhead
    const res = await pool.query("SELECT 1 AS heartbeat, NOW() AS server_time;");
    const latencyMs = Date.now() - start;
    const serverTime = res.rows[0]?.server_time
      ? new Date(res.rows[0].server_time).toISOString()
      : new Date().toISOString();

    return {
      status: "ok",
      latencyMs,
      message: "PostgreSQL heartbeat successful",
      serverTime,
    };
  } catch (err: any) {
    return {
      status: "error",
      latencyMs: Date.now() - start,
      error: err?.message || String(err),
    };
  }
}

/**
 * Ping Neo4j Aura with the most lightweight Cypher query possible
 * (RETURN 1 AS heartbeat, datetime() AS server_time)
 * Prevents Neo4j Aura Free tier from auto-pausing after 72 hours of inactivity.
 */
export async function pingNeo4j(): Promise<DatabasePingResult> {
  const start = Date.now();
  try {
    const driver = getNeo4jDriver();
    if (!driver) {
      return {
        status: "error",
        latencyMs: Date.now() - start,
        error: "Neo4j driver is not initialized or invalid credentials",
      };
    }

    const databaseName = process.env.NEO4J_DATABASE || "neo4j";
    // First try with specified database, fallback if database name differs
    let session;
    try {
      session = driver.session({ database: databaseName });
    } catch {
      session = driver.session();
    }

    try {
      const result = await session.run("RETURN 1 AS heartbeat, datetime() AS server_time");
      const latencyMs = Date.now() - start;
      const record = result.records[0];
      const timeVal = record ? record.get("server_time") : null;

      return {
        status: "ok",
        latencyMs,
        message: "Neo4j Aura heartbeat successful",
        serverTime: timeVal ? timeVal.toString() : new Date().toISOString(),
      };
    } finally {
      await session.close();
    }
  } catch (err: any) {
    return {
      status: "error",
      latencyMs: Date.now() - start,
      error: err?.message || String(err),
    };
  }
}

/**
 * Run concurrent heartbeats to all database engines and generate a health report.
 */
export async function runHeartbeat(): Promise<HeartbeatReport> {
  const [postgres, neo4j] = await Promise.all([
    pingPostgres(),
    pingNeo4j(),
  ]);

  const isPgOk = postgres.status === "ok";
  const isNeoOk = neo4j.status === "ok";

  let status: "ok" | "degraded" | "error" = "ok";
  if (!isPgOk && !isNeoOk) {
    status = "error";
  } else if (!isPgOk || !isNeoOk) {
    status = "degraded";
  }

  return {
    status,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    databases: {
      postgres,
      neo4j,
    },
  };
}
