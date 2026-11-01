"use client";

import { useState, useEffect, useCallback, use } from "react";
import Link from "next/link";
import {
  BookOpen,
  Clock,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Loader2,
  User,
  Mail,
  Phone,
  Sparkles,
  HelpCircle,
  Award,
  FileText,
} from "lucide-react";
import FloatingWordCounter from "@/components/FloatingWordCounter";

export default function PublicEntryTestPage({
  params,
}: {
  params: Promise<{ classCode: string }>;
}) {
  const resolvedParams = use(params);
  const classCode = resolvedParams.classCode;

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [data, setData] = useState<any>(null);

  // Candidate Registration State
  const [step, setStep] = useState<"info" | "exam" | "result">("info");
  const [candidateName, setCandidateName] = useState("");
  const [candidateEmail, setCandidateEmail] = useState("");
  const [candidatePhone, setCandidatePhone] = useState("");

  // Exam Answers State
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [writingEssay, setWritingEssay] = useState("");
  const [timeLeft, setTimeLeft] = useState(3600);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<any>(null);

  // Fetch Entry Test Data
  useEffect(() => {
    async function loadTest() {
      try {
        setLoading(true);
        const res = await fetch(`/api/entry-test/${classCode}`);
        const json = await res.json();
        if (!json.success) {
          setErrorMsg(json.error || "Không thể tải đề thi");
          return;
        }
        setData(json);
        if (json.exam?.duration_minutes) {
          setTimeLeft(json.exam.duration_minutes * 60);
        }
      } catch (err: any) {
        setErrorMsg("Lỗi kết nối khi tải đề thi đầu vào");
      } finally {
        setLoading(false);
      }
    }
    loadTest();
  }, [classCode]);

  const handleSubmitExam = useCallback(async () => {
    if (isSubmitting || !data) return;
    setIsSubmitting(true);

    try {
      const payload = {
        class_id: data.class.id,
        exam_id: data.exam.id,
        candidate_name: candidateName.trim(),
        candidate_email: candidateEmail.trim(),
        candidate_phone: candidatePhone.trim(),
        answers: {
          ...answers,
          writing_essay: writingEssay.trim(),
        },
      };

      const res = await fetch(`/api/entry-test/${classCode}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!json.success) {
        alert(json.error || "Lỗi khi nộp bài thi");
        setIsSubmitting(false);
        return;
      }

      setSubmissionResult(json);
      setStep("result");
    } catch {
      alert("Lỗi kết nối khi nộp bài thi");
    } finally {
      setIsSubmitting(false);
    }
  }, [classCode, data, candidateName, candidateEmail, candidatePhone, answers, writingEssay, isSubmitting]);

  // Live Timer Countdown during Exam
  useEffect(() => {
    if (step !== "exam") return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmitExam();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [step, handleSubmitExam]);

  const handleStartExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!candidateName.trim() || !candidateEmail.trim()) {
      alert("Vui lòng điền Họ tên và Email liên hệ trước khi bắt đầu làm bài!");
      return;
    }
    setStep("exam");
  };

  const handleSelectAnswer = (qId: string, choiceKey: string) => {
    setAnswers((prev) => ({ ...prev, [qId]: choiceKey }));
  };

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8f7f6] flex flex-col items-center justify-center text-[#211a16] space-y-3">
        <Loader2 className="w-9 h-9 animate-spin text-[#6d3807]" />
        <p className="text-sm font-medium text-[#52443a]">Đang chuẩn bị đề thi tuyển sinh...</p>
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="min-h-screen bg-[#f8f7f6] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-[#d8c2b6] rounded-2xl p-8 text-center text-[#211a16] shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-[#ffdad6] text-[#ba1a1a] flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold font-headline mb-2 text-[#211a16]">Không thể làm bài thi</h2>
          <p className="text-[#52443a] text-sm mb-6">{errorMsg || "Mã đề thi hoặc lớp học không hợp lệ."}</p>
          <Link href="/" className="px-5 py-2.5 bg-[#6d3807] text-white rounded-xl text-sm font-semibold hover:bg-[#8a4f1e] transition shadow-xs inline-block">
            Quay về trang chủ
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8f7f6] text-[#211a16] py-10 px-4 sm:px-6 font-sans">
      <div className="max-w-4xl mx-auto space-y-6">
        
        {/* Header Info - Academic Precision Style */}
        <header className="bg-white border border-[#d8c2b6] rounded-2xl p-6 md:p-8 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 text-[#6d3807] text-xs font-bold uppercase tracking-wider mb-1.5">
              <Sparkles className="w-4 h-4 text-[#004d5e]" />
              <span>EduTest • Bài Thi Tuyển Sinh Đầu Vào</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold font-headline text-[#211a16]">{data.class.name}</h1>
            <p className="text-xs sm:text-sm text-[#52443a] mt-1.5 flex items-center gap-2 flex-wrap">
              <span>Giáo viên: <strong className="text-[#211a16]">{data.class.teacher_name || "Ban Đào Tạo"}</strong></span>
              <span>•</span>
              <span>Mã lớp: <strong className="font-mono text-[#6d3807] bg-[#fff1ea] px-2 py-0.5 rounded-md border border-[#ffb782]">{data.class.code}</strong></span>
              <span>•</span>
              <span>Thời gian: <strong className="text-[#211a16]">{data.exam.duration_minutes || 60} phút</strong></span>
            </p>
          </div>

          {step === "exam" && (
            <div className="flex items-center space-x-3 bg-[#fff1ea] border-2 border-[#ffb782] px-4 py-2.5 rounded-xl self-start sm:self-center shadow-2xs">
              <Clock className="w-5 h-5 text-[#6d3807] animate-pulse" />
              <div>
                <div className="text-[10px] uppercase font-bold text-[#6d3807]">Thời gian còn lại</div>
                <div className="text-lg font-mono font-extrabold text-[#6d3807] tabular-nums">{formatTimer(timeLeft)}</div>
              </div>
            </div>
          )}
        </header>

        {/* STEP 1: Candidate Information Form */}
        {step === "info" && (
          <div className="bg-white border border-[#d8c2b6] rounded-2xl p-8 md:p-10 shadow-xs max-w-xl mx-auto">
            <h2 className="text-2xl font-bold font-headline text-[#6d3807] mb-2">Đăng Ký Thông Tin Thí Sinh</h2>
            <p className="text-sm text-[#52443a] leading-relaxed mb-6">
              Bạn đang chuẩn bị làm bài kiểm tra năng lực đầu vào. Vui lòng cung cấp chính xác thông tin để giáo viên đánh giá trình độ và hướng dẫn xếp lớp phù hợp.
            </p>

            <form onSubmit={handleStartExam} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#52443a] uppercase mb-1.5">
                  Họ và tên thí sinh <span className="text-[#ba1a1a]">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#857469] absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    placeholder="Nguyễn Văn A"
                    value={candidateName}
                    onChange={(e) => setCandidateName(e.target.value)}
                    className="w-full bg-[#fff8f5] border border-[#d8c2b6] rounded-xl pl-10 pr-4 py-2.5 text-sm text-[#211a16] placeholder-[#857469] focus:outline-none focus:border-[#6d3807] focus:bg-white transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#52443a] uppercase mb-1.5">
                  Email liên hệ <span className="text-[#ba1a1a]">*</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#857469] absolute left-3.5 top-3.5" />
                  <input
                    type="email"
                    required
                    placeholder="example@gmail.com"
                    value={candidateEmail}
                    onChange={(e) => setCandidateEmail(e.target.value)}
                    className="w-full bg-[#fff8f5] border border-[#d8c2b6] rounded-xl pl-10 pr-4 py-2.5 text-sm text-[#211a16] placeholder-[#857469] focus:outline-none focus:border-[#6d3807] focus:bg-white transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#52443a] uppercase mb-1.5">
                  Số điện thoại
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#857469] absolute left-3.5 top-3.5" />
                  <input
                    type="tel"
                    placeholder="0912345678"
                    value={candidatePhone}
                    onChange={(e) => setCandidatePhone(e.target.value)}
                    className="w-full bg-[#fff8f5] border border-[#d8c2b6] rounded-xl pl-10 pr-4 py-2.5 text-sm text-[#211a16] placeholder-[#857469] focus:outline-none focus:border-[#6d3807] focus:bg-white transition"
                  />
                </div>
              </div>

              <div className="pt-4">
                <button
                  type="submit"
                  className="w-full py-3 bg-[#6d3807] hover:bg-[#8a4f1e] text-white font-bold rounded-xl shadow-xs hover:shadow-sm transition flex items-center justify-center space-x-2 text-sm"
                >
                  <span>Bắt Đầu Làm Bài</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>
        )}

        {/* STEP 2: Exam Questions & Answering */}
        {step === "exam" && (
          <div className="space-y-6">
            {/* Reading Passage if any */}
            {data.exam.reading_passage && (
              <div className="bg-white border border-[#d8c2b6] rounded-2xl p-6 md:p-8 shadow-xs">
                <h3 className="text-base font-bold font-headline text-[#6d3807] mb-3 flex items-center space-x-2">
                  <BookOpen className="w-5 h-5 text-[#004d5e]" />
                  <span>Đoạn Văn Đọc Hiểu (Reading Stimulus)</span>
                </h3>
                <div className="text-[#211a16] text-sm leading-relaxed whitespace-pre-wrap max-h-96 overflow-y-auto p-5 bg-[#fff8f5] rounded-xl border border-[#d8c2b6]">
                  {data.exam.reading_passage}
                </div>
              </div>
            )}

            {/* Questions List */}
            <div className="space-y-4">
              {(data.questions || []).map((q: any, idx: number) => {
                const options = q.content?.options || [];
                return (
                  <div key={q.id} className="bg-white border border-[#d8c2b6] rounded-2xl p-6 shadow-xs">
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="flex items-center space-x-2">
                        <span className="w-6 h-6 rounded-full bg-[#fff1ea] text-[#6d3807] font-bold text-xs flex items-center justify-center border border-[#ffb782]">
                          {idx + 1}
                        </span>
                        <h4 className="font-semibold text-[#211a16] text-sm">{q.prompt || q.content?.question || `Câu hỏi số ${idx + 1}`}</h4>
                      </div>
                      <span className="text-[10px] uppercase font-bold text-[#52443a] px-2.5 py-0.5 bg-[#ede0d9] rounded-full">
                        {q.category || q.skill}
                      </span>
                    </div>

                    {/* Multiple choice options */}
                    {options.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3">
                        {options.map((opt: any, oIdx: number) => {
                          const optKey = typeof opt === "string" ? opt : opt.key || opt.text || String.fromCharCode(65 + oIdx);
                          const isSelected = answers[q.id] === optKey;
                          return (
                            <button
                              key={oIdx}
                              type="button"
                              onClick={() => handleSelectAnswer(q.id, optKey)}
                              className={`text-left p-3.5 rounded-xl border text-sm transition flex items-center space-x-3 cursor-pointer ${
                                isSelected
                                  ? "bg-[#fff1ea] border-[#6d3807] text-[#6d3807] font-semibold shadow-2xs"
                                  : "bg-[#fff8f5] border-[#d8c2b6] text-[#211a16] hover:bg-[#f9ebe4]"
                              }`}
                            >
                              <span className={`w-5 h-5 rounded-full text-xs flex items-center justify-center border font-mono ${
                                isSelected ? "border-[#6d3807] bg-[#6d3807] text-white font-bold" : "border-[#d8c2b6] text-[#52443a] bg-white"
                              }`}>
                                {String.fromCharCode(65 + oIdx)}
                              </span>
                              <span>{typeof opt === "string" ? opt : opt.text || opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="mt-2">
                        <input
                          type="text"
                          placeholder="Nhập câu trả lời của bạn..."
                          value={answers[q.id] || ""}
                          onChange={(e) => handleSelectAnswer(q.id, e.target.value)}
                          className="w-full bg-[#fff8f5] border border-[#d8c2b6] rounded-xl px-4 py-2.5 text-sm text-[#211a16] placeholder-[#857469] focus:outline-none focus:border-[#6d3807] focus:bg-white transition"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Writing Prompt if any */}
            {data.exam.writing_prompt && (
              <div className="bg-white border border-[#d8c2b6] rounded-2xl p-6 md:p-8 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold font-headline text-[#6d3807] flex items-center space-x-2">
                    <FileText className="w-5 h-5 text-[#004d5e]" />
                    <span>Bài Viết Tự Luận (Writing Task)</span>
                  </h3>
                  <FloatingWordCounter text={writingEssay} minWords={150} variant="inline" />
                </div>
                <div className="p-4 bg-[#fff8f5] rounded-xl border border-[#d8c2b6] text-sm text-[#211a16] leading-relaxed">
                  {data.exam.writing_prompt}
                </div>
                <textarea
                  rows={8}
                  placeholder="Start typing your essay here (Viết bài luận tự luận của bạn tại đây)..."
                  value={writingEssay}
                  onChange={(e) => setWritingEssay(e.target.value)}
                  className="w-full bg-white border border-[#d8c2b6] rounded-2xl p-4 text-sm text-[#211a16] placeholder-[#857469] focus:outline-none focus:border-[#6d3807] focus:ring-2 focus:ring-[#6d3807]/10 transition leading-relaxed shadow-inner"
                ></textarea>
              </div>
            )}

            {/* Submit Action */}
            <div className="flex justify-end pt-4">
              <button
                type="button"
                onClick={handleSubmitExam}
                disabled={isSubmitting}
                className="px-8 py-3.5 bg-[#6d3807] hover:bg-[#8a4f1e] disabled:bg-[#d8c2b6] text-white font-bold rounded-xl shadow-xs hover:shadow-sm transition flex items-center space-x-2 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Đang nộp và chấm điểm AI...</span>
                  </>
                ) : (
                  <>
                    <span>Hoàn Tất & Nộp Bài Thi</span>
                    <CheckCircle2 className="w-5 h-5" />
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Results & Next Steps */}
        {step === "result" && (
          <div className="bg-white border border-[#d8c2b6] rounded-2xl p-8 md:p-10 shadow-sm text-center max-w-lg mx-auto space-y-6">
            <div className="w-20 h-20 rounded-full bg-[#fff1ea] text-[#6d3807] border border-[#ffb782] mx-auto flex items-center justify-center">
              <Award className="w-10 h-10" />
            </div>

            <div>
              <h2 className="text-2xl font-bold font-headline text-[#211a16]">Nộp Bài Thành Công!</h2>
              <p className="text-sm text-[#52443a] mt-1.5">
                Cảm ơn bạn <span className="text-[#6d3807] font-bold">{candidateName}</span> đã tham gia bài thi tuyển sinh đầu vào.
              </p>
            </div>

            <div className="bg-[#fff8f5] border border-[#d8c2b6] rounded-2xl p-5 flex items-center justify-around">
              <div>
                <div className="text-xs text-[#52443a] uppercase font-semibold">Ước Lượng Band</div>
                <div className="text-3xl font-extrabold font-mono text-[#6d3807] mt-1 tabular-nums">
                  {submissionResult?.overall_band || 6.5}
                </div>
              </div>
              <div className="h-10 w-px bg-[#d8c2b6]"></div>
              <div>
                <div className="text-xs text-[#52443a] uppercase font-semibold">Trạng Thái</div>
                <div className="text-xs font-bold text-amber-800 bg-[#fff1ea] px-3 py-1 rounded-full border border-[#ffb782] mt-2">
                  Đang Chờ Duyệt Lớp
                </div>
              </div>
            </div>

            <p className="text-xs text-[#52443a] leading-relaxed text-left bg-[#fff8f5] p-4 rounded-xl border border-[#d8c2b6]">
              ℹ️ Kết quả bài làm của bạn đã được chuyển tới giáo viên phụ trách lớp <strong>{data.class.name}</strong>. Giáo viên sẽ liên hệ qua email <strong>{candidateEmail}</strong> để thông báo xếp lớp và hướng dẫn học tập.
            </p>

            <Link
              href="/"
              className="block w-full py-3 bg-[#6d3807] hover:bg-[#8a4f1e] text-white font-bold rounded-xl transition text-sm shadow-xs"
            >
              Quay Về Trang Chủ
            </Link>
          </div>
        )}

      </div>
    </div>
  );
}
