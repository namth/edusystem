// Kịch bản mô phỏng: Phối hợp giữa các vai trò theo mô hình tổ chức:
// - Giám đốc (Anh Nam): Chỉ đạo chiến lược & giao bài toán lớn
// - Trưởng phòng (INOVA Antigravity): Quản lý, phân chia task, điều phối & nghiệm thu
// - Chuyên viên cao cấp (Claude): Lập Plan kiến trúc, nghiên cứu sâu & giải quyết bài toán khó
// - Kỹ sư từ xa (Nam Antigravity): Triển khai các module giao diện & vệ tinh
import { appendEvent } from './events.mjs';

const PORT = Number(process.env.OFFICE_PORT || 4317);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let n = Math.floor(Date.now() / 1000) % 900;

// agy2 và agy3 là hai tài khoản trên cùng một MacBook; --no-agy3 để xem giao diện khi bàn Agy 3 vắng.
const REMOTE_AGENTS = process.argv.includes('--no-agy3') ? ['agy2'] : ['agy2', 'agy3'];
const heartbeat = () =>
  REMOTE_AGENTS.forEach((who) =>
    fetch(`http://127.0.0.1:${PORT}/presence`, {
      method: 'POST',
      body: JSON.stringify({ who, host: 'nams-macbook-air', ip: '192.168.2.8', platform: 'macOS' }),
    }).catch(() => {}),
  );
heartbeat();
const beat = setInterval(heartbeat, 15000);

