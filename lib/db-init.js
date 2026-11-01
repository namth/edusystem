require("dotenv").config({ path: ".env.local" });
const { Client } = require("pg");

const connectionString =
  process.env.DATABASE_URL ||
  process.env.DATABASE_URL /* đã gỡ mật khẩu khi sao lưu lên GitHub */;

async function initializeDatabase() {
  const client = new Client({ connectionString });
  await client.connect();
  console.log("🌱 Connecting to Supabase PostgreSQL database...");

  try {
    // 0. Enable UUID extension
    await client.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp";`);
    await client.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto";`);

    // 1. Drop outdated/unused tables
    await client.query(`DROP TABLE IF EXISTS curriculum_items CASCADE;`);
    await client.query(`DROP TABLE IF EXISTS class_assignments CASCADE;`);
    await client.query(`DROP TABLE IF EXISTS orders CASCADE;`);
    await client.query(`DROP TABLE IF EXISTS course_exams CASCADE;`);
    await client.query(`DROP TABLE IF EXISTS lesson_exams CASCADE;`);
    await client.query(`DROP TABLE IF EXISTS exam_categories CASCADE;`);
    await client.query(`DROP TABLE IF EXISTS lessons CASCADE;`);
    console.log("Cleaned up unused tables (curriculum_items, class_assignments, orders, course_exams, lesson_exams, exam_categories, lessons).");

    // 2. Create core UUID tables

    // Table: users
    await client.query(`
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
    `);
    console.log("Table 'users' verified (UUID).");

    // Table: courses
    await client.query(`
      CREATE TABLE IF NOT EXISTS courses (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        title VARCHAR(255) NOT NULL,
        description TEXT,
        curriculum JSONB DEFAULT '[]'::jsonb,
        created_by UUID REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log("Table 'courses' verified (UUID + JSONB Curriculum).");

    // Table: classes
    await client.query(`
      CREATE TABLE IF NOT EXISTS classes (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
        name VARCHAR(150) NOT NULL,
        code VARCHAR(50) UNIQUE NOT NULL,
        teacher_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        max_slots INTEGER DEFAULT 30,
        schedule VARCHAR(100),
        unlocked_progress JSONB DEFAULT '[]'::jsonb,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log("Table 'classes' verified (UUID).");

    // Table: questions
    await client.query(`
      CREATE TABLE IF NOT EXISTS questions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        skill VARCHAR(20) NOT NULL,
        category VARCHAR(50) NOT NULL,
        prompt TEXT,
        stimulus_text TEXT,
        stimulus_audio_url TEXT,
        flashcard_ids UUID[],
        content JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log("Table 'questions' verified (UUID).");

    // Table: flashcards
    await client.query(`
      CREATE TABLE IF NOT EXISTS flashcards (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        vietnamese_name VARCHAR(150) NOT NULL,
        correct_english_word VARCHAR(150) NOT NULL,
        options TEXT[],
        image_url TEXT,
        audio_url TEXT,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log("Table 'flashcards' verified (UUID).");

    // Table: submissions
    await client.query(`
      CREATE TABLE IF NOT EXISTS submissions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        exam_id UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
        student_id UUID REFERENCES users(id) ON DELETE SET NULL,
        candidate_name VARCHAR(100),
        candidate_email VARCHAR(100),
        candidate_phone VARCHAR(50),
        class_id UUID REFERENCES classes(id) ON DELETE SET NULL,
        answers JSONB NOT NULL,
        ai_score NUMERIC(3, 1),
        ai_feedback TEXT,
        final_score NUMERIC(3, 1),
        final_feedback TEXT,
        status VARCHAR(30) DEFAULT 'AI_GRADED',
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log("Table 'submissions' verified (UUID).");

    // Table: scoring_rubrics
    await client.query(`
      CREATE TABLE IF NOT EXISTS scoring_rubrics (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(150) NOT NULL,
        description TEXT,
        skill VARCHAR(20) NOT NULL,
        framework VARCHAR(30) DEFAULT 'IELTS',
        language VARCHAR(10) DEFAULT 'EN',
        scale_min NUMERIC(3,1) DEFAULT 0,
        scale_max NUMERIC(3,1) DEFAULT 9,
        scale_step NUMERIC(3,1) DEFAULT 0.5,
        criteria JSONB NOT NULL DEFAULT '[]'::jsonb,
        output_language VARCHAR(10) DEFAULT 'vi',
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log("Table 'scoring_rubrics' verified (UUID).");

    // Table: slot_requests (Nạp Slot & Thanh Toán của Giáo Viên)
    await client.query(`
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
    `);
    console.log("Table 'slot_requests' verified (UUID).");

    // Table: ai_usage_logs
    await client.query(`
      CREATE TABLE IF NOT EXISTS ai_usage_logs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        teacher_id UUID REFERENCES users(id) ON DELETE SET NULL,
        student_id UUID REFERENCES users(id) ON DELETE SET NULL,
        submission_id UUID REFERENCES submissions(id) ON DELETE SET NULL,
        model VARCHAR(100),
        prompt_tokens INT DEFAULT 0,
        completion_tokens INT DEFAULT 0,
        total_tokens INT DEFAULT 0,
        cost_usd NUMERIC(10, 6) DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log("Table 'ai_usage_logs' verified (UUID).");

    console.log("🎉 Database initialized successfully with 11 UUID tables on Supabase!");
  } catch (err) {
    console.error("Database migration error:", err);
  } finally {
    await client.end();
  }
}

initializeDatabase();
