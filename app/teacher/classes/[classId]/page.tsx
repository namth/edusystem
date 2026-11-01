"use client";

import { useState, useEffect, useRef } from "react";
import TeacherLayout from "@/components/TeacherLayout";
import EmptyState from "@/components/EmptyState";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import {
  BookOpen,
  BookMarked,
  UserPlus,
  Users,
  ArrowLeft,
  Loader2,
  CheckCircle2,
  Clock,
  X,
  Save,
  Copy,
  PlusCircle,
  FileText,
  Award,
  Edit3,
  Eye,
  Trash2,
  Volume2,
  Send,
  Lock,
  Unlock,
  Calendar,
  ChevronRight,
  ChevronDown,
  Layers,
  ArrowRight,
  Sparkles,
  CheckSquare,
  RefreshCw,
} from "lucide-react";

interface ClassDetail {
  id: string;
  name: string;
  code: string;
  teacher_id: string;
  schedule: string;
  description: string;
  max_slots: number;
  course_id?: string | null;
  unlocked_progress?: UnlockedProgressItem[];
}

interface StudentInClass {
  id: string;
  name: string;
  email: string;
  username?: string;
  phone?: string;
  created_at: string;
}

interface CurriculumItem {
  id: string;
  course_id?: string;
  parent_id?: string | null;
  title: string;
  type: "UNIT" | "LESSON" | "EXAM";
  exam_id?: string | null;
  order_index?: number;
  children?: CurriculumItem[];
}

interface CourseOption {
  id: string;
  title: string;
  description?: string;
}

interface UnlockedProgressItem {
  curriculum_item_id: string;
  is_unlocked: boolean;
  unlocked_at?: string;
  due_date?: string | null;
}

