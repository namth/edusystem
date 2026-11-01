#!/usr/bin/env node
/**
 * Standalone Database Heartbeat Script for Supabase PostgreSQL & Neo4j Aura
 *
 * Usage:
 *   node scripts/db-heartbeat.js
 *
 * Can be added to system crontab:
 *   0 2 * * * cd "/Users/namtran/Local Apps/learningsystem" && node scripts/db-heartbeat.js >> /tmp/db-heartbeat.log 2>&1
 */

const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const neo4j = require("neo4j-driver");

// Load .env.local or .env if present
function loadEnv() {
  const envPaths = [
    path.resolve(__dirname, "../.env.local"),
    path.resolve(__dirname, "../.env"),
  ];

  for (const envPath of envPaths) {
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, "utf-8");
      for (const line of content.split("\n")) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const eqIdx = trimmed.indexOf("=");
        if (eqIdx > 0) {
          const key = trimmed.slice(0, eqIdx).trim();
          let val = trimmed.slice(eqIdx + 1).trim();
          if (
            (val.startsWith('"') && val.endsWith('"')) ||
            (val.startsWith("'") && val.endsWith("'"))
          ) {
            val = val.slice(1, -1);
          }
          if (!process.env[key]) {
            process.env[key] = val;
          }
        }
      }
      break;
    }
  }
}

loadEnv();

const PG_URL = process.env.DATABASE_URL;
const NEO4J_URI = process.env.NEO4J_URI;
const NEO4J_USER = process.env.NEO4J_USERNAME;
const NEO4J_PASSWORD = process.env.NEO4J_PASSWORD;
const NEO4J_DATABASE = process.env.NEO4J_DATABASE || "neo4j";

if (!PG_URL) {
  console.error("❌ DATABASE_URL is not set in environment or .env file!");
  process.exit(1);
}

async function pingPostgres() {
  const start = Date.now();
  const pool = new Pool({
    connectionString: PG_URL,
    connectionTimeoutMillis: 10000,
    max: 1,
  });

  try {
    const res = await pool.query("SELECT 1 AS heartbeat, NOW() AS server_time;");
    const latency = Date.now() - start;
    return {
      success: true,
      latency,
      serverTime: res.rows[0]?.server_time,
    };
  } catch (err) {
    return {
      success: false,
      latency: Date.now() - start,
      error: err.message,
    };
  } finally {
    await pool.end();
  }
}

async function pingNeo4j() {
  const start = Date.now();
  let driver;
  try {
    driver = neo4j.driver(NEO4J_URI, neo4j.auth.basic(NEO4J_USER, NEO4J_PASSWORD), {
      connectionTimeout: 10000,
      maxConnectionPoolSize: 1,
    });

    let session;
    try {
      session = driver.session({ database: NEO4J_DATABASE });
    } catch {
      session = driver.session();
    }

    try {
      const result = await session.run("RETURN 1 AS heartbeat, datetime() AS server_time;");
      const latency = Date.now() - start;
      const record = result.records[0];
      const serverTime = record ? record.get("server_time") : null;
      return {
        success: true,
        latency,
        serverTime: serverTime ? serverTime.toString() : null,
      };
    } finally {
      await session.close();
    }
  } catch (err) {
    return {
      success: false,
      latency: Date.now() - start,
      error: err.message,
    };
  } finally {
    if (driver) {
      await driver.close();
    }
  }
}

async function main() {
  console.log(`[${new Date().toISOString()}] 💓 Executing database keep-alive heartbeat...`);

  const [pgResult, neoResult] = await Promise.all([
    pingPostgres(),
    pingNeo4j(),
  ]);

  console.log("--------------------------------------------------");
  if (pgResult.success) {
    console.log(`✅ [Supabase PostgreSQL] Heartbeat SUCCESS in ${pgResult.latency}ms (Server time: ${pgResult.serverTime})`);
  } else {
    console.error(`❌ [Supabase PostgreSQL] Heartbeat FAILED: ${pgResult.error}`);
  }

  if (neoResult.success) {
    console.log(`✅ [Neo4j Aura GraphDB] Heartbeat SUCCESS in ${neoResult.latency}ms (Server time: ${neoResult.serverTime})`);
  } else {
    console.error(`❌ [Neo4j Aura GraphDB] Heartbeat FAILED: ${neoResult.error}`);
  }
  console.log("--------------------------------------------------");

  if (!pgResult.success || !neoResult.success) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("Fatal error in heartbeat script:", err);
  process.exit(1);
});
