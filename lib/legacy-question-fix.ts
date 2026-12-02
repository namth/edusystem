// Chuẩn hoá câu hỏi mang mã dạng câu cũ (bộ nhập đề trước ngày 06/10/2026 ghi thẳng
// `READING_MULTIPLE_CHOICE` / `READING_FILL_IN_BLANK` với `options[]`). Code hiện tại chỉ nhận
// trắc nghiệm qua `category.endsWith("_MC")` và content phẳng `{ text, option_a..d, correct_answer }`,
// nên các câu này không hiện / không chấm được. Dùng bởi scripts/fix-legacy-categories.ts.

const LETTERS = ["A", "B", "C", "D"] as const;

/** Mã cũ → mã chuẩn. Cả hai đều là trắc nghiệm 4 lựa chọn (điền chỗ trống có sẵn phương án = trắc nghiệm). */
export const LEGACY_CATEGORY_MAP: Record<string, string> = {
  READING_MULTIPLE_CHOICE: "READING_MC",
  READING_FILL_IN_BLANK: "READING_MC",
  LISTENING_MULTIPLE_CHOICE: "LISTENING_MC",
  LISTENING_FILL_IN_BLANK: "LISTENING_MC",
};

export type LegacyFix =
  | { ok: true; category: string; content: Record<string, unknown> }
  | { ok: false; reason: string };

/** Đổi một câu mã cũ sang dạng trắc nghiệm chuẩn; không đoán khi dữ liệu thiếu (trả lý do). */
export function fixLegacyQuestion(category: string, content: unknown, prompt?: string | null): LegacyFix {
  const target = LEGACY_CATEGORY_MAP[category];
  if (!target) return { ok: false, reason: `Không phải mã cũ: ${category}` };
  if (!content || typeof content !== "object" || Array.isArray(content)) return { ok: false, reason: "Thiếu content" };
  const c = content as Record<string, unknown>;
  const options = Array.isArray(c.options) ? (c.options as unknown[]) : null;
  if (!options || options.length < 2 || options.length > 4) return { ok: false, reason: "Cần 2–4 phương án trong options[]" };

  const byKey: Record<string, string> = {};
  options.forEach((o, i) => {
    const r = (o && typeof o === "object" ? o : {}) as Record<string, unknown>;
    const key = String(r.key ?? LETTERS[i] ?? "").trim().toUpperCase();
    byKey[key] = String(r.text ?? "").trim();
  });
  const keys = Object.keys(byKey);
  if (keys.some((k) => !(LETTERS as readonly string[]).includes(k))) return { ok: false, reason: `Khoá phương án lạ: ${keys.join(",")}` };
  if (keys.length !== options.length) return { ok: false, reason: "Trùng khoá phương án" };
  if (!byKey.A || !byKey.B) return { ok: false, reason: "Thiếu phương án A/B" };

  const answer = String(c.correct_answer ?? "").trim().toUpperCase();
  if (!byKey[answer]) return { ok: false, reason: `Đáp án không khớp phương án: ${answer || "(trống)"}` };

  const text = String(c.text ?? c.question ?? prompt ?? "").trim();
  const out: Record<string, unknown> = {
    text,
    option_a: byKey.A ?? "",
    option_b: byKey.B ?? "",
    option_c: byKey.C ?? "",
    option_d: byKey.D ?? "",
    correct_answer: answer,
  };
  if (typeof c.explanation === "string" && c.explanation.trim()) out.explanation = c.explanation;
  if (typeof c.audio_url === "string" && c.audio_url.trim()) out.audio_url = c.audio_url;
  return { ok: true, category: target, content: out };
}
