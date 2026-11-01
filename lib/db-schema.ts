// ======================================================
// PURE ENTITY SCHEMAS & INTERFACES (POSTGRESQL STORE - UUID STANDARDIZED)
// ======================================================

export interface DBUser {
  id: string; // UUID
  name: string;
  email: string;
  password?: string;
  role: "ADMIN" | "TEACHER" | "STUDENT";
  phone?: string;
  target_band?: string;
  slot_limit?: number;
  status?: "ACTIVE" | "PENDING_APPROVAL" | "INACTIVE";
  must_change_password?: boolean;
  reset_token?: string;
  reset_token_expires?: string;
  last_login_at?: string;
  created_at?: string;
}

export interface DBCurriculumNode {
  id: string;
  title: string;
  type: "UNIT" | "LESSON" | "EXAM";
  exam_id?: string | null;
  children?: DBCurriculumNode[];
  created_at?: string;
}

export type DBCurriculumItem = DBCurriculumNode;

export interface DBCourse {
  id: string; // UUID or custom string ID
  title: string;
  description?: string;
  curriculum?: DBCurriculumNode[];
  created_by?: string; // UUID -> users.id
  created_at?: string;
}

export interface DBUnlockedProgressItem {
  curriculum_item_id: string; // UUID
  is_unlocked: boolean;
  unlocked_at?: string;
  due_date?: string | null;
}

export interface DBClass {
  id: string; // UUID
  course_id: string; // UUID -> courses.id
  name: string;
  code: string;
  teacher_id: string; // UUID -> users.id
  max_slots?: number;
  schedule?: string;
  unlocked_progress?: DBUnlockedProgressItem[];
  created_at?: string;
}

export interface DBExam {
  id: string; // UUID
  title: string;
  description?: string;
  duration_minutes?: number;
  skills: ("Reading" | "Listening" | "Writing" | "Speaking")[];
  reading_passage?: string;
  reading_questions?: Record<string, any>[];
  listening_audio_url?: string;
  listening_questions?: Record<string, any>[];
  writing_prompt?: string;
  speaking_prompt?: string;
  created_by?: string; // UUID -> users.id
  created_at?: string;
}

export interface DBQuestion {
  id: string; // UUID
  skill: "Reading" | "Listening" | "Writing" | "Speaking";
  category: string;
  prompt?: string;
  stimulus_text?: string;
  stimulus_audio_url?: string;
  flashcard_ids?: string[]; // UUID[]
  content: Record<string, any>;
  created_at?: string;
}

export interface DBFlashcard {
  id: string; // UUID
  vietnamese_name: string;
  correct_english_word: string;
  options: string[];
  image_url?: string;
  audio_url?: string;
  created_at?: string;
}

export interface DBSubmission {
  id: string; // UUID
  exam_id: string; // UUID -> exams.id
  student_id?: string | null; // UUID -> users.id (NULL nếu thí sinh tự do thi đầu vào)
  candidate_name?: string;
  candidate_email?: string;
  candidate_phone?: string;
  class_id?: string | null; // UUID -> classes.id
  answers: Record<string, any>;
  ai_score?: number;
  ai_feedback?: string;
  final_score?: number;
  final_feedback?: string;
  status?: "SUBMITTED" | "AI_GRADED" | "GRADED" | "NEEDS_REVIEW";
  created_at?: string;
}

export interface DBScoringRubric {
  id: string; // UUID
  name: string;
  description?: string;
  skill: "Writing" | "Speaking";
  framework: "IELTS" | "TOEIC" | "TOEFL" | "CEFR" | "HSK" | "JLPT" | "INTERNAL";
  language: "EN" | "ZH" | "JA" | "FR" | "VI";
  scale_min: number;
  scale_max: number;
  scale_step: number;
  criteria: Array<{
    key: string;
    label: string;
    weight: number;
    descriptor: string;
  }>;
  output_language?: string;
  created_at?: string;
}

export interface DBSlotRequest {
  id: string; // UUID
  teacher_id: string; // UUID -> users.id
  teacher_name: string;
  teacher_email: string;
  requested_slots: number;
  total_cost: number;
  transfer_code?: string;
  payment_method?: "ONLINE_TRANSFER" | "CONTRACT";
  status: "PENDING" | "APPROVED" | "REJECTED" | "COMPLETED";
  created_at?: string;
}

export interface DBAiUsageLog {
  id: string; // UUID
  teacher_id?: string; // UUID
  student_id?: string; // UUID
  submission_id?: string; // UUID
  model?: string;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  cost_usd: number;
  created_at?: string;
}
