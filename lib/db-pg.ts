import { Pool, QueryResult, QueryResultRow } from "pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString && process.env.NODE_ENV === "production") {
  console.error("FATAL: DATABASE_URL environment variable is missing!");
}

let pool: Pool | null = null;
let schemaInitialized = false;

export function getPgPool(): Pool {
  if (!pool) {
    pool = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    });

    pool.on("error", (err) => {
      console.error("Unexpected error on idle PostgreSQL client:", err);
    });
  }
  return pool;
}

export async function ensureSchema() {
  if (schemaInitialized) return;
  try {
    const p = getPgPool();
    await p.query(`
      CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
      CREATE EXTENSION IF NOT EXISTS "pgcrypto";

      -- Cleanup deprecated / unused tables
      DROP TABLE IF EXISTS orders CASCADE;
      DROP TABLE IF EXISTS enrollments CASCADE;
      DROP TABLE IF EXISTS course_exams CASCADE;
      DROP TABLE IF EXISTS lesson_exams CASCADE;
      DROP TABLE IF EXISTS exam_categories CASCADE;
      DROP TABLE IF EXISTS lessons CASCADE;

      -- Core Users Table
      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(100) NOT NULL,
        email VARCHAR(100) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL DEFAULT '123456',
        role VARCHAR(20) NOT NULL DEFAULT 'STUDENT',
        phone VARCHAR(50),
        target_band VARCHAR(100),
        slot_limit INT DEFAULT 250,
        status VARCHAR(20) DEFAULT 'ACTIVE',
        must_change_password BOOLEAN DEFAULT FALSE,
        reset_token VARCHAR(255),
        reset_token_expires TIMESTAMP,
        last_login_at TIMESTAMP,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );

      -- Courses Table
      CREATE TABLE IF NOT EXISTS courses (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        title VARCHAR(255) NOT NULL,
        description TEXT,
        created_by UUID REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );

      -- Exams Table
      CREATE TABLE IF NOT EXISTS exams (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        title VARCHAR(255) NOT NULL,
        description TEXT,
        duration_minutes INTEGER DEFAULT 60,
        skills TEXT[] NOT NULL,
        reading_passage TEXT,
        reading_questions JSONB,
        listening_audio_url TEXT,
        listening_questions JSONB,
        writing_prompt TEXT,
        speaking_prompt TEXT,
        created_by UUID REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );

      -- Drop deprecated columns from exams table
      ALTER TABLE exams DROP COLUMN IF EXISTS exam_type;
      ALTER TABLE exams DROP COLUMN IF EXISTS scoring_rubric_id;
      ALTER TABLE exams DROP COLUMN IF EXISTS scoring_rubric_override;
      ALTER TABLE exams DROP COLUMN IF EXISTS category_id;
      ALTER TABLE exams DROP COLUMN IF EXISTS target_level;
      ALTER TABLE exams DROP COLUMN IF EXISTS is_template;

      -- Curriculum Items Table
      CREATE TABLE IF NOT EXISTS curriculum_items (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
        parent_id UUID REFERENCES curriculum_items(id) ON DELETE CASCADE,
        title VARCHAR(255) NOT NULL,
        type VARCHAR(20) NOT NULL,
        exam_id UUID REFERENCES exams(id) ON DELETE SET NULL,
        order_index INT DEFAULT 0,
        created_by UUID REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );

      -- Classes Table
      CREATE TABLE IF NOT EXISTS classes (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
        name VARCHAR(150) NOT NULL,
        code VARCHAR(50) UNIQUE NOT NULL,
        teacher_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        max_slots INTEGER DEFAULT 30,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );

      -- Ensure courses and classes table columns exist for existing databases
      ALTER TABLE courses ADD COLUMN IF NOT EXISTS curriculum JSONB DEFAULT '[]'::jsonb;
      ALTER TABLE classes ADD COLUMN IF NOT EXISTS course_id TEXT;
      ALTER TABLE classes ADD COLUMN IF NOT EXISTS unlocked_progress JSONB DEFAULT '[]'::jsonb;

      -- Teacher Slot Requests / Billing Table
      CREATE TABLE IF NOT EXISTS slot_requests (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        teacher_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        teacher_name VARCHAR(100) NOT NULL,
        teacher_email VARCHAR(100) NOT NULL,
        requested_slots INTEGER NOT NULL,
        total_cost NUMERIC(12, 2) NOT NULL,
        transfer_code VARCHAR(50),
        payment_method VARCHAR(30) DEFAULT 'ONLINE_TRANSFER',
        status VARCHAR(20) DEFAULT 'PENDING',
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );

      -- Submissions Table (100% UUID Standardized)
      CREATE TABLE IF NOT EXISTS submissions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        exam_id UUID REFERENCES exams(id) ON DELETE CASCADE,
        student_id UUID REFERENCES users(id) ON DELETE SET NULL,
        candidate_name VARCHAR(100),
        candidate_email VARCHAR(100),
        candidate_phone VARCHAR(50),
        class_id UUID REFERENCES classes(id) ON DELETE SET NULL,
        answers JSONB NOT NULL DEFAULT '{}'::jsonb,
        reading_score NUMERIC(4, 2),
        listening_score NUMERIC(4, 2),
        writing_score NUMERIC(4, 2),
        speaking_score NUMERIC(4, 2),
        overall_band NUMERIC(4, 2),
        ai_feedback JSONB,
        teacher_feedback TEXT,
        final_score NUMERIC(4, 2),
        status VARCHAR(30) DEFAULT 'SUBMITTED',
        started_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        submitted_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        graded_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );

      -- Ensure submissions columns exist for backward compatibility
      ALTER TABLE submissions ADD COLUMN IF NOT EXISTS candidate_name VARCHAR(100);
      ALTER TABLE submissions ADD COLUMN IF NOT EXISTS candidate_email VARCHAR(100);
      ALTER TABLE submissions ADD COLUMN IF NOT EXISTS candidate_phone VARCHAR(50);
      ALTER TABLE submissions ADD COLUMN IF NOT EXISTS class_id UUID;
      ALTER TABLE submissions ADD COLUMN IF NOT EXISTS reading_score NUMERIC(4, 2);
      ALTER TABLE submissions ADD COLUMN IF NOT EXISTS listening_score NUMERIC(4, 2);
      ALTER TABLE submissions ADD COLUMN IF NOT EXISTS writing_score NUMERIC(4, 2);
      ALTER TABLE submissions ADD COLUMN IF NOT EXISTS speaking_score NUMERIC(4, 2);
      ALTER TABLE submissions ADD COLUMN IF NOT EXISTS overall_band NUMERIC(4, 2);
      ALTER TABLE submissions ADD COLUMN IF NOT EXISTS ai_feedback JSONB;
      ALTER TABLE submissions ADD COLUMN IF NOT EXISTS teacher_feedback TEXT;
      ALTER TABLE submissions ADD COLUMN IF NOT EXISTS final_score NUMERIC(4, 2);
      ALTER TABLE submissions ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'SUBMITTED';
      ALTER TABLE submissions ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;
      ALTER TABLE submissions ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;
      ALTER TABLE submissions ADD COLUMN IF NOT EXISTS graded_at TIMESTAMPTZ;
      DROP TABLE IF EXISTS curriculum_items CASCADE;

      -- System Settings Table (AI Model Switcher, etc.)
      CREATE TABLE IF NOT EXISTS system_settings (
        key VARCHAR(100) PRIMARY KEY,
        value JSONB NOT NULL,
        description TEXT,
        updated_by VARCHAR(255) REFERENCES users(id) ON DELETE SET NULL,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );

      INSERT INTO system_settings (key, value, description)
      VALUES (
        'ai_exam_ingestion_model',
        '{"provider": "google", "model": "gemini-flash-lite-latest", "temperature": 0.1, "max_tokens": 8192}'::jsonb,
        'Mô hình AI sử dụng để bóc tách câu hỏi từ file DOCX/PDF/Ảnh'
      ) ON CONFLICT (key) DO NOTHING;

      -- Sync Audit Logs Table (FEAT-010 Polyglot Data Reconciliation)
      CREATE TABLE IF NOT EXISTS sync_audit_logs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        action VARCHAR(50) NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'SUCCESS',
        entities_healed JSONB DEFAULT '{}'::jsonb,
        executed_by UUID REFERENCES users(id) ON DELETE SET NULL,
        execution_duration_ms INTEGER DEFAULT 0,
        error_message TEXT,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );

      -- High-Traffic Performance Indexes
      CREATE INDEX IF NOT EXISTS idx_submissions_class_id ON submissions(class_id);
      CREATE INDEX IF NOT EXISTS idx_submissions_student_id ON submissions(student_id);
      CREATE INDEX IF NOT EXISTS idx_submissions_exam_id ON submissions(exam_id);
      CREATE INDEX IF NOT EXISTS idx_submissions_submitted_at ON submissions(submitted_at DESC);
      CREATE INDEX IF NOT EXISTS idx_classes_code ON classes(code);
      CREATE INDEX IF NOT EXISTS idx_classes_teacher_id ON classes(teacher_id);
      CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
      CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
      CREATE INDEX IF NOT EXISTS idx_slot_requests_teacher_id ON slot_requests(teacher_id);
      CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_teacher_id ON ai_usage_logs(teacher_id);
      CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_student_id ON ai_usage_logs(student_id);
      CREATE INDEX IF NOT EXISTS idx_system_settings_key ON system_settings(key);
      CREATE INDEX IF NOT EXISTS idx_sync_audit_logs_created_at ON sync_audit_logs(created_at DESC);
    `);
    schemaInitialized = true;
  } catch (err) {
    console.warn("Schema initialization warning:", err);
  }
}

export async function queryPg<T extends QueryResultRow = any>(
  text: string,
  params?: any[]
): Promise<QueryResult<T>> {
  await ensureSchema();
  const p = getPgPool();
  return await p.query<T>(text, params);
}
