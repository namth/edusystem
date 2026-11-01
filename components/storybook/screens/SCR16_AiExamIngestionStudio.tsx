"use client";

import React, { useState, useEffect } from "react";
import {
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Trash2,
  Edit3,
  Plus,
  BookOpen,
  ArrowRight,
  RefreshCw,
  Loader2,
  FileCode,
  Layers,
  GraduationCap
} from "lucide-react";

export type ScreenState = "empty" | "loading" | "success" | "error";

interface Props {
  forcedState?: ScreenState;
  onStateChange?: (state: ScreenState) => void;
}

export default function SCR16_AiExamIngestionStudio({ forcedState, onStateChange }: Props) {
  const [currentState, setCurrentState] = useState<ScreenState>(forcedState || "success");
  const [passageExpanded, setPassageExpanded] = useState(true);
  const [destination, setDestination] = useState<"standalone" | "curriculum">("standalone");
  const [selectedCourse, setSelectedCourse] = useState("IELTS Master 7.5 (Intensive Cohort)");
  const [selectedUnit, setSelectedUnit] = useState("Unit 2: High-Scoring Argumentation & Data Analysis");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Sync with forcedState from Storybook toolbar
  useEffect(() => {
    if (forcedState) {
      setCurrentState(forcedState);
    }
  }, [forcedState]);

  const triggerState = (st: ScreenState) => {
    setCurrentState(st);
    if (onStateChange) onStateChange(st);
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const simulateUpload = () => {
    triggerState("loading");
    setTimeout(() => {
      triggerState("success");
      showToast("Đã trích xuất thành công 40 câu hỏi và 3 bài đọc từ tệp!");
    }, 2000);
  };

  return (
    <div className="w-full space-y-6 font-sans text-[#211a16]">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 bg-emerald-800 text-white px-5 py-3.5 rounded-2xl shadow-xl flex items-center gap-3 border border-emerald-600 transition-all z-50 animate-in fade-in slide-in-from-bottom-5">
          <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
          <div>
            <h4 className="font-bold text-xs">Thành công!</h4>
            <p className="text-xs opacity-90">{toastMessage}</p>
          </div>
        </div>
      )}

      {/* Header Section */}
      <header className="bg-white border border-[#d8c2b6] rounded-2xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#004d5e] uppercase tracking-wider mb-1">
            <Sparkles className="w-4 h-4 text-[#004d5e]" />
            <span>EduTest AI Studio • SCR-16</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-[#211a16] tracking-tight">
            AI Exam & Curriculum Ingestion Studio
          </h1>
          <p className="text-xs md:text-sm text-[#52443a] mt-1">
            Tự động trích xuất câu hỏi từ file Word, PDF hoặc Ảnh chụp bài thi qua Google Gemini 2.5 Flash
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#fff1ea] text-[#6d3807] border border-[#ffb782]">
            <Sparkles className="w-3.5 h-3.5 text-[#6d3807]" />
            Dual-Engine Vision OCR
          </span>
        </div>
      </header>

      {/* ========================================================================= */}
      {/* STATE 1: EMPTY DROPZONE STATE                                             */}
      {/* ========================================================================= */}
      {currentState === "empty" && (
        <section className="bg-white border-2 border-dashed border-[#d8c2b6] hover:border-[#6d3807] rounded-3xl p-10 md:p-16 text-center shadow-xs transition-all cursor-pointer group"
          onClick={simulateUpload}
        >
          <div className="w-20 h-20 bg-[#fff1ea] border border-[#ffb782] rounded-3xl flex items-center justify-center mx-auto text-[#6d3807] mb-6 group-hover:scale-105 transition-transform">
            <UploadCloud className="w-10 h-10" />
          </div>
          <h2 className="text-xl font-bold text-[#211a16] mb-2">Kéo thả tệp đề thi hoặc Click để chọn tệp</h2>
          <p className="text-sm text-[#52443a] max-w-lg mx-auto mb-6 leading-relaxed">
            Hỗ trợ tài liệu Microsoft Word (<span className="font-bold text-[#6d3807]">.docx</span>), tài liệu <span className="font-bold text-[#6d3807]">.pdf</span> (văn bản & bản scan ảnh), hoặc ảnh chụp bài thi (<span className="font-bold text-[#6d3807]">.png, .jpg, .jpeg</span>). Dung lượng tối đa 15MB.
          </p>
          <button
            type="button"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#6d3807] hover:bg-[#8a4f1e] text-white text-sm font-semibold shadow-xs transition cursor-pointer"
          >
            <UploadCloud className="w-4 h-4" />
            <span>Tải Lên Đề Thi Mẫu Để Trích Xuất Ngay</span>
          </button>
        </section>
      )}

      {/* ========================================================================= */}
      {/* STATE 2: LOADING PROGRESS STEPPER STATE                                   */}
      {/* ========================================================================= */}
      {currentState === "loading" && (
        <section className="bg-white border border-[#d8c2b6] rounded-3xl p-8 md:p-12 text-center max-w-2xl mx-auto shadow-xs space-y-8 animate-in fade-in duration-300">
          {/* Static circle container (NO bouncing) with clean spinner ring */}
          <div className="w-16 h-16 rounded-full bg-[#fff1ea] text-[#6d3807] border border-[#ffb782] mx-auto flex items-center justify-center shadow-xs">
            <Loader2 className="w-8 h-8 animate-spin" />
          </div>

          <div>
            <h2 className="text-xl font-bold text-[#211a16] mb-1">
              Đang bóc tách dữ liệu từ tệp: <span className="text-[#6d3807]">IELTS_Reading_Cam18_Test1.docx</span>
            </h2>
            <p className="text-xs text-[#52443a]">
              Google Gemini 2.5 Flash đang đọc ngữ cảnh và cấu trúc hóa câu hỏi...
            </p>
          </div>

          {/* Stepper Progress Bar */}
          <div className="space-y-3 text-left">
            <div className="flex items-center justify-between text-xs font-semibold text-[#52443a]">
              <span>Tiến trình hoàn thành:</span>
              <span className="font-mono text-[#6d3807] font-bold">75%</span>
            </div>
            <div className="w-full h-2.5 bg-[#ede0d9] rounded-full overflow-hidden">
              <div className="h-full bg-[#6d3807] rounded-full transition-all duration-700 w-3/4"></div>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div className="p-3 bg-[#fff1ea] rounded-xl border border-[#ffb782] text-[#6d3807] font-bold flex flex-col items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-[#6d3807] text-white flex items-center justify-center text-[10px]">✓</span>
              <span>1. Upload File</span>
            </div>
            <div className="p-3 bg-[#fff1ea] rounded-xl border border-[#ffb782] text-[#6d3807] font-bold flex flex-col items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-[#6d3807] text-white flex items-center justify-center text-[10px]">✓</span>
              <span>2. Bóc Tách Chữ</span>
            </div>
            <div className="p-3 bg-white rounded-xl border-2 border-[#6d3807] text-[#6d3807] font-bold flex flex-col items-center gap-1.5 shadow-xs">
              <span className="w-5 h-5 rounded-full bg-[#6d3807] text-white flex items-center justify-center text-[10px]">3</span>
              <span>3. AI Gemini Phân Tích</span>
            </div>
            <div className="p-3 bg-[#f8f7f6] rounded-xl border border-[#d8c2b6] text-[#857469] font-medium flex flex-col items-center gap-1.5 opacity-60">
              <span className="w-5 h-5 rounded-full bg-[#d8c2b6] text-white flex items-center justify-center text-[10px]">4</span>
              <span>4. Chuẩn Bị Review</span>
            </div>
          </div>
        </section>
      )}

      {/* ========================================================================= */}
      {/* STATE 3: ERROR STATE                                                      */}
      {/* ========================================================================= */}
      {currentState === "error" && (
        <section className="bg-white border border-[#ba1a1a]/30 rounded-3xl p-8 md:p-12 text-center max-w-lg mx-auto shadow-xs space-y-4 animate-in fade-in duration-300">
          <div className="w-16 h-16 rounded-full bg-rose-50 text-[#ba1a1a] border border-rose-200 mx-auto flex items-center justify-center">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-[#ba1a1a]">Không thể bóc tách tài liệu</h2>
          <p className="text-sm text-[#52443a] leading-relaxed">
            Tệp tải lên vượt quá giới hạn 15MB hoặc là tệp PDF bị khóa mã hóa mật khẩu. Vui lòng gỡ mật khẩu hoặc chọn tệp DOCX / PDF kỹ thuật số khác.
          </p>
          <button
            onClick={() => triggerState("empty")}
            className="px-5 py-2.5 rounded-xl bg-[#6d3807] text-white text-xs font-bold hover:bg-[#8a4f1e] transition cursor-pointer"
          >
            Thử Lại Với Tệp Khác
          </button>
        </section>
      )}

      {/* ========================================================================= */}
      {/* STATE 4: SUCCESS / REVIEW MATRIX STATE                                    */}
      {/* ========================================================================= */}
      {currentState === "success" && (
        <section className="space-y-6 animate-in fade-in duration-300">
          {/* Statistics & Actions Toolbar */}
          <div className="bg-white border border-[#d8c2b6] rounded-2xl p-4 md:p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse"></span>
                <span className="font-bold text-sm text-[#211a16]">Kết quả bóc tách:</span>
              </div>
              <span className="font-mono text-xs font-bold bg-emerald-50 text-emerald-800 px-3 py-1 rounded-full border border-emerald-300">
                40 Câu Hỏi (100% Parsed)
              </span>
              <span className="text-xs font-medium bg-[#fff1ea] text-[#6d3807] px-3 py-1 rounded-full border border-[#ffb782]">
                3 Đoạn Văn Đọc Hiểu (Passages)
              </span>
              <span className="text-xs text-[#52443a]">
                Tệp: <strong className="text-[#211a16]">IELTS_Reading_Cam18_Test1.docx</strong>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setPassageExpanded(!passageExpanded)}
                className="px-3 py-1.5 bg-[#f8f7f6] hover:bg-[#ede0d9] border border-[#d8c2b6] rounded-xl text-xs font-semibold text-[#52443a] transition cursor-pointer flex items-center gap-1"
              >
                <span>{passageExpanded ? "Thu gọn bài đọc" : "Mở rộng bài đọc"}</span>
              </button>
              <button
                onClick={() => showToast("Mở hộp thoại thêm câu hỏi mới...")}
                className="px-3 py-1.5 bg-[#fff1ea] hover:bg-[#ffdcc5] border border-[#ffb782] rounded-xl text-xs font-bold text-[#6d3807] transition cursor-pointer flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm câu hỏi</span>
              </button>
            </div>
          </div>

          {/* PASSAGE 1 ACCORDION CARD */}
          <div className="bg-white border border-[#d8c2b6] rounded-2xl shadow-xs overflow-hidden">
            {/* Header */}
            <div
              className="p-5 bg-[#fff8f5] border-b border-[#d8c2b6] flex items-center justify-between cursor-pointer"
              onClick={() => setPassageExpanded(!passageExpanded)}
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-[#6d3807] text-white flex items-center justify-center font-bold text-xs font-mono">
                  P1
                </div>
                <div>
                  <h3 className="font-bold text-sm md:text-base text-[#6d3807]">
                    Reading Passage 1: Urban Farming in Vertical Cities
                  </h3>
                  <p className="text-xs text-[#52443a]">
                    Áp dụng dùng chung cho các câu hỏi từ 1 đến 5 (Questions 1 - 5)
                  </p>
                </div>
              </div>
              <button className="text-xs font-bold text-[#6d3807] flex items-center gap-1">
                <span>{passageExpanded ? "Ẩn bớt" : "Xem đoạn văn"}</span>
                {passageExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            </div>

            {/* Stimulus Body */}
            {passageExpanded && (
              <div className="p-5 md:p-6 border-b border-[#d8c2b6] bg-[#f8f7f6] text-xs md:text-sm text-[#211a16] leading-relaxed max-h-60 overflow-y-auto space-y-3">
                <p>
                  Vertical farming is the practice of growing crops in vertically stacked layers. It often incorporates controlled-environment agriculture, which aims to optimize plant growth, and soilless farming techniques such as hydroponics, aquaponics, and aeroponics.
                </p>
                <p>
                  Some common choices of structures to house vertical farming systems include buildings, shipping containers, tunnels, and abandoned mine shafts. As of 2026, the vertical farming market has reached substantial scale in Tokyo, Singapore, and London...
                </p>
              </div>
            )}

            {/* Questions List */}
            <div className="p-5 md:p-6 space-y-4">
              {/* Question 1: Multiple Choice */}
              <div className="p-4 rounded-xl border border-[#d8c2b6] bg-white hover:border-[#6d3807] transition-all space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-full bg-[#fff1ea] text-[#6d3807] border border-[#ffb782] font-mono font-bold text-xs flex items-center justify-center shrink-0">
                      1
                    </span>
                    <span className="text-xs uppercase font-bold text-[#004d5e] bg-sky-50 px-2.5 py-0.5 rounded-full border border-sky-200">
                      Multiple Choice
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => showToast("Mở modal chỉnh sửa câu 1")}
                      className="text-xs text-[#52443a] hover:text-[#6d3807] font-semibold transition cursor-pointer flex items-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Sửa</span>
                    </button>
                    <button
                      onClick={() => showToast("Đã xóa câu hỏi khỏi bản nháp")}
                      className="text-xs text-rose-600 hover:text-rose-800 font-semibold transition cursor-pointer flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Xóa</span>
                    </button>
                  </div>
                </div>

                <p className="text-sm font-semibold text-[#211a16]">
                  What is the primary technological component of vertical farming mentioned in paragraph 1?
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-lg border border-emerald-500 bg-emerald-50/60 font-semibold text-emerald-900 flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px] font-bold">A</span>
                    <span>Controlled-environment agriculture (Đáp án đúng ✓)</span>
                  </div>
                  <div className="p-2.5 rounded-lg border border-[#d8c2b6] bg-[#f8f7f6] text-[#52443a] flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-[#ede0d9] text-[#52443a] flex items-center justify-center text-[10px] font-bold">B</span>
                    <span>Open-air soil plowing techniques</span>
                  </div>
                  <div className="p-2.5 rounded-lg border border-[#d8c2b6] bg-[#f8f7f6] text-[#52443a] flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-[#ede0d9] text-[#52443a] flex items-center justify-center text-[10px] font-bold">C</span>
                    <span>Heavy reliance on chemical pesticides</span>
                  </div>
                  <div className="p-2.5 rounded-lg border border-[#d8c2b6] bg-[#f8f7f6] text-[#52443a] flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-[#ede0d9] text-[#52443a] flex items-center justify-center text-[10px] font-bold">D</span>
                    <span>Traditional fossil fuel heating</span>
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-[#fff8f5] border border-[#d8c2b6]/60 text-xs text-[#52443a]">
                  💡 <strong className="text-[#6d3807]">Giải thích của AI:</strong> Đoạn văn 1 chỉ rõ: "It often incorporates controlled-environment agriculture...".
                </div>
              </div>

              {/* Question 2: Fill in Blank */}
              <div className="p-4 rounded-xl border border-[#d8c2b6] bg-white hover:border-[#6d3807] transition-all space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-full bg-[#fff1ea] text-[#6d3807] border border-[#ffb782] font-mono font-bold text-xs flex items-center justify-center shrink-0">
                      2
                    </span>
                    <span className="text-xs uppercase font-bold text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                      Fill In Blank
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => showToast("Mở modal chỉnh sửa câu 2")}
                      className="text-xs text-[#52443a] hover:text-[#6d3807] font-semibold transition cursor-pointer flex items-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Sửa</span>
                    </button>
                    <button
                      onClick={() => showToast("Đã xóa câu hỏi khỏi bản nháp")}
                      className="text-xs text-rose-600 hover:text-rose-800 font-semibold transition cursor-pointer flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Xóa</span>
                    </button>
                  </div>
                </div>

                <p className="text-sm font-semibold text-[#211a16]">
                  Vertical farming often utilizes soilless techniques such as hydroponics, aquaponics, and <span className="px-2 py-0.5 bg-[#ede0d9] rounded border border-[#d8c2b6] font-mono">[_______]</span>.
                </p>

                <div className="p-2.5 bg-emerald-50 border border-emerald-300 rounded-lg text-xs font-semibold text-emerald-900">
                  ✓ Từ khóa cần điền: <span className="font-bold underline">aeroponics</span> (Chấp nhận viết hoa: "Aeroponics")
                </div>
              </div>
            </div>
          </div>

          {/* FINAL DESTINATION SELECTOR & CONFIRM ACTION PANEL */}
          <div className="bg-white border-2 border-[#6d3807]/30 rounded-2xl p-6 shadow-md space-y-5">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-[#6d3807] text-white flex items-center justify-center text-xs font-bold">
                ✓
              </span>
              <h3 className="font-bold text-base text-[#211a16]">
                Chọn Điểm Đến & Xác Nhận Import Vào Hệ Thống
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Option A: Standalone Exam */}
              <label
                onClick={() => setDestination("standalone")}
                className={`p-4 rounded-xl border-2 cursor-pointer transition flex items-start gap-3 ${
                  destination === "standalone"
                    ? "border-[#6d3807] bg-[#fff8f5]"
                    : "border-transparent hover:border-[#6d3807] bg-[#f8f7f6]"
                }`}
              >
                {/* Standard Radio Button with crisp WHITE inner background */}
                <input
                  type="radio"
                  name="destination"
                  value="standalone"
                  checked={destination === "standalone"}
                  onChange={() => setDestination("standalone")}
                  className="mt-1 w-4 h-4 text-[#6d3807] bg-white border border-[#d8c2b6] focus:ring-[#6d3807] cursor-pointer shrink-0"
                  style={{ accentColor: "#6d3807", backgroundColor: "#ffffff", colorScheme: "light" }}
                />
                <div>
                  <span className="font-bold text-sm text-[#6d3807] block">Lưu thành Đề Thi Độc Lập</span>
                  <span className="text-xs text-[#52443a] leading-relaxed">
                    Tạo một bài thi mới trong Kho Đề Thi (`exams`). Giáo viên có thể tái sử dụng cho nhiều lớp học sau này.
                  </span>
                </div>
              </label>

              {/* Option B: Bind to Curriculum Tree */}
              <label
                onClick={() => setDestination("curriculum")}
                className={`p-4 rounded-xl border-2 cursor-pointer transition flex items-start gap-3 ${
                  destination === "curriculum"
                    ? "border-[#6d3807] bg-[#fff8f5]"
                    : "border-transparent hover:border-[#6d3807] bg-[#f8f7f6]"
                }`}
              >
                {/* Standard Radio Button with crisp WHITE inner background */}
                <input
                  type="radio"
                  name="destination"
                  value="curriculum"
                  checked={destination === "curriculum"}
                  onChange={() => setDestination("curriculum")}
                  className="mt-1 w-4 h-4 text-[#6d3807] bg-white border border-[#d8c2b6] focus:ring-[#6d3807] cursor-pointer shrink-0"
                  style={{ accentColor: "#6d3807", backgroundColor: "#ffffff", colorScheme: "light" }}
                />
                <div>
                  <span className="font-bold text-sm text-[#6d3807] block">Gắn trực tiếp vào Lộ Trình Khóa Học</span>
                  <span className="text-xs text-[#52443a] leading-relaxed">
                    Tự động chèn 1 nút Bài học / Đề thi mới vào Unit đã chọn trong cây giáo trình `courses.curriculum`.
                  </span>
                </div>
              </label>
            </div>

            {/* Curriculum Dropdowns (Visible when Option B is selected) */}
            {destination === "curriculum" && (
              <div className="p-4 rounded-xl bg-[#fff8f5] border border-[#ffb782] grid grid-cols-1 sm:grid-cols-2 gap-4 animate-in fade-in duration-200">
                <div>
                  <label className="block text-xs font-bold uppercase text-[#6d3807] mb-1">Khóa học áp dụng:</label>
                  <select
                    value={selectedCourse}
                    onChange={(e) => setSelectedCourse(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-[#d8c2b6] bg-white text-xs font-semibold focus:outline-none focus:border-[#6d3807]"
                    style={{ colorScheme: "light" }}
                  >
                    <option>IELTS Master 7.5 (Intensive Cohort)</option>
                    <option>TOEIC 850 Breakthrough</option>
                    <option>THPT Quốc Gia Tiếng Anh Chuyên Sâu</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-[#6d3807] mb-1">Unit / Chương mục tiêu:</label>
                  <select
                    value={selectedUnit}
                    onChange={(e) => setSelectedUnit(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-[#d8c2b6] bg-white text-xs font-semibold focus:outline-none focus:border-[#6d3807]"
                    style={{ colorScheme: "light" }}
                  >
                    <option>Unit 2: High-Scoring Argumentation & Data Analysis</option>
                    <option>Unit 1: Foundations of Academic Writing & Reading</option>
                    <option>Unit 3: Advanced Speaking Lexicon & Pronunciation</option>
                    <option>+ Tạo Unit mới trong Khóa học này...</option>
                  </select>
                </div>
              </div>
            )}

            {/* Bottom Actions */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 border-t border-[#d8c2b6]">
              <span className="text-xs text-[#52443a]">
                Đề thi được tạo sẽ tự động liên kết với 40 câu hỏi và lưu vào CSDL PostgreSQL qua 1 Transaction duy nhất.
              </span>
              <div className="flex items-center gap-3 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => triggerState("empty")}
                  className="w-full sm:w-auto px-5 py-3 rounded-xl border border-[#d8c2b6] text-xs font-bold text-[#52443a] hover:bg-[#ede0d9] transition cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    showToast("🎉 Đã tạo đề thi và liên kết thành công vào hệ thống!");
                    setTimeout(() => triggerState("empty"), 2000);
                  }}
                  className="w-full sm:w-auto px-7 py-3 rounded-xl bg-[#6d3807] hover:bg-[#8a4f1e] text-white text-xs font-bold transition shadow-sm cursor-pointer flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Xác Nhận & Tạo Đề Thi</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
