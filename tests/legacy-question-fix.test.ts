import { describe, expect, it } from "vitest";
import { fixLegacyQuestion } from "@/lib/legacy-question-fix";
import { gradeQuestion } from "@/lib/grading";

const opts = (...t: string[]) => t.map((text, i) => ({ key: "ABCD"[i], text }));

describe("fixLegacyQuestion — mã dạng câu cũ → trắc nghiệm chuẩn", () => {
  it("READING_MULTIPLE_CHOICE với options[] → READING_MC phẳng, giữ đáp án và giải thích", () => {
    const r = fixLegacyQuestion("READING_MULTIPLE_CHOICE", { options: opts("endangered", "generation", "embroider", "environment"), explanation: "vì…", correct_answer: "b" });
    expect(r).toEqual({
      ok: true,
      category: "READING_MC",
      content: { text: "", option_a: "endangered", option_b: "generation", option_c: "embroider", option_d: "environment", correct_answer: "B", explanation: "vì…" },
    });
  });

  it("READING_FILL_IN_BLANK có phương án → READING_MC, lấy prompt làm đề nếu content không có text", () => {
    const r = fixLegacyQuestion("READING_FILL_IN_BLANK", { options: opts("to", "for", "of", "on"), correct_answer: "C" }, "move out ___ the house");
    expect(r).toMatchObject({ ok: true, category: "READING_MC", content: { text: "move out ___ the house", option_c: "of", correct_answer: "C" } });
  });

  it("câu sau khi chuyển chấm được như trắc nghiệm thường", () => {
    const r = fixLegacyQuestion("READING_FILL_IN_BLANK", { options: opts("live", "living", "lived", "to live"), correct_answer: "D" });
    if (!r.ok) throw new Error(r.reason);
    expect(gradeQuestion({ id: "q1", category: r.category, content: r.content }, "D")).toMatchObject({ earned: 1, max: 1 });
    expect(gradeQuestion({ id: "q1", category: r.category, content: r.content }, "A")).toMatchObject({ earned: 0, max: 1 });
  });

  it("không đoán khi dữ liệu hỏng: mã không phải mã cũ, thiếu phương án, đáp án lệch, khoá lạ", () => {
    expect(fixLegacyQuestion("READING_MC", { options: opts("a", "b"), correct_answer: "A" })).toMatchObject({ ok: false });
    expect(fixLegacyQuestion("READING_MULTIPLE_CHOICE", {})).toMatchObject({ ok: false });
    expect(fixLegacyQuestion("READING_MULTIPLE_CHOICE", { options: opts("a", "b"), correct_answer: "C" })).toMatchObject({ ok: false });
    expect(fixLegacyQuestion("READING_MULTIPLE_CHOICE", { options: [{ key: "X", text: "a" }, { key: "B", text: "b" }], correct_answer: "B" })).toMatchObject({ ok: false });
  });
});
