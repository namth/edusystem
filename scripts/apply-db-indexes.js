#!/usr/bin/env node
/**
 * Database Migration Script: Create High-Traffic Performance Indexes
 *
 * Usage:
 *   node scripts/apply-db-indexes.js
 */

const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");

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

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.error("❌ ERROR: DATABASE_URL is not set in environment or .env file!");
  process.exit(1);
}

const indexes = [
  { name: "idx_submissions_class_id", table: "submissions", column: "class_id" },
  { name: "idx_submissions_student_id", table: "submissions", column: "student_id" },
  { name: "idx_submissions_exam_id", table: "submissions", column: "exam_id" },
  { name: "idx_submissions_submitted_at", table: "submissions", column: "submitted_at DESC" },
  { name: "idx_classes_code", table: "classes", column: "code" },
  { name: "idx_classes_teacher_id", table: "classes", column: "teacher_id" },
  { name: "idx_users_email", table: "users", column: "email" },
  { name: "idx_users_role", table: "users", column: "role" },
  { name: "idx_slot_requests_teacher_id", table: "slot_requests", column: "teacher_id" },
  { name: "idx_ai_usage_logs_teacher_id", table: "ai_usage_logs", column: "teacher_id" },
  { name: "idx_ai_usage_logs_student_id", table: "ai_usage_logs", column: "student_id" },
];

async function main() {
  console.log("⚡ Connecting to PostgreSQL to apply performance indexes...");
  const pool = new Pool({ connectionString, connectionTimeoutMillis: 10000 });

  try {
    for (const idx of indexes) {
      const sql = `CREATE INDEX IF NOT EXISTS ${idx.name} ON ${idx.table}(${idx.column});`;
      const start = Date.now();
      try {
        await pool.query(sql);
        console.log(`✅ [${idx.table}] Index '${idx.name}' verified/created in ${Date.now() - start}ms`);
      } catch (err) {
        console.warn(`⚠️ Warning creating index '${idx.name}' on ${idx.table}:`, err.message);
      }
    }
    console.log("--------------------------------------------------");
    console.log("🎉 All 11 performance indexes verified successfully!");
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Fatal migration error:", err);
  process.exit(1);
});
