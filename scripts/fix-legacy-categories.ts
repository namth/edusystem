// Sửa câu hỏi mang mã dạng câu cũ (READING_MULTIPLE_CHOICE / READING_FILL_IN_BLANK …) → trắc nghiệm chuẩn `*_MC`.
//
//   npx vite-node --config vitest.config.ts scripts/fix-legacy-categories.ts               # mặc định CHẠY THỬ: ROLLBACK, in báo cáo
//   npx vite-node --config vitest.config.ts scripts/fix-legacy-categories.ts -- --commit   # chạy thật, COMMIT
//
// Một transaction; câu nào không chuyển được (dữ liệu hỏng) → dừng toàn bộ, không ghi gì.
// Chạy lại an toàn: lần sau không còn câu mã cũ thì không làm gì.
import { Client } from "pg";
import { LEGACY_CATEGORY_MAP, fixLegacyQuestion } from "../lib/legacy-question-fix";

const DRY = !process.argv.includes("--commit");

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Thiếu DATABASE_URL");
  const client = new Client({ connectionString: url, ssl: /localhost|127\.0\.0\.1/.test(url) ? undefined : { rejectUnauthorized: false } });
  await client.connect();
  await client.query("BEGIN");
  try {
    const legacy = Object.keys(LEGACY_CATEGORY_MAP);
    const { rows } = await client.query(
      "SELECT id, category, prompt, content FROM questions WHERE category = ANY($1::text[]) ORDER BY id FOR UPDATE",
      [legacy],
    );
    const failed: string[] = [];
    const byCat: Record<string, number> = {};
    for (const q of rows) {
      const r = fixLegacyQuestion(q.category, q.content, q.prompt);
      if (!r.ok) { failed.push(`${q.id} (${q.category}): ${r.reason}`); continue; }
      byCat[`${q.category} → ${r.category}`] = (byCat[`${q.category} → ${r.category}`] || 0) + 1;
      await client.query("UPDATE questions SET category = $2, content = $3::jsonb WHERE id = $1", [q.id, r.category, JSON.stringify(r.content)]);
    }
    if (failed.length) throw new Error(`Có ${failed.length} câu không chuyển được, không ghi gì:\n  ${failed.join("\n  ")}`);

    const left = await client.query("SELECT COUNT(*)::int n FROM questions WHERE category = ANY($1::text[])", [legacy]);
    console.log(`Câu mã cũ tìm thấy: ${rows.length}`);
    for (const [k, n] of Object.entries(byCat)) console.log(`  ${k}: ${n}`);
    console.log(`Còn lại sau khi sửa: ${left.rows[0].n}`);

    await client.query(DRY ? "ROLLBACK" : "COMMIT");
    console.log(DRY ? "CHẠY THỬ — đã ROLLBACK. Thêm `-- --commit` để ghi thật." : "ĐÃ COMMIT.");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    await client.end();
  }
}

main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