export default function TeacherClassDetailPage() {
  const params = useParams();
  const router = useRouter();
  const classId = (params?.classId || "cls_101") as string;
  const { user } = useAuth();

  // 3 Tabs in exact required order: Lộ trình học, Điểm bài thi, Danh sách học viên
  const [activeTab, setActiveTab] = useState<"curriculum" | "gradebook" | "students">("curriculum");

  const [cls, setCls] = useState<ClassDetail | null>(null);
  const [students, setStudents] = useState<StudentInClass[]>([]);
  const [boundCourse, setBoundCourse] = useState<CourseOption | null>(null);
  const [curriculumItems, setCurriculumItems] = useState<CurriculumItem[]>([]);
  const [availableCourses, setAvailableCourses] = useState<CourseOption[]>([]);
  const [allExamsRepo, setAllExamsRepo] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [unlockedProgressMap, setUnlockedProgressMap] = useState<Record<string, { is_unlocked: boolean; due_date?: string }>>({});
  const [expandedUnits, setExpandedUnits] = useState<Record<string, boolean>>({});

  const toggleUnitExpand = (unitId: string) => {
    setExpandedUnits((prev) => ({ ...prev, [unitId]: prev[unitId] === false }));
  };

  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState(false);
  // Unified Smooth Sliding Toast Notification System
  const [toast, setToast] = useState<{ message: string; type?: "success" | "lock" | "info" | "error" } | null>(null);
  const [toastVisible, setToastVisible] = useState(false);
  const toastTimerRef = useRef<NodeJS.Timeout | null>(null);

  const showToast = (message: string, type: "success" | "lock" | "info" | "error" = "success") => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast({ message, type });
    setToastVisible(true);

    toastTimerRef.current = setTimeout(() => {
      setToastVisible(false);
      setTimeout(() => setToast(null), 350);
    }, 3500);
  };

  const hideToast = () => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToastVisible(false);
    setTimeout(() => setToast(null), 350);
  };

  // Gradebook drilldown state: selected exam for class scoreboard view
  const [selectedExamIdForGradebook, setSelectedExamIdForGradebook] = useState<string | null>(null);

  // Select Course Modal State
  const [showSelectCourseModal, setShowSelectCourseModal] = useState(false);
  const [selectedCourseToBind, setSelectedCourseToBind] = useState<string>("");
  const [isBindingCourse, setIsBindingCourse] = useState(false);

  // Due Date Modal State
  const [showDueDateModal, setShowDueDateModal] = useState(false);
  const [targetItemForDueDate, setTargetItemForDueDate] = useState<CurriculumItem | null>(null);
  const [dueDateInput, setDueDateInput] = useState<string>("");

  // Create Student Modal State
  const [showCreateStudentModal, setShowCreateStudentModal] = useState(false);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [defaultPassword, setDefaultPassword] = useState("123456");

  // Exam Preview Modal State
  const [previewExam, setPreviewExam] = useState<any | null>(null);

  // Live Submission Review Modal State
  const [selectedSubmission, setSelectedSubmission] = useState<any | null>(null);
  const [reviewStudentName, setReviewStudentName] = useState("");
  const [reviewExamTitle, setReviewExamTitle] = useState("");
  const [overrideScore, setOverrideScore] = useState<number>(7.5);
  const [teacherNote, setTeacherNote] = useState("");
  const [isSavingReview, setIsSavingReview] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch Class Detail & Data via Server API
  const fetchClassData = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/teacher/classes?classId=${classId}`);
      const json = await res.json().catch(() => ({ success: false }));

      if (json.success && json.class) {
        setCls({
          id: json.class.id,
          name: json.class.name,
          code: json.class.code,
          teacher_id: json.class.teacher_id,
          schedule: json.class.schedule || "Thứ 2 - Thứ 4 - Thứ 6 (18:00 - 20:00)",
          description: json.class.description || "Lớp luyện thi IELTS chuyên sâu target 7.5+",
          max_slots: json.class.max_slots || 30,
          course_id: json.class.course_id,
          unlocked_progress: json.class.unlocked_progress || [],
        });

        // Initialize unlocked progress map
        const progressMap: Record<string, { is_unlocked: boolean; due_date?: string }> = {};
        if (Array.isArray(json.class.unlocked_progress)) {
          json.class.unlocked_progress.forEach((p: any) => {
            progressMap[p.curriculum_item_id] = {
              is_unlocked: !!p.is_unlocked,
              due_date: p.due_date || undefined,
            };
          });
        }
        setUnlockedProgressMap(progressMap);

        if (Array.isArray(json.students)) {
          setStudents(
            json.students.map((u: any) => ({
              id: u.id,
              name: u.name,
              email: u.email,
              username: u.username || u.id,
              phone: u.phone || "0912345678",
              created_at: new Date(u.created_at || Date.now()).toLocaleDateString("vi-VN"),
            }))
          );
        }

        if (json.course) {
          setBoundCourse(json.course);
        } else {
          setBoundCourse(null);
        }

        if (Array.isArray(json.curriculumItems)) {
          setCurriculumItems(json.curriculumItems.sort((a: any, b: any) => a.order_index - b.order_index));
        }

        if (Array.isArray(json.exams)) {
          setAllExamsRepo(json.exams);
        }

        if (Array.isArray(json.submissions)) {
          setSubmissions(json.submissions);
        }
      }
    } catch (e) {
      console.error("Fetch class data error:", e);
    } finally {
      setLoading(false);
    }
  };

  const [approvingSubId, setApprovingSubId] = useState<string | null>(null);

  const handleApproveCandidate = async (sub: any) => {
    try {
      setApprovingSubId(sub.id);
      const res = await fetch(`/api/teacher/classes/${classId}/approve-candidate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submission_id: sub.id,
          candidate_email: sub.candidate_email,
          candidate_name: sub.candidate_name,
          candidate_phone: sub.candidate_phone,
        }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(`✅ ${json.message}`, "success");
        await fetchClassData();
      } else {
        showToast(`❌ ${json.error || "Duyệt học viên thất bại"}`, "error");
      }
    } catch (err: any) {
      showToast("❌ Lỗi kết nối khi duyệt học viên", "error");
    } finally {
      setApprovingSubId(null);
    }
  };

  // Fetch Available Courses for Binding Modal
  const fetchAvailableCourses = async () => {
    try {
      const res = await fetch("/api/teacher/courses");
      const json = await res.json().catch(() => ({ success: false }));
      if (json.success && Array.isArray(json.courses)) {
        setAvailableCourses(json.courses);
        if (json.courses.length > 0) {
          setSelectedCourseToBind(json.courses[0].id);
        }
      }
    } catch (e) {
      console.error("Fetch available courses error:", e);
    }
  };

  useEffect(() => {
    fetchClassData();
    fetchAvailableCourses();
  }, [classId]);

  // Bind Selected Course / Roadmap to Class
  const handleBindCourseToClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourseToBind) return;

    setIsBindingCourse(true);
    try {
      const res = await fetch("/api/teacher/classes", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classId,
          courseId: selectedCourseToBind,
        }),
      });

      const json = await res.json().catch(() => ({ success: false }));
      if (json.success) {
        showToast("Đã gán Lộ trình học tập thành công cho lớp!", "success");
        setShowSelectCourseModal(false);
        fetchClassData();
      } else {
        showToast("Lỗi gán lộ trình: " + (json.error || "Không thể lưu vào máy chủ"), "error");
      }
    } catch (err: any) {
      console.error(err);
      showToast("Lỗi gán lộ trình: " + (err.message || err), "error");
    } finally {
      setIsBindingCourse(false);
    }
  };

  // Toggle Unlock / Lock for a Curriculum Item
  const toggleItemUnlock = async (item: CurriculumItem) => {
    const currentProgress = unlockedProgressMap[item.id] || { is_unlocked: false };
    const newUnlockedState = !currentProgress.is_unlocked;

    const updatedMap = {
      ...unlockedProgressMap,
      [item.id]: {
        ...currentProgress,
        is_unlocked: newUnlockedState,
        unlocked_at: newUnlockedState ? new Date().toISOString() : undefined,
      },
    };

    setUnlockedProgressMap(updatedMap);

    // Save to Database
    const payload = Object.entries(updatedMap).map(([id, info]) => ({
      curriculum_item_id: id,
      is_unlocked: info.is_unlocked,
      due_date: info.due_date || null,
    }));

    try {
      await fetch("/api/teacher/classes", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classId,
          unlockedProgress: payload,
        }),
      });
      showToast(
        newUnlockedState ? `Đã mở khóa "${item.title}"!` : `Đã khóa "${item.title}"!`,
        newUnlockedState ? "success" : "lock"
      );
    } catch (err) {
      console.error("Save unlock progress error:", err);
      showToast("Lỗi cập nhật trạng thái mở khóa!", "error");
    }
  };

  // Toggle Bulk Unlock / Lock for all items in curriculum
  const toggleBulkUnlock = async (newUnlockedState: boolean) => {
    const getAllItemIds = (items: CurriculumItem[]): string[] => {
      let ids: string[] = [];
      (items || []).forEach((item) => {
        ids.push(item.id);
        if (Array.isArray(item.children)) {
          ids = ids.concat(getAllItemIds(item.children));
        }
      });
      return ids;
    };

    const allIds = getAllItemIds(curriculumItems);
    const updatedMap = { ...unlockedProgressMap };
    allIds.forEach((id) => {
      updatedMap[id] = {
        ...(updatedMap[id] || {}),
        is_unlocked: newUnlockedState,
      };
    });

    setUnlockedProgressMap(updatedMap);

    const payload = Object.entries(updatedMap).map(([id, info]) => ({
      curriculum_item_id: id,
      is_unlocked: info.is_unlocked,
      due_date: info.due_date || null,
    }));

    try {
      await fetch("/api/teacher/classes", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classId,
          unlockedProgress: payload,
        }),
      });

      showToast(
        newUnlockedState
          ? "Đã mở khóa toàn bộ bài học & đề thi trong lộ trình!"
          : "Đã khóa toàn bộ bài học & đề thi trong lộ trình!",
        newUnlockedState ? "success" : "lock"
      );
    } catch (err) {
      console.error("Bulk toggle unlock error:", err);
      showToast("Lỗi khi cập nhật toàn bộ lộ trình!", "error");
    }
  };

  // Open Due Date Modal for an Exam / Lesson
  const openSetDueDateModal = (item: CurriculumItem) => {
    setTargetItemForDueDate(item);
    const existing = unlockedProgressMap[item.id]?.due_date || "";
    setDueDateInput(existing ? existing.split("T")[0] : "");
    setShowDueDateModal(true);
  };

  // Save Due Date for Item
  const handleSaveDueDate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetItemForDueDate) return;

    const currentProgress = unlockedProgressMap[targetItemForDueDate.id] || { is_unlocked: false };
    const updatedMap = {
      ...unlockedProgressMap,
      [targetItemForDueDate.id]: {
        ...currentProgress,
        due_date: dueDateInput ? new Date(dueDateInput).toISOString() : undefined,
      },
    };

    setUnlockedProgressMap(updatedMap);
    setShowDueDateModal(false);

    const payload = Object.entries(updatedMap).map(([id, info]) => ({
      curriculum_item_id: id,
      is_unlocked: info.is_unlocked,
      due_date: info.due_date || null,
    }));

    try {
      await fetch("/api/teacher/classes", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classId,
          unlockedProgress: payload,
        }),
      });
      showToast(`Đã đặt hạn nộp bài thành công cho "${targetItemForDueDate.title}"!`, "success");
    } catch (err) {
      console.error("Save due date error:", err);
      showToast("Lỗi khi lưu hạn nộp bài!", "error");
    }
  };

  // Create Student for this class
  const handleCreateStudentForThisClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !defaultPassword.trim()) return;

    setIsSubmitting(true);
    try {
      const studentId = `student_${Date.now().toString().slice(-4)}`;
      const studentUsername = username.trim() || `st_${Date.now().toString().slice(-4)}`;
      const studentEmail = email.trim() || `${studentUsername}@student.edu.vn`;

      const { error: userErr } = await supabase.from("users").insert([
        {
          id: studentId,
          name: name.trim(),
          username: studentUsername,
          email: studentEmail,
          password: defaultPassword.trim(),
          role: "STUDENT",
          phone: phone.trim() || "0912345678",
          target_band: "IELTS 7.0",
          must_change_password: true,
        },
      ]);

      if (userErr) {
        showToast("Lỗi tạo tài khoản học sinh: " + userErr.message, "error");
        return;
      }

      await supabase.from("enrollments").insert([
        {
          id: `enr_${Date.now().toString().slice(-4)}`,
          student_id: studentId,
          class_id: classId,
        },
      ]);

      showToast(`Đã tạo học sinh "${name}" và gán vào lớp này thành công!`, "success");
      setShowCreateStudentModal(false);
      setName("");
      setUsername("");
      setEmail("");
      setPhone("");
      fetchClassData();
    } catch (e) {
      console.error(e);
      showToast("Lỗi khi thêm học viên vào lớp!", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const openPreviewExamModal = (examId: string) => {
    const found = allExamsRepo.find((ex) => ex.id === examId);
    if (found) {
      setPreviewExam(found);
    } else {
      showToast("Không tìm thấy thông tin đề thi.", "error");
    }
  };

  const openSubmissionReviewModal = (studentName: string, examTitle: string, sub: any) => {
    setReviewStudentName(studentName);
    setReviewExamTitle(examTitle);
    setSelectedSubmission(sub);
    setOverrideScore(Number(sub?.final_score || sub?.score || sub?.ai_score || 7.5));
    setTeacherNote(sub?.teacher_review?.teacher_note || sub?.ai_feedback?.teacher_note || "");
  };

  const handleSaveTeacherReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubmission) return;

    setIsSavingReview(true);
    try {
      const existingFeedback = selectedSubmission.ai_feedback || {};
      const updatedFeedback = {
        ...existingFeedback,
        teacher_note: teacherNote.trim(),
        overridden_score: overrideScore,
        reviewed_at: new Date().toISOString(),
        reviewed_by: user?.name || "Giáo Viên Phụ Trách",
      };

      const { error } = await supabase
        .from("submissions")
        .update({
          score: overrideScore,
          final_score: overrideScore,
          ai_feedback: updatedFeedback,
          status: "TEACHER_REVIEWED",
        })
        .eq("id", selectedSubmission.id);

      if (error) {
        showToast("Lỗi lưu nhận xét: " + error.message, "error");
        return;
      }

      showToast("Đã phê duyệt & lưu điểm cho học viên thành công!", "success");
      setSelectedSubmission(null);
      fetchClassData();
    } catch (err) {
      console.error(err);
      showToast("Lỗi khi lưu đánh giá bài làm!", "error");
    } finally {
      setIsSavingReview(false);
    }
  };

  const copyInviteLink = () => {
    if (!cls) return;
    navigator.clipboard.writeText(`http://localhost:3000/login?code=${cls.code}`);
    setCopiedCode(true);
    showToast(`Đã sao chép link mời lớp học (Mã: ${cls.code}) vào clipboard!`, "success");
    setTimeout(() => setCopiedCode(false), 3000);
  };

  // Filter exams in curriculum roadmap for Gradebook Matrix (recursive for tree structure)
  const getAllExamsFromTree = (items: CurriculumItem[]): CurriculumItem[] => {
    let list: CurriculumItem[] = [];
    (items || []).forEach((item) => {
      const isExam = item.type === "EXAM" || (item.type !== "LESSON" && item.type !== "UNIT" && !!item.exam_id);
      if (isExam) {
        list.push(item);
      }
      if (Array.isArray(item.children)) {
        list = list.concat(getAllExamsFromTree(item.children));
      }
    });
    return list;
  };

  const roadmapExams = getAllExamsFromTree(curriculumItems);

  if (loading) {
    return (
      <TeacherLayout>
        <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
          <Loader2 className="w-10 h-10 animate-spin text-[#6d3807]" />
          <p className="text-gray-500 font-medium">Đang nạp dữ liệu lớp học...</p>
        </div>
      </TeacherLayout>
    );
  }

  return (
    <TeacherLayout>
      <div className="max-w-[1280px] mx-auto space-y-6 font-sans text-[#211a16]">
        {/* Unified Smooth Sliding Toast Notification Banner */}
        <div
          className={`overflow-hidden transition-all duration-300 ease-in-out ${
            toastVisible && toast && activeTab !== "curriculum"
              ? "max-h-24 opacity-100 translate-y-0 my-2"
              : "max-h-0 opacity-0 -translate-y-2 pointer-events-none my-0"
          }`}
        >
          {toast && (
            <div
              className={`p-3.5 rounded-xl border flex items-center justify-between shadow-xs transition-all ${
                toast.type === "lock"
                  ? "bg-[#fff1ea] border-[#d8c2b6] text-[#6d3807]"
                  : toast.type === "error"
                  ? "bg-rose-50 border-rose-200 text-rose-800"
                  : "bg-emerald-50 border-emerald-200 text-emerald-800"
              }`}
            >
              <div className="flex items-center space-x-2.5">
                {toast.type === "lock" ? (
                  <div className="w-6 h-6 rounded-lg bg-[#ffdcc5] flex items-center justify-center shrink-0">
                    <Lock className="w-3.5 h-3.5 text-[#6d3807]" />
                  </div>
                ) : toast.type === "error" ? (
                  <div className="w-6 h-6 rounded-lg bg-rose-100 flex items-center justify-center shrink-0">
                    <X className="w-3.5 h-3.5 text-rose-600" />
                  </div>
                ) : (
                  <div className="w-6 h-6 rounded-lg bg-emerald-100 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  </div>
                )}
                <span className="text-xs font-bold">{toast.message}</span>
              </div>
              <button
                onClick={hideToast}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-black/5 transition"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Stitch-Aligned Class Overview Banner */}
        <div className="bg-white border border-[#d8c2b6] rounded-2xl p-6 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="flex items-center space-x-2 text-xs text-[#52443a]">
              <Link href="/teacher/classes" className="hover:text-[#6d3807] transition flex items-center gap-1 font-medium">
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Quản Lý Lớp Học</span>
              </Link>
              <span>/</span>
              <span className="font-semibold text-[#211a16]">{cls?.name}</span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl md:text-3xl font-bold font-headline text-[#211a16]">{cls?.name}</h1>
              <button
                type="button"
                onClick={copyInviteLink}
                className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#fff1ea] hover:bg-[#ffdcc5] text-[#6d3807] font-mono font-bold text-xs rounded-full border border-[#ffb782] shadow-2xs transition cursor-pointer"
                title="Sao chép link mời vào lớp"
              >
                {copiedCode ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{cls?.code}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-[#52443a]">
              <span className="flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#857469]" />
                <span>{cls?.schedule || "Lịch học linh hoạt"}</span>
              </span>
              <span>•</span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                Active Cohort (Lớp Đang Hoạt Động)
              </span>
            </div>
          </div>

          {/* Right Capacity Stat Widget & Action Buttons */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 border-t lg:border-t-0 pt-4 lg:pt-0 lg:pl-6 lg:border-l border-[#d8c2b6]/60">
            {/* Capacity tracker bar */}
            <div className="bg-[#fff8f5] p-3.5 rounded-xl border border-[#d8c2b6] min-w-[200px]">
              <div className="flex justify-between items-center text-xs mb-1.5">
                <span className="text-[#52443a] font-medium">Sĩ số lớp:</span>
                <span className="font-mono font-bold text-[#6d3807] tabular-nums">
                  {students.length} / {cls?.max_slots || 30}
                </span>
              </div>
              <div className="w-full h-2 bg-[#ede0d9] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#6d3807] rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.min(100, Math.round((students.length / (cls?.max_slots || 30)) * 100))}%`,
                  }}
                />
              </div>
              <div className="text-[10px] text-right text-[#857469] mt-1">
                {Math.round((students.length / (cls?.max_slots || 30)) * 100)}% công suất lớp
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                onClick={() => {
                  fetchAvailableCourses();
                  setShowSelectCourseModal(true);
                }}
                className="flex items-center justify-center space-x-2 px-4 py-2.5 bg-[#6d3807] text-white rounded-xl font-medium shadow-xs hover:bg-[#8a4f1e] transition text-xs whitespace-nowrap cursor-pointer"
              >
                <Layers className="w-4 h-4" />
                <span>{boundCourse ? "Đổi Lộ Trình Học" : "Chọn Lộ Trình Cho Lớp"}</span>
              </button>
              <button
                onClick={copyInviteLink}
                className="flex items-center justify-center space-x-2 px-4 py-2 bg-white border border-[#d8c2b6] rounded-xl text-[#211a16] text-xs font-semibold hover:bg-[#fff8f5] transition whitespace-nowrap cursor-pointer"
              >
                {copiedCode ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-[#6d3807]" />}
                <span>{copiedCode ? "Đã sao chép link" : "Sao chép link mời"}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Bound Course Header Information Card */}
        <div className="bg-[#6d3807] rounded-2xl p-6 text-white shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 text-[#ffdcc5] text-xs uppercase font-bold tracking-wider mb-1">
              <BookOpen className="w-4 h-4" />
              <span>Lộ trình học tập chính thức của lớp</span>
            </div>
            <h2 className="text-xl font-extrabold">{boundCourse ? boundCourse.title : "Chưa chọn lộ trình học tập"}</h2>
            <p className="text-sm text-[#fff1ea] mt-1 max-w-2xl">
              {boundCourse
                ? boundCourse.description || "Lộ trình học chuẩn hóa giúp học viên tích lũy đủ 4 kỹ năng IELTS."
                : "Nhấn nút 'Chọn Lộ Trình Học Cho Lớp' bên trên để liên kết khóa học và mở khóa các bài học/đề thi."}
            </p>
          </div>
          {boundCourse && (
            <div className="bg-white/10 backdrop-blur-md px-4 py-3 rounded-xl border border-white/20 text-center min-w-[140px]">
              <span className="text-xs text-[#ffdcc5] block">Tổng mục lộ trình</span>
              <span className="text-2xl font-black">{curriculumItems.length}</span>
              <span className="text-xs text-[#fff1ea] block mt-0.5">Bài học / Đề thi</span>
            </div>
          )}
        </div>

        {/* 3 Main Tabs in Exact Order: 1. Lộ trình học, 2. Điểm bài thi, 3. Danh sách học viên */}
        <div className="flex border-b border-gray-200">
          <button
            onClick={() => {
              setActiveTab("curriculum");
              setSelectedExamIdForGradebook(null);
            }}
            className={`flex items-center space-x-2 px-5 py-3 font-semibold text-sm border-b-2 transition ${
              activeTab === "curriculum"
                ? "border-[#6d3807] text-[#6d3807]"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>1. Lộ trình học</span>
            <span className="ml-1.5 px-2 py-0.5 rounded-full text-xs bg-[#fff1ea] text-[#6d3807]">
              {curriculumItems.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab("gradebook")}
            className={`flex items-center space-x-2 px-5 py-3 font-semibold text-sm border-b-2 transition ${
              activeTab === "gradebook"
                ? "border-[#6d3807] text-[#6d3807]"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            <Award className="w-4 h-4" />
            <span>2. Điểm bài thi</span>
            <span className="ml-1.5 px-2 py-0.5 rounded-full text-xs bg-[#fff1ea] text-[#6d3807]">
              {roadmapExams.length} Đề
            </span>
          </button>

          <button
            onClick={() => {
              setActiveTab("students");
              setSelectedExamIdForGradebook(null);
            }}
            className={`flex items-center space-x-2 px-5 py-3 font-semibold text-sm border-b-2 transition ${
              activeTab === "students"
                ? "border-[#6d3807] text-[#6d3807]"
                : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            <Users className="w-4 h-4" />
            <span>3. Danh sách học viên</span>
            <span className="ml-1.5 px-2 py-0.5 rounded-full text-xs bg-gray-100 text-gray-700">
              {students.length}
            </span>
          </button>
        </div>

        {/* ========================================================================= */}
        {/* TAB 1: LỘ TRÌNH HỌC TẬP (CURRICULUM ROADMAP & UNLOCKING/DUE DATES) */}
        {/* ========================================================================= */}
        {activeTab === "curriculum" && (
          <div className="space-y-6">
            {!boundCourse ? (
              <div className="py-16 text-center bg-white rounded-2xl border border-[#d8c2b6] space-y-4 shadow-2xs">
                <div className="w-14 h-14 bg-[#fff1ea] rounded-2xl flex items-center justify-center mx-auto text-[#6d3807] shadow-sm">
                  <BookOpen className="w-7 h-7" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-[#211a16]">Lớp học chưa chọn Lộ trình học tập</h3>
                  <p className="text-xs text-[#52443a] max-w-md mx-auto">
                    Vui lòng chọn lộ trình học tập để hiển thị các Unit, Bài học và Đề thi cho lớp học này.
                  </p>
                </div>
                <button
                  onClick={() => {
                    fetchAvailableCourses();
                    setShowSelectCourseModal(true);
                  }}
                  className="px-5 py-2.5 bg-[#6d3807] hover:bg-[#572c05] text-white rounded-xl font-bold transition shadow-xs inline-flex items-center space-x-2 text-xs"
                >
                  <Layers className="w-4 h-4" />
                  <span>Chọn Lộ Trình Học Cho Lớp Ngay</span>
                </button>
              </div>
            ) : curriculumItems.length === 0 ? (
              <div className="py-16 text-center bg-white rounded-2xl border border-[#d8c2b6] space-y-3 shadow-2xs">
                <div className="w-12 h-12 bg-[#fff1ea] rounded-full flex items-center justify-center mx-auto text-[#6d3807]">
                  <BookMarked className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-[#211a16]">Chưa có bài học hoặc đề thi trong lộ trình này</h3>
                  <p className="text-xs text-[#52443a] max-w-md mx-auto">
                    Hãy vào trang Quản lý Đề thi / Khóa học để biên soạn thêm bài học và đề thi vào lộ trình.
                  </p>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-[#d8c2b6] p-6 shadow-2xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[#d8c2b6]/40 gap-3">
                  <div>
                    <h3 className="text-base font-bold text-[#211a16]">Chi tiết Lộ trình học tập & Mở khóa</h3>
                    <p className="text-xs text-[#52443a] mt-0.5">
                      Giáo viên có thể mở khóa/khóa từng bài học/đề thi hoặc Mở Khóa / Khóa Toàn Bộ lộ trình.
                    </p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => toggleBulkUnlock(true)}
                      className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[#6d3807] text-white hover:bg-[#572c05] shadow-xs flex items-center space-x-1.5 transition"
                    >
                      <Unlock className="w-3.5 h-3.5" />
                      <span>Mở Khóa Tất Cả</span>
                    </button>
                    <button
                      onClick={() => toggleBulkUnlock(false)}
                      className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[#fff1ea] text-[#6d3807] hover:bg-[#ffdcc5] border border-[#d8c2b6] flex items-center space-x-1.5 transition"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Khóa Tất Cả</span>
                    </button>
                  </div>
                </div>

                {/* Smooth Slide Alert for Bulk Action */}
                <div
                  className={`overflow-hidden transition-all duration-300 ease-in-out ${
                    toastVisible && toast
                      ? "max-h-24 opacity-100 translate-y-0 my-3"
                      : "max-h-0 opacity-0 -translate-y-2 pointer-events-none"
                  }`}
                >
                  {toast && (
                    <div
                      className={`p-3.5 rounded-xl border flex items-center justify-between shadow-xs transition-all ${
                        toast.type === "lock"
                          ? "bg-[#fff1ea] border-[#d8c2b6] text-[#6d3807]"
                          : toast.type === "error"
                          ? "bg-rose-50 border-rose-200 text-rose-800"
                          : "bg-emerald-50 border-emerald-200 text-emerald-800"
                      }`}
                    >
                      <div className="flex items-center space-x-2.5">
                        {toast.type === "lock" ? (
                          <div className="w-6 h-6 rounded-lg bg-[#ffdcc5] flex items-center justify-center shrink-0">
                            <Lock className="w-3.5 h-3.5 text-[#6d3807]" />
                          </div>
                        ) : toast.type === "error" ? (
                          <div className="w-6 h-6 rounded-lg bg-rose-100 flex items-center justify-center shrink-0">
                            <X className="w-3.5 h-3.5 text-rose-600" />
                          </div>
                        ) : (
                          <div className="w-6 h-6 rounded-lg bg-emerald-100 flex items-center justify-center shrink-0">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          </div>
                        )}
                        <span className="text-xs font-bold">{toast.message}</span>
                      </div>
                      <button
                        onClick={hideToast}
                        className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-black/5 transition"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-3 transition-all duration-200">
                  {(() => {
                    const rootNodes = curriculumItems.filter((i) => !i.parent_id);

                    const getChildrenOfNode = (node: CurriculumItem): CurriculumItem[] => {
                      if (Array.isArray(node.children) && node.children.length > 0) {
                        return node.children;
                      }
                      return curriculumItems.filter((i) => i.parent_id === node.id);
                    };

                    if (rootNodes.length === 0) {
                      return (
                        <div className="py-12 text-center text-[#52443a] text-sm">
                          Không tìm thấy mục bài học/đề thi nào ở cấp gốc.
                        </div>
                      );
                    }

                    return rootNodes.map((rootNode, rootIdx) => {
                      const children = getChildrenOfNode(rootNode);
                      const isUnit = rootNode.type === "UNIT";
                      const isExpanded = expandedUnits[rootNode.id] !== false;
                      const rootProgress = unlockedProgressMap[rootNode.id] || { is_unlocked: false };
                      const isRootUnlocked = rootProgress.is_unlocked;
                      const rootDueDate = rootProgress.due_date
                        ? new Date(rootProgress.due_date).toLocaleDateString("vi-VN")
                        : null;
                      const isRootExam = rootNode.type === "EXAM" || (rootNode.type !== "LESSON" && !!rootNode.exam_id);

                      return (
                        <div
                          key={rootNode.id}
                          className="bg-white rounded-2xl border border-[#d8c2b6] shadow-2xs overflow-hidden transition-all duration-150"
                        >
                          {/* ROOT HEADER BAR (UNIT CONTAINER OR STANDALONE EXAM/LESSON) */}
                          <div
                            className={`relative p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 border-b overflow-hidden ${
                              isUnit
                                ? "bg-[#fff8f5] border-[#d8c2b6]/60"
                                : !isRootUnlocked
                                ? "bg-[#faf8f6] border-[#d8c2b6]/30"
                                : "bg-[#faf8f6] border-[#d8c2b6]/30"
                            }`}
                          >
                            {/* Dark Overlay for Standalone Root Item when Locked */}
                            {!isUnit && !isRootUnlocked && (
                              <div className="absolute -inset-1 bg-black/30 z-10 pointer-events-none" />
                            )}

                            <div className="flex items-center space-x-2.5 relative z-0">
                              {isUnit ? (
                                <button
                                  type="button"
                                  onClick={() => toggleUnitExpand(rootNode.id)}
                                  className="p-1 text-[#6d3807] hover:bg-[#fff1ea] rounded-lg transition-all shrink-0"
                                >
                                  {isExpanded ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
                                </button>
                              ) : (
                                <div className="w-7 h-7 rounded-lg bg-[#fff1ea] text-[#6d3807] flex items-center justify-center font-bold text-xs shrink-0">
                                  {isRootExam ? <Award className="w-4 h-4 text-amber-600" /> : <BookOpen className="w-4 h-4 text-blue-600" />}
                                </div>
                              )}

                              <div>
                                <div className="flex items-center space-x-2">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                      isUnit
                                        ? "bg-[#6d3807] text-white"
                                        : isRootExam
                                        ? "bg-amber-600 text-white"
                                        : "bg-blue-600 text-white"
                                    }`}
                                  >
                                    {isUnit ? "UNIT" : isRootExam ? "ĐỀ THI" : "BÀI HỌC"}
                                  </span>

                                  {isUnit && (
                                    <span className="text-[11px] font-semibold text-[#6d3807] bg-[#fff1ea] px-2.5 py-0.5 rounded-full border border-[#d8c2b6]/60">
                                      {children.length} bài học / đề thi
                                    </span>
                                  )}
                                </div>
                                <h3 className="text-sm font-bold text-[#211a16] mt-0.5">{rootNode.title}</h3>
                                {!isUnit && isRootExam && rootDueDate && (
                                  <p className="text-xs text-amber-700 font-medium mt-0.5 flex items-center space-x-1">
                                    <Clock className="w-3 h-3 text-[#6d3807]" />
                                    <span>Hạn nộp bài: {rootDueDate}</span>
                                  </p>
                                )}
                              </div>
                            </div>

                            {!isUnit && (
                              <div className="flex items-center space-x-2 self-end md:self-auto">
                                {isRootExam && (
                                  <button
                                    onClick={() => openSetDueDateModal(rootNode)}
                                    disabled={!isRootUnlocked}
                                    className={`px-2.5 py-1.5 bg-[#fff1ea] text-[#6d3807] hover:bg-[#ffdcc5] border border-[#d8c2b6] rounded-lg text-xs font-semibold flex items-center space-x-1 transition relative z-0 ${
                                      !isRootUnlocked ? "opacity-60 cursor-not-allowed" : ""
                                    }`}
                                  >
                                    <Calendar className="w-3.5 h-3.5" />
                                    <span>{rootDueDate ? "Đổi Hạn Nộp" : "Hạn Nộp Bài"}</span>
                                  </button>
                                )}

                                {isRootUnlocked ? (
                                  <div
                                    className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center relative z-20 shadow-xs shrink-0"
                                    title="Đã mở khóa"
                                  >
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                  </div>
                                ) : (
                                  <div
                                    className="w-8 h-8 rounded-lg bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center relative z-20 shadow-xs shrink-0"
                                    title="Đang khóa"
                                  >
                                    <Lock className="w-4 h-4 text-rose-600" />
                                  </div>
                                )}

                                <button
                                  onClick={() => toggleItemUnlock(rootNode)}
                                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition relative z-20 shadow-sm ${
                                    isRootUnlocked
                                      ? "bg-white text-[#52443a] hover:bg-[#fff1ea] border border-[#d8c2b6]/60"
                                      : "bg-[#6d3807] text-white hover:bg-[#572c05]"
                                  }`}
                                >
                                  {isRootUnlocked ? (
                                    <>
                                      <Lock className="w-3.5 h-3.5" />
                                      <span>Khóa Lại</span>
                                    </>
                                  ) : (
                                    <>
                                      <Unlock className="w-3.5 h-3.5" />
                                      <span>Mở Khóa</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            )}
                          </div>

                          {/* CHILD ITEMS (LESSONS & EXAMS WRAPPED INSIDE UNIT) */}
                          {isUnit && isExpanded && (
                            <div className="p-3 pl-8 sm:pl-10 bg-white space-y-2 border-t border-[#d8c2b6]/20 transition-all">
                              {children.length === 0 ? (
                                <div className="p-4 border-2 border-dashed border-[#d8c2b6] rounded-xl bg-[#fff8f5] text-center space-y-1">
                                  <p className="text-xs text-[#52443a] italic font-bold">
                                    Unit này chưa có bài học hoặc đề thi con nào.
                                  </p>
                                </div>
                              ) : (
                                children.map((child, childIdx) => {
                                  const childProgress = unlockedProgressMap[child.id] || { is_unlocked: false };
                                  const isChildUnlocked = childProgress.is_unlocked;
                                  const childDueDate = childProgress.due_date
                                    ? new Date(childProgress.due_date).toLocaleDateString("vi-VN")
                                    : null;
                                  const isChildExam = child.type === "EXAM" || (child.type !== "LESSON" && !!child.exam_id);

                                  return (
                                    <div
                                      key={child.id}
                                      className={`relative p-3 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 overflow-hidden ${
                                        isChildUnlocked
                                          ? "border-[#d8c2b6]/40 hover:border-[#6d3807] bg-[#faf8f6] hover:bg-[#fff8f5] shadow-2xs"
                                          : "border-gray-300 bg-[#faf8f6]"
                                      }`}
                                    >
                                      {/* Dark Overlay for Child Item when Locked */}
                                      {!isChildUnlocked && (
                                        <div className="absolute -inset-1 bg-black/30 z-10 pointer-events-none rounded-xl" />
                                      )}

                                      <div className="flex items-center space-x-2.5 relative z-0">
                                        <div className="w-7 h-7 rounded-lg bg-[#fff1ea] text-[#6d3807] font-bold text-xs flex items-center justify-center shrink-0">
                                          {childIdx + 1}
                                        </div>
                                        <div>
                                          <div className="flex items-center space-x-2">
                                            <span
                                              className={`px-2 py-0.2 rounded-md text-[10px] font-bold ${
                                                isChildExam ? "bg-amber-100 text-amber-800" : "bg-blue-100 text-blue-800"
                                              }`}
                                            >
                                              {isChildExam ? "Đề Thi" : "Bài Học"}
                                            </span>
                                          </div>
                                          <h4 className="text-xs font-bold text-[#211a16] mt-0.5">{child.title}</h4>
                                          {isChildExam && childDueDate && (
                                            <p className="text-xs text-amber-700 font-medium mt-0.5 flex items-center space-x-1">
                                              <Clock className="w-3 h-3 text-[#6d3807]" />
                                              <span>Hạn nộp: {childDueDate}</span>
                                            </p>
                                          )}
                                        </div>
                                      </div>

                                      <div className="flex items-center space-x-2 self-end sm:self-auto">
                                        {isChildExam && (
                                          <button
                                            onClick={() => openSetDueDateModal(child)}
                                            disabled={!isChildUnlocked}
                                            className={`px-2.5 py-1.5 bg-[#fff1ea] text-[#6d3807] hover:bg-[#ffdcc5] border border-[#d8c2b6] rounded-lg text-xs font-semibold flex items-center space-x-1 transition relative z-0 ${
                                              !isChildUnlocked ? "opacity-60 cursor-not-allowed" : ""
                                            }`}
                                          >
                                            <Calendar className="w-3 h-3" />
                                            <span>{childDueDate ? "Đổi Hạn Nộp" : "+ Hạn Nộp"}</span>
                                          </button>
                                        )}

                                        {isChildUnlocked ? (
                                          <div
                                            className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center relative z-20 shadow-xs shrink-0"
                                            title="Đã mở khóa"
                                          >
                                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                          </div>
                                        ) : (
                                          <div
                                            className="w-8 h-8 rounded-lg bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center relative z-20 shadow-xs shrink-0"
                                            title="Đang khóa"
                                          >
                                            <Lock className="w-4 h-4 text-rose-600" />
                                          </div>
                                        )}

                                        <button
                                          onClick={() => toggleItemUnlock(child)}
                                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1 transition relative z-20 shadow-sm ${
                                            isChildUnlocked
                                              ? "bg-white text-[#52443a] hover:bg-[#fff1ea] border border-[#d8c2b6]/60"
                                              : "bg-[#6d3807] text-white hover:bg-[#572c05]"
                                          }`}
                                        >
                                          {isChildUnlocked ? (
                                            <>
                                              <Lock className="w-3 h-3" />
                                              <span>Khóa</span>
                                            </>
                                          ) : (
                                            <>
                                              <Unlock className="w-3 h-3" />
                                              <span>Mở Khóa</span>
                                            </>
                                          )}
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })
                              )}
                            </div>
                          )}
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 2: ĐIỂM BÀI THI (GRADEBOOK MATRIX & EXAM SUBMISSIONS) */}
        {/* ========================================================================= */}
        {activeTab === "gradebook" && (
          <div className="space-y-6">
            {/* Case A: Specific Exam Gradebook View (when selectedExamIdForGradebook is active) */}
            {selectedExamIdForGradebook ? (
              (() => {
                const targetExamItem = roadmapExams.find(
                  (i) => i.id === selectedExamIdForGradebook || i.exam_id === selectedExamIdForGradebook
                );
                const targetExamTitle = targetExamItem?.title || "Đề thi được chọn";
                const examId = targetExamItem?.exam_id || targetExamItem?.id || selectedExamIdForGradebook;

                return (
                  <div className="space-y-6">
                    <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
                      <div className="flex items-center space-x-3">
                        <button
                          onClick={() => setSelectedExamIdForGradebook(null)}
                          className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-bold flex items-center space-x-1 transition"
                        >
                          <ArrowLeft className="w-4 h-4" />
                          <span>Quay lại danh sách đề thi</span>
                        </button>
                        <div>
                          <h3 className="text-base font-bold text-gray-900">Bảng điểm lớp: {targetExamTitle}</h3>
                          <p className="text-xs text-gray-500">Xem danh sách nộp bài và chấm điểm cho học viên trong lớp</p>
                        </div>
                      </div>

                      <button
                        onClick={() => openPreviewExamModal(examId)}
                        className="px-3.5 py-1.5 bg-[#fff1ea] border border-[#d8c2b6] text-[#6d3807] hover:bg-[#ffdcc5] rounded-lg text-xs font-semibold flex items-center space-x-1"
                      >
                        <Eye className="w-4 h-4" />
                        <span>Xem Nội Dung Đề Thi</span>
                      </button>
                    </div>

                    {/* Class Scoreboard Table for Selected Exam */}
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                      <div className="p-4 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
                        <span className="font-bold text-sm text-gray-800">Danh sách Học Viên & Kết quả bài làm</span>
                        <span className="text-xs text-gray-500 font-medium">Sĩ số: {students.length} học viên</span>
                      </div>

                      {students.length === 0 ? (
                        <div className="p-8 text-center text-gray-500 text-sm">Chưa có học viên nào trong lớp học này.</div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse">
                            <thead>
                              <tr className="bg-gray-50 text-gray-500 text-xs uppercase font-bold tracking-wider border-b border-gray-200">
                                <th className="p-4">STT</th>
                                <th className="p-4">Học Viên</th>
                                <th className="p-4">Trạng Thái</th>
                                <th className="p-4">Điểm AI</th>
                                <th className="p-4">Điểm Chấm</th>
                                <th className="p-4">Ngày Nộp</th>
                                <th className="p-4 text-right">Thao Tác</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 text-sm">
                              {students.map((st, idx) => {
                                const sub = submissions.find(
                                  (s) => s.student_id === st.id && (s.exam_id === examId || s.exam_id === targetExamItem?.exam_id)
                                );
                                const hasSubmitted = !!sub;

                                return (
                                  <tr key={st.id} className="hover:bg-[#fff8f5] transition">
                                    <td className="p-4 text-gray-400 font-mono text-xs">{idx + 1}</td>
                                    <td className="p-4">
                                      <div className="font-bold text-gray-900">{st.name}</div>
                                      <div className="text-xs text-gray-500">{st.email}</div>
                                    </td>
                                    <td className="p-4">
                                      {hasSubmitted ? (
                                        <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 inline-flex items-center space-x-1">
                                          <CheckCircle2 className="w-3 h-3" />
                                          <span>Đã nộp bài</span>
                                        </span>
                                      ) : (
                                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-600">
                                          Chưa nộp
                                        </span>
                                      )}
                                    </td>
                                    <td className="p-4 font-semibold text-gray-700">
                                      {hasSubmitted ? sub.ai_score ?? 7.0 : "-"}
                                    </td>
                                    <td className="p-4 font-bold text-emerald-600">
                                      {hasSubmitted ? sub.final_score ?? sub.score ?? 7.5 : "-"}
                                    </td>
                                    <td className="p-4 text-xs text-gray-500">
                                      {hasSubmitted && sub.created_at
                                        ? new Date(sub.created_at).toLocaleDateString("vi-VN")
                                        : "-"}
                                    </td>
                                    <td className="p-4 text-right">
                                      {hasSubmitted ? (
                                        <button
                                          onClick={() => openSubmissionReviewModal(st.name, targetExamTitle, sub)}
                                          className="px-3 py-1.5 bg-[#6d3807] hover:bg-[#572c05] text-white rounded-lg text-xs font-bold shadow-sm transition inline-flex items-center space-x-1"
                                        >
                                          <Edit3 className="w-3.5 h-3.5" />
                                          <span>Xem & Chấm bài</span>
                                        </button>
                                      ) : (
                                        <span className="text-xs text-gray-400 font-medium">Chưa có bài</span>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()
            ) : (
              /* Case B: Gradebook Matrix Overview List (Default View) */
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-gray-400 uppercase">Tổng số đề thi trong lộ trình</span>
                      <h4 className="text-2xl font-black text-gray-900 mt-1">{roadmapExams.length} Đề Thi</h4>
                    </div>
                    <div className="w-12 h-12 bg-[#fff1ea] text-[#6d3807] rounded-xl flex items-center justify-center">
                      <Award className="w-6 h-6" />
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-gray-400 uppercase">Tổng bài nộp học viên</span>
                      <h4 className="text-2xl font-black text-emerald-600 mt-1">{submissions.length} Lượt Nộp</h4>
                    </div>
                    <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-gray-400 uppercase">Học viên trong lớp</span>
                      <h4 className="text-2xl font-black text-blue-600 mt-1">{students.length} Học Viên</h4>
                    </div>
                    <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center">
                      <Users className="w-6 h-6" />
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-4">
                  <div className="flex items-center justify-between pb-4 border-b border-gray-100">
                    <div>
                      <h3 className="text-base font-bold text-gray-900">Ma Trận Sổ Điểm - Danh sách Đề thi Lộ trình</h3>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Chọn một đề thi trong danh sách dưới đây để xem bảng điểm và chấm bài cho từng học viên.
                      </p>
                    </div>
                  </div>

                  {roadmapExams.length === 0 ? (
                    <div className="p-8 text-center text-gray-500 text-sm">
                      Chưa có bài thi/đề thi nào được thêm vào Lộ trình học tập của lớp.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {roadmapExams.map((exItem) => {
                        const examId = exItem.exam_id || exItem.id;
                        const examSubmissions = submissions.filter(
                          (s) => s.exam_id === examId || s.exam_id === exItem.id
                        );

                        return (
                          <div
                            key={exItem.id}
                            className="p-5 rounded-xl border border-gray-200 bg-white hover:border-[#6d3807] hover:shadow-md transition flex flex-col justify-between space-y-4"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center justify-between">
                                <span className="px-2 py-0.5 bg-[#fff1ea] text-[#6d3807] text-[10px] font-bold rounded">
                                  ĐỀ THI LỘ TRÌNH
                                </span>
                                <span className="text-xs text-gray-500 font-medium">
                                  {examSubmissions.length}/{students.length} Đã Nộp
                                </span>
                              </div>
                              <h4 className="text-base font-bold text-gray-900">{exItem.title}</h4>
                            </div>

                            <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                              <button
                                onClick={() => openPreviewExamModal(examId)}
                                className="text-xs text-gray-500 hover:text-gray-700 flex items-center space-x-1"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Xem Đề</span>
                              </button>

                              <button
                                onClick={() => setSelectedExamIdForGradebook(exItem.id)}
                                className="px-4 py-2 bg-[#6d3807] text-white hover:bg-[#572c05] rounded-xl text-xs font-bold shadow-sm transition flex items-center space-x-1.5"
                              >
                                <span>Xem Bảng Điểm Lớp</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 3: DANH SÁCH HỌC VIÊN (STUDENT LIST) */}
        {/* ========================================================================= */}
        {activeTab === "students" && (
          <div className="space-y-6">
            {/* SUB-SECTION 1: THÍ SINH THI ĐẦU VÀO CHỜ DUYỆT (CANDIDATE APPLICATIONS) */}
            <div className="bg-white rounded-2xl border border-indigo-100 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-indigo-50 flex items-center justify-between bg-indigo-50/40">
                <div className="flex items-center space-x-2">
                  <Sparkles className="w-5 h-5 text-indigo-600" />
                  <div>
                    <h3 className="font-bold text-base text-gray-950">Thí Sinh Thi Đầu Vào Chờ Phê Duyệt</h3>
                    <p className="text-xs text-gray-500">Các thí sinh đã nộp bài thi qua link tuyển sinh công khai /entry-test/{cls?.code}</p>
                  </div>
                </div>
                <span className="px-3 py-1 bg-indigo-100 text-indigo-700 rounded-full text-xs font-bold">
                  {(submissions || []).filter((s: any) => s.candidate_email && (!s.student_id || s.status === 'SUBMITTED')).length} Hồ sơ
                </span>
              </div>

              {((submissions || []).filter((s: any) => s.candidate_email && (!s.student_id || s.status === 'SUBMITTED'))).length === 0 ? (
                <EmptyState
                  icon={Sparkles}
                  title="Chưa có thí sinh nộp bài thi đầu vào"
                  description={`Chia sẻ đường link /entry-test/${cls?.code} cho các học sinh mới hoặc ứng viên tự do để họ làm bài kiểm tra năng lực xếp lớp.`}
                  actionText="Sao chép Link Tuyển Sinh"
                  onAction={() => {
                    navigator.clipboard.writeText(`${window.location.origin}/entry-test/${cls?.code}`);
                    showToast("Đã sao chép link tuyển sinh đầu vào!", "success");
                  }}
                  className="my-6 border-0 bg-transparent shadow-none"
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gray-50/80 text-gray-500 text-xs uppercase font-bold tracking-wider border-b border-gray-100">
                        <th className="p-4">STT</th>
                        <th className="p-4">Họ Và Tên</th>
                        <th className="p-4">Email</th>
                        <th className="p-4">Số Điện Thoại</th>
                        <th className="p-4">Band Điểm</th>
                        <th className="p-4">Thời Gian Nộp</th>
                        <th className="p-4 text-center">Hành Động</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 text-sm">
                      {(submissions || [])
                        .filter((s: any) => s.candidate_email && (!s.student_id || s.status === 'SUBMITTED'))
                        .map((cand: any, idx: number) => (
                          <tr key={cand.id} className="hover:bg-indigo-50/20 transition">
                            <td className="p-4 text-gray-400 font-mono text-xs">{idx + 1}</td>
                            <td className="p-4 font-bold text-gray-900">{cand.candidate_name || "Thí sinh tự do"}</td>
                            <td className="p-4 text-gray-600 font-mono text-xs">{cand.candidate_email}</td>
                            <td className="p-4 text-gray-600 font-mono text-xs">{cand.candidate_phone || "—"}</td>
                            <td className="p-4 font-bold text-indigo-600">Band {cand.overall_band || cand.reading_score || "6.0"}</td>
                            <td className="p-4 text-xs text-gray-500">
                              {new Date(cand.submitted_at || cand.created_at).toLocaleString("vi-VN")}
                            </td>
                            <td className="p-4 text-center">
                              <button
                                type="button"
                                disabled={approvingSubId === cand.id}
                                onClick={() => handleApproveCandidate(cand)}
                                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-gray-300 text-white font-bold rounded-lg text-xs shadow transition flex items-center space-x-1.5 mx-auto"
                              >
                                {approvingSubId === cand.id ? (
                                  <>
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    <span>Đang duyệt...</span>
                                  </>
                                ) : (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Duyệt 1-Click Vào Lớp</span>
                                  </>
                                )}
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* SUB-SECTION 2: DANH SÁCH HỌC VIÊN CHÍNH THỨC */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                <div>
                  <h3 className="font-bold text-base text-gray-900">Danh sách Học Viên Chính Thức</h3>
                  <p className="text-xs text-gray-500">Quản lý học viên đã ghi danh thành công trong lớp học này</p>
                </div>
                <button
                  onClick={() => setShowCreateStudentModal(true)}
                  className="px-4 py-2 bg-[#6d3807] text-white rounded-xl text-xs font-bold shadow-sm hover:bg-[#572c05] transition flex items-center space-x-1.5"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Thêm Học Viên Mới</span>
                </button>
              </div>

              {students.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title="Chưa có học viên chính thức trong lớp"
                  description="Lớp học hiện tại chưa có học viên nào ghi danh. Bạn có thể duyệt thí sinh từ hàng chờ tuyển sinh bên trên hoặc nhấn nút 'Thêm Học Viên Mới'."
                  actionText="Thêm Học Viên Mới"
                  onAction={() => setShowCreateStudentModal(true)}
                  className="my-6 border-0 bg-transparent shadow-none"
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gray-50 text-gray-500 text-xs uppercase font-bold tracking-wider border-b border-gray-200">
                        <th className="p-4">STT</th>
                        <th className="p-4">Họ Và Tên</th>
                        <th className="p-4">Tài Khoản / Email</th>
                        <th className="p-4">Số Điện Thoại</th>
                        <th className="p-4">Ngày Gia Nhập</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 text-sm">
                      {students.map((st, idx) => (
                        <tr key={st.id} className="hover:bg-[#fff8f5] transition">
                          <td className="p-4 text-gray-400 font-mono text-xs">{idx + 1}</td>
                          <td className="p-4 font-bold text-gray-900">{st.name}</td>
                          <td className="p-4 text-gray-600">{st.email}</td>
                          <td className="p-4 text-gray-600">{st.phone || "0912345678"}</td>
                          <td className="p-4 text-xs text-gray-500">{st.created_at}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* MODAL: Select Course / Roadmap for Class */}
        {showSelectCourseModal && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl animate-in zoom-in-95">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div className="flex items-center space-x-2 text-[#6d3807]">
                  <Layers className="w-5 h-5" />
                  <h3 className="font-bold text-lg text-gray-900">Chọn Lộ Trình Học Cho Lớp</h3>
                </div>
                <button
                  onClick={() => setShowSelectCourseModal(false)}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleBindCourseToClass} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase mb-1.5">
                    Danh sách Khóa học / Lộ trình hiện có
                  </label>
                  {availableCourses.length === 0 ? (
                    <p className="text-xs text-red-500">Chưa có khóa học nào được tạo trong trang Quản Lý Đề Thi.</p>
                  ) : (
                    <select
                      value={selectedCourseToBind}
                      onChange={(e) => setSelectedCourseToBind(e.target.value)}
                      className="w-full p-3 bg-gray-50 border border-gray-300 rounded-xl text-sm font-medium focus:ring-2 focus:ring-[#6d3807] outline-none"
                    >
                      {availableCourses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="pt-3 flex justify-end space-x-2 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setShowSelectCourseModal(false)}
                    className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl text-xs font-semibold hover:bg-gray-200"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={isBindingCourse || availableCourses.length === 0}
                    className="px-5 py-2 bg-[#6d3807] text-white rounded-xl text-xs font-bold hover:bg-[#572c05] transition shadow-sm disabled:opacity-50 flex items-center space-x-1"
                  >
                    {isBindingCourse ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    <span>Xác Nhận Lộ Trình</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL: Set Due Date */}
        {showDueDateModal && targetItemForDueDate && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <h3 className="font-bold text-base text-gray-900">Cài đặt Hạn Nộp Bài</h3>
                <button
                  onClick={() => setShowDueDateModal(false)}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveDueDate} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Mục bài thi</label>
                  <div className="p-3 bg-[#fff1ea] border border-[#d8c2b6] text-[#6d3807] font-bold text-sm rounded-xl">
                    {targetItemForDueDate.title}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Hạn kết thúc nộp bài</label>
                  <input
                    type="date"
                    value={dueDateInput}
                    onChange={(e) => setDueDateInput(e.target.value)}
                    className="w-full p-3 bg-gray-50 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-[#6d3807] outline-none"
                  />
                </div>

                <div className="pt-3 flex justify-end space-x-2 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setShowDueDateModal(false)}
                    className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl text-xs font-semibold"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-[#6d3807] text-white rounded-xl text-xs font-bold hover:bg-[#572c05] transition shadow-sm"
                  >
                    Lưu Hạn Nộp
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL: Create Student */}
        {showCreateStudentModal && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <h3 className="font-bold text-lg text-gray-900">Thêm Học Viên Mới VÀO LỚP</h3>
                <button
                  onClick={() => setShowCreateStudentModal(false)}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateStudentForThisClass} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Tên Học Viên *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ví dụ: Nguyễn Văn A"
                    className="w-full p-3 bg-gray-50 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-[#6d3807] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Email / Tài khoản</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nguyenvana@student.edu.vn"
                    className="w-full p-3 bg-gray-50 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-[#6d3807] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Số điện thoại</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0912345678"
                    className="w-full p-3 bg-gray-50 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-[#6d3807] outline-none"
                  />
                </div>

                <div className="pt-3 flex justify-end space-x-2 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setShowCreateStudentModal(false)}
                    className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl text-xs font-semibold"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2 bg-[#6d3807] text-white rounded-xl text-xs font-bold hover:bg-[#572c05] transition shadow-sm"
                  >
                    {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Tạo & Thêm Học Viên"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL: Exam Preview */}
        {previewExam && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div>
                  <span className="px-2 py-0.5 bg-[#fff1ea] text-[#6d3807] text-[10px] font-bold rounded">XEM ĐỀ THI</span>
                  <h3 className="font-bold text-lg text-gray-900 mt-1">{previewExam.title}</h3>
                </div>
                <button
                  onClick={() => setPreviewExam(null)}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3 text-sm text-gray-700">
                <p><strong>Thời gian:</strong> {previewExam.duration_minutes || 60} Phút</p>
                <p><strong>Kỹ năng:</strong> {Array.isArray(previewExam.skills) ? previewExam.skills.join(", ") : "Reading, Writing"}</p>
                {previewExam.reading_passage && (
                  <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl max-h-48 overflow-y-auto text-xs whitespace-pre-line">
                    <strong>Bài đọc:</strong> {previewExam.reading_passage}
                  </div>
                )}
                {previewExam.writing_prompt && (
                  <div className="p-3 bg-[#fff1ea] border border-[#d8c2b6] rounded-xl text-xs">
                    <strong>Đề bài Writing:</strong> {previewExam.writing_prompt}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-gray-100 flex justify-end">
                <button
                  onClick={() => setPreviewExam(null)}
                  className="px-5 py-2 bg-gray-100 text-gray-700 rounded-xl text-xs font-semibold"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL: Submission Review & Grading */}
        {selectedSubmission && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div>
                  <span className="text-xs text-gray-500">Chấm điểm học viên: {reviewStudentName}</span>
                  <h3 className="font-bold text-lg text-gray-900">{reviewExamTitle}</h3>
                </div>
                <button
                  onClick={() => setSelectedSubmission(null)}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveTeacherReview} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Điểm chính thức (Final Score)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="9.0"
                    value={overrideScore}
                    onChange={(e) => setOverrideScore(parseFloat(e.target.value) || 0)}
                    className="w-full p-3 bg-gray-50 border border-gray-300 rounded-xl text-base font-bold text-emerald-600 focus:ring-2 focus:ring-[#6d3807] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Nhận xét của Giáo Viên</label>
                  <textarea
                    rows={4}
                    value={teacherNote}
                    onChange={(e) => setTeacherNote(e.target.value)}
                    placeholder="Nhập nhận xét chi tiết bài làm cho học viên..."
                    className="w-full p-3 bg-gray-50 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-[#6d3807] outline-none"
                  />
                </div>

                <div className="pt-3 flex justify-end space-x-2 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setSelectedSubmission(null)}
                    className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl text-xs font-semibold"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingReview}
                    className="px-5 py-2 bg-[#6d3807] text-white rounded-xl text-xs font-bold hover:bg-[#572c05] transition shadow-sm flex items-center space-x-1"
                  >
                    {isSavingReview ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    <span>Lưu & Phê Duyệt</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </TeacherLayout>
  );
}
