import { customAlphabet } from "nanoid";

/**
 * Stripe-style Prefixed Time-Sortable ID Generator
 * Bảng mã an toàn (chữ thường + số, loại bỏ ký tự dễ nhầm lẫn nếu cần, ở đây dùng base36 chuẩn)
 */
const BASE36 = "0123456789abcdefghijklmnopqrstuvwxyz";
const randomPart = customAlphabet(BASE36, 10);

/**
 * Tạo ID chuẩn: <prefix>_<timestamp_base36><random_base36>
 * - Tiền tố giúp nhận diện thực thể ngay lập tức
 * - Timestamp Base36 giúp sắp xếp thời gian tự nhiên (Time-sortable KSUID style)
 * - Random NanoID Base36 10 ký tự chống đụng độ tuyệt đối kể cả tải phân tán cao
 */
export function generatePrefixedId(prefix: string): string {
  const timeComponent = Date.now().toString(36);
  const randComponent = randomPart();
  return `${prefix}_${timeComponent}${randComponent}`;
}

export const IdGenerator = {
  user: (role?: string) => {
    const r = role ? role.toLowerCase() : "";
    if (r === "student" || r === "teacher" || r === "admin" || r === "parent") {
      return generatePrefixedId(`usr_${r}`);
    }
    return generatePrefixedId("usr");
  },
  course: () => generatePrefixedId("crs"),
  class: () => generatePrefixedId("cls"),
  exam: () => generatePrefixedId("exam"),
  question: () => generatePrefixedId("q"),
  subQuestion: (index?: number) => {
    return typeof index === "number"
      ? generatePrefixedId(`sub_${index}`)
      : generatePrefixedId("sub");
  },
  submission: () => generatePrefixedId("subm"),
  flashcard: () => generatePrefixedId("fc"),
  slotRequest: () => generatePrefixedId("slot"),
  curriculumItem: (type?: string) => {
    const t = type ? type.toLowerCase() : "item";
    return generatePrefixedId(`curr_${t}`);
  },
  aiLog: () => generatePrefixedId("log"),
  enrollment: () => generatePrefixedId("enr"),
};

export default IdGenerator;