async function round() {
  const planTask = `TSK-${++n}-PLAN`;
  const uiTask = `TSK-${++n}-UI`;
  const apiTask = `TSK-${++n}-API`;
  const hasAgy3 = REMOTE_AGENTS.includes('agy3');
  const script = [
    // 1. Giám đốc giao bài toán khó cho Trưởng phòng INOVA
    [{ who: 'giamdoc', type: 'assign', to: 'truongphong', text: 'Tối ưu Pipeline chấm AI & xử lý hàng đợi nghẽn mạng' }, 8000],
    [{ who: 'truongphong', type: 'work', text: 'Phân tích yêu cầu hệ thống & chia luồng công việc' }, 3000],

    // 2. Trưởng phòng INOVA giao việc khó cho Chuyên viên cao cấp Claude
    [{ who: 'truongphong', type: 'assign', to: 'agy1', task: planTask, text: 'Lập Plan kiến trúc & giải thuật AI Queue worker' }, 7000],
    [{ who: 'agy1', type: 'accept', task: planTask }, 1500],

    // 3. Trưởng phòng INOVA giao module vệ tinh cho Kỹ sư Nam Antigravity
    [{ who: 'truongphong', type: 'assign', to: 'agy2', task: uiTask, text: 'Dựng Dashboard giám sát độ trễ & throughput' }, 9000],
    [{ who: 'agy2', type: 'accept', task: uiTask }, 1500],

    // 4. Claude (Chuyên viên cao cấp) tập trung lập plan và xử lý việc khó
    [{ who: 'agy1', type: 'work', task: planTask, text: 'Thiết kế Architectural Plan & Sequence Diagram' }, 3500],
    [{ who: 'agy2', type: 'work', task: uiTask, text: 'Dựng khung trang RealtimeQueue.tsx' }, 3000],
    ...(hasAgy3 ? [
      // Tài khoản thứ 2 trên MacBook nhận song song một task khác
      [{ who: 'truongphong', type: 'assign', to: 'agy3', task: apiTask, text: 'Viết API /queue/metrics & test hợp đồng' }, 8000],
      [{ who: 'agy3', type: 'accept', task: apiTask }, 1500],
      [{ who: 'agy3', type: 'work', task: apiTask, text: 'Sửa route.ts & schema zod' }, 3000],
    ] : []),
    [{ who: 'truongphong', type: 'work', text: 'Giám sát tiến độ & chuẩn bị test harness' }, 2500],
    [{ who: 'agy1', type: 'work', task: planTask, text: 'Lập ma trận phân tích rủi ro & Failover strategy' }, 3500],
    [{ who: 'agy1', type: 'work', task: planTask, text: 'Viết bộ test hồi quy & stress test đa luồng' }, 3500],
    [{ who: 'agy1', type: 'work', task: planTask, text: 'Cài đặt thuật toán Leaky Bucket & Portkey Retry' }, 4000],
    [{ who: 'agy2', type: 'work', task: uiTask, text: 'Tích hợp WebSocket & hiển thị biểu đồ TPS' }, 3000],

    // 5. Claude hoàn thành việc khó và nộp cho Trưởng phòng INOVA
    [{ who: 'agy1', type: 'submit', to: 'truongphong', task: planTask }, 3000],

    // 6. Trưởng phòng INOVA sang bàn Claude kiểm tra và nghiệm thu
    [{ who: 'truongphong', type: 'review', task: planTask, text: '$ handoff verify' }, 5000],
    [{ who: 'truongphong', type: 'work', text: '$ vitest run ai-queue-concurrency' }, 3500],
    [{ who: 'truongphong', type: 'work', text: 'Đánh giá: Plan rõ ràng, thuật toán chuẩn xác' }, 3000],
    [{ who: 'truongphong', type: 'approve', to: 'agy1', task: planTask }, 6000],
    [{ who: 'agy1', type: 'idle' }, 1000],

    // 7. Nam Antigravity nộp module Dashboard
    [{ who: 'agy2', type: 'submit', to: 'truongphong', task: uiTask }, 3000],
    [{ who: 'truongphong', type: 'review', task: uiTask, text: '$ handoff verify' }, 6000],
    [{ who: 'truongphong', type: 'work', text: '$ npm run build' }, 3000],
    [{ who: 'truongphong', type: 'reject', to: 'agy2', task: uiTask, text: 'Cần bổ sung cảnh báo khi độ trễ > 2000ms' }, 6000],
    [{ who: 'agy2', type: 'accept', task: uiTask }, 1500],
    [{ who: 'agy2', type: 'work', task: uiTask, text: 'Thêm threshold alert & hiệu ứng cảnh báo' }, 3500],
    [{ who: 'agy2', type: 'submit', to: 'truongphong', task: uiTask }, 3000],
    [{ who: 'truongphong', type: 'review', task: uiTask, text: '$ handoff verify' }, 4000],
    [{ who: 'truongphong', type: 'approve', to: 'agy2', task: uiTask }, 5000],
    [{ who: 'agy2', type: 'idle' }, 1000],

    // 7b. Agy 3 nộp API, Trưởng phòng đi qua bàn Agy 3 nghiệm thu
    ...(hasAgy3 ? [
      [{ who: 'agy3', type: 'work', task: apiTask, text: 'Viết test hợp đồng cho metrics' }, 3000],
      [{ who: 'agy3', type: 'submit', to: 'truongphong', task: apiTask }, 3000],
      [{ who: 'truongphong', type: 'review', task: apiTask, text: '$ handoff verify' }, 5000],
      [{ who: 'truongphong', type: 'approve', to: 'agy3', task: apiTask }, 5000],
      [{ who: 'agy3', type: 'idle' }, 1000],
    ] : []),

    // 8. Trưởng phòng INOVA tổng hợp và báo cáo Giám đốc Anh Nam
    [{ who: 'truongphong', type: 'wait', text: 'Báo cáo Giám đốc: Hoàn thành tối ưu pipeline!' }, 7000],
    [{ who: 'giamdoc', type: 'work', text: 'Giám đốc duyệt thông qua báo cáo' }, 4000],
    [{ who: 'truongphong', type: 'idle' }, 15000],
  ];

  for (const [ev, ms] of script) {
    appendEvent(ev);
    await sleep(ms);
  }
}

do {
  await round();
} while (!process.argv.includes('--once'));
clearInterval(beat);
