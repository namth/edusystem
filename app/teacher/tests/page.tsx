"use client";

import { useState, useEffect, useRef } from "react";
import TeacherLayout from "@/components/TeacherLayout";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { 
  PlusCircle, 
  Sparkles, 
  Clock, 
  Trash2, 
  Eye, 
  Loader2, 
  GraduationCap, 
  BookOpen,
  Calendar,
  Layers,
  ChevronDown,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  FolderPlus,
  FilePlus,
  Award,
  BookMarked,
  CheckCircle2,
  X,
  GripVertical,
  ArrowRight,
  Pencil,
  Plus,
  ListOrdered,
  Search,
  ArrowLeft,
  Volume2,
  FileText,
  CheckSquare,
  HelpCircle,
  Hash,
  AlertCircle
} from "lucide-react";
import { INITIAL_COURSES, INITIAL_TESTS } from "@/lib/mock-data";

interface CurriculumItem {
  id: string;
  course_id: string;
  parent_id?: string | null;
  title: string;
  type: "UNIT" | "LESSON" | "EXAM";
  exam_id?: string | null;
  order_index: number;
  exam?: {
    id: string;
    title: string;
    duration_minutes?: number;
    skills?: string[];
  } | null;
}

interface ExamOption {
  id: string;
  title: string;
  description?: string;
  duration_minutes?: number;
  skills?: string[];
  question_ids?: string[];
  question_count?: number;
  course_ids?: string[];
  reading_passage?: string;
  listening_audio_url?: string;
  writing_prompt?: string;
  speaking_prompt?: string;
  created_at?: string;
}

interface CourseItem {
  id: string;
  title: string;
  description?: string;
  level?: string;
  created_by?: string;
}

export default function TeacherTestManagerPage() {
  const router = useRouter();

  // Navigation & Tab State: "curriculum" (Lộ trình) | "lessons" (Danh sách bài học)
  const [activeTab, setActiveTab] = useState<"curriculum" | "lessons">("curriculum");

  // Selected Course
  const [selectedCourseId, setSelectedCourseId] = useState<string>("crs_01");
  const [courses, setCourses] = useState<CourseItem[]>(INITIAL_COURSES);
  const [items, setItems] = useState<CurriculumItem[]>([]);
  const [availableExams, setAvailableExams] = useState<ExamOption[]>([]);
  const [loading, setLoading] = useState(true);

  // Lesson Table Filter State (Tab 2)
  const [tableSearchQuery, setTableSearchQuery] = useState("");
  const [tableTypeFilter, setTableTypeFilter] = useState<"ALL" | "LESSON" | "EXAM">("ALL");
  const [tableSkillFilter, setTableSkillFilter] = useState<string>("ALL");

  // Unassigned Box Filter State (Left Sidebar)
  const [unassignedSearchQuery, setUnassignedSearchQuery] = useState("");
  const [unassignedSkillFilter, setUnassignedSkillFilter] = useState<string>("ALL");

  // Lesson / Exam Detail Inspector State
  const [inspectingExam, setInspectingExam] = useState<any | null>(null);
  const [isLoadingInspect, setIsLoadingInspect] = useState(false);

  // Unified Toast Notification State
  const [toast, setToast] = useState<{ message: string; type?: "success" | "lock" | "error" | "info" } | null>(null);
  const [toastVisible, setToastVisible] = useState(false);
  const toastTimerRef = useRef<NodeJS.Timeout | null>(null);

  const showToast = (message: string, type: "success" | "lock" | "error" | "info" = "success") => {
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

  // Course Modals State
  const [showAddCourseModal, setShowAddCourseModal] = useState(false);
  const [showEditCourseModal, setShowEditCourseModal] = useState(false);
  const [editingCourse, setEditingCourse] = useState<CourseItem | null>(null);
  const [courseTitle, setCourseTitle] = useState("");
  const [courseDesc, setCourseDesc] = useState("");
  const [isCourseSubmitting, setIsCourseSubmitting] = useState(false);

  // Flexible Cross-Level Drag State
  const [activePointerDragId, setActivePointerDragId] = useState<string | null>(null);
  const [pointerTargetState, setPointerTargetState] = useState<{
    parentId: string | null;
    hoverIndex: number;
  } | null>(null);
  const [pointerPos, setPointerPos] = useState<{ x: number; y: number } | null>(null);

  // DOM Refs for Tracking Cards
  const itemDomRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const pointerDragInfoRef = useRef<{
    activeId: string;
    initialParentId: string | null;
    initialIndex: number;
    targetParentId: string | null;
    targetIndex: number;
    title: string;
    typeStr: string;
    isUnitCategory: boolean;
  } | null>(null);

  // Expanded Units State
  const [expandedUnits, setExpandedUnits] = useState<Record<string, boolean>>({
    curr_unit_01: true,
    curr_unit_02: true,
  });

  // Modal State (Add or Edit)
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<CurriculumItem | null>(null);
  const [modalType, setModalType] = useState<"LESSON" | "EXAM" | "UNIT">("LESSON");
  const [targetParentId, setTargetParentId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [selectedExamId, setSelectedExamId] = useState<string>("");

  // Fetch Curriculum Tree for selected course
  // Fetch Courses owned by logged-in teacher
  const fetchCourses = async () => {
    try {
      const res = await fetch("/api/teacher/courses");
      const json = await res.json();
      if (json.success && Array.isArray(json.courses)) {
        if (json.courses.length > 0) {
          setCourses(json.courses);
          setSelectedCourseId((prev) => {
            const match = json.courses.some((c: any) => c.id === prev);
            return match ? prev : json.courses[0].id;
          });
        } else {
          setCourses(INITIAL_COURSES);
          setSelectedCourseId((prev) => {
            const match = INITIAL_COURSES.some((c: any) => c.id === prev);
            return match ? prev : INITIAL_COURSES[0].id;
          });
        }
      }
    } catch (err) {
      console.error("Fetch courses error:", err);
    }
  };

  // Flatten JSON tree from DB into flat list for local state drag-and-drop
  const flattenTreeToItems = (tree: any[], parentId: string | null = null, courseIdStr: string = selectedCourseId): CurriculumItem[] => {
    let list: CurriculumItem[] = [];
    (tree || []).forEach((node, idx) => {
      const normalizedType = ((node.type || "EXAM") as string).toUpperCase() as "UNIT" | "LESSON" | "EXAM";
      const flatItem: CurriculumItem = {
        id: node.id,
        course_id: courseIdStr,
        parent_id: parentId || node.parent_id || null,
        title: node.title,
        type: normalizedType,
        exam_id: node.exam_id || null,
        order_index: idx + 1,
      };
      list.push(flatItem);
      const childNodes = Array.isArray(node.children) && node.children.length > 0
        ? node.children
        : Array.isArray(node.items) && node.items.length > 0
        ? node.items
        : null;
      if (childNodes) {
        list = list.concat(flattenTreeToItems(childNodes, node.id, courseIdStr));
      }
    });
    return list;
  };

  // Convert flat list back into JSON tree for DB storage
  const buildTreeFromFlatItems = (flatItems: CurriculumItem[]): any[] => {
    const rootNodes = flatItems.filter((item) => !item.parent_id).sort((a, b) => (a.order_index || 0) - (b.order_index || 0));
    return rootNodes.map((rootNode) => {
      if (rootNode.type === "UNIT") {
        const children = flatItems
          .filter((child) => child.parent_id === rootNode.id)
          .sort((a, b) => (a.order_index || 0) - (b.order_index || 0))
          .map((child) => ({
            id: child.id,
            title: child.title,
            type: child.type,
            exam_id: child.exam_id || null,
          }));
        return {
          id: rootNode.id,
          title: rootNode.title,
          type: rootNode.type,
          children,
        };
      }
      return {
        id: rootNode.id,
        title: rootNode.title,
        type: rootNode.type,
        exam_id: rootNode.exam_id || null,
      };
    });
  };

  // Fetch Curriculum Tree for selected course
  const fetchCurriculum = async (courseId: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/teacher/curriculum?courseId=${courseId}`);
      const json = await res.json();
      let rawItems = json.items;
      if (typeof rawItems === "string") {
        try { rawItems = JSON.parse(rawItems); } catch { rawItems = []; }
      }
      if (json.success && Array.isArray(rawItems)) {
        const flatList = flattenTreeToItems(rawItems, null, courseId);
        setItems(flatList);
      }
    } catch (err) {
      console.error("Fetch curriculum error:", err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch all created exams owned by logged-in teacher to bind
  const fetchExams = async () => {
    try {
      const res = await fetch("/api/teacher/exams");
      const json = await res.json();
      if (json.success && Array.isArray(json.exams)) {
        setAvailableExams(json.exams);
      } else {
        const mappedMock = INITIAL_TESTS.map((t) => ({
          ...t,
          duration_minutes: t.durationMinutes,
          course_ids: ["crs_01"],
        }));
        setAvailableExams(mappedMock);
      }
    } catch (err) {
      console.error("Fetch exams error:", err);
      const mappedMock = INITIAL_TESTS.map((t) => ({
        ...t,
        duration_minutes: t.durationMinutes,
        course_ids: ["crs_01"],
      }));
      setAvailableExams(mappedMock);
    }
  };

  // Inspect specific exam details
  const handleInspectExam = async (examId: string, fallbackTitle?: string, fallbackType?: string) => {
    setIsLoadingInspect(true);
    setInspectingExam(null);
    try {
      const res = await fetch(`/api/teacher/exams?id=${examId}`);
      const json = await res.json();
      if (json.success && json.exam) {
        setInspectingExam({
          ...json.exam,
          courseTitle: selectedCourseObj.title,
          type: fallbackType || "EXAM",
        });
      } else {
        // Fallback info if exam is not yet in exams table
        setInspectingExam({
          id: examId,
          title: fallbackTitle || "Chi tiết bài học",
          description: "Bài học nằm trong chương trình đào tạo.",
          duration_minutes: 45,
          skills: ["Reading", "Writing"],
          questions: [],
          courseTitle: selectedCourseObj.title,
          type: fallbackType || "LESSON",
        });
      }
    } catch (err) {
      console.error("Fetch exam detail error:", err);
      showToast("Lỗi khi tải thông tin bài học.", "error");
    } finally {
      setIsLoadingInspect(false);
    }
  };

  // Delete an exam completely from DB
  const handleDeleteExam = async (examId: string, examTitle: string) => {
    if (!confirm(`Bạn có chắc chắn muốn xóa bài học/đề thi "${examTitle}"? Hành động này sẽ xóa cả dữ liệu câu hỏi.`)) return;
    try {
      const res = await fetch(`/api/teacher/exams?id=${examId}`, { method: "DELETE" });
      const json = await res.json();
      if (json.success) {
        showToast(`Đã xóa bài "${examTitle}" thành công!`, "success");
        if (inspectingExam?.id === examId) {
          setInspectingExam(null);
        }
        await fetchExams();
        await fetchCurriculum(selectedCourseId);
      } else {
        showToast("Lỗi xóa bài: " + (json.error || "Không thể xóa"), "error");
      }
    } catch (err) {
      console.error("Delete exam error:", err);
      showToast("Lỗi khi xóa bài thi!", "error");
    }
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseTitle.trim()) return;
    setIsCourseSubmitting(true);
    try {
      const res = await fetch("/api/teacher/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: courseTitle.trim(), description: courseDesc.trim() }),
      });
      const json = await res.json();
      if (json.success) {
        setShowAddCourseModal(false);
        setCourseTitle("");
        setCourseDesc("");
        showToast(`Đã tạo khóa học "${courseTitle.trim()}" thành công!`, "success");
        await fetchCourses();
        if (json.course?.id) setSelectedCourseId(json.course.id);
      } else {
        showToast("Lỗi tạo khóa học: " + (json.error || "Không thể tạo khóa học"), "error");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsCourseSubmitting(false);
    }
  };

  const handleUpdateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCourse || !courseTitle.trim()) return;
    setIsCourseSubmitting(true);
    try {
      const res = await fetch("/api/teacher/courses", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editingCourse.id, title: courseTitle.trim(), description: courseDesc.trim() }),
      });
      const json = await res.json();
      if (json.success) {
        setShowEditCourseModal(false);
        setEditingCourse(null);
        showToast("Đã cập nhật thông tin khóa học!", "success");
        await fetchCourses();
      } else {
        showToast("Lỗi cập nhật: " + (json.error || "Không thể cập nhật khóa học"), "error");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsCourseSubmitting(false);
    }
  };

  const handleDeleteCourse = async (courseId: string, courseName: string) => {
    if (!confirm(`Bạn có chắc chắn muốn xóa Khóa học "${courseName}"? Tất cả bài học trong khóa học này sẽ bị xóa.`)) return;
    try {
      const res = await fetch(`/api/teacher/courses?id=${courseId}`, { method: "DELETE" });
      const json = await res.json();
      if (json.success) {
        showToast(`Đã xóa khóa học "${courseName}"!`, "success");
        await fetchCourses();
        if (selectedCourseId === courseId) {
          setSelectedCourseId("crs_01");
        }
      } else {
        showToast("Lỗi xóa khóa học: " + (json.error || "Bạn không có quyền xóa khóa học này."), "error");
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchCourses();
    fetchExams();
  }, []);

  useEffect(() => {
    fetchCurriculum(selectedCourseId);
    setInspectingExam(null);
  }, [selectedCourseId]);

  const toggleUnitExpand = (unitId: string) => {
    setExpandedUnits((prev) => ({ ...prev, [unitId]: !prev[unitId] }));
  };

  // Filter exams that are available for the selected course (or standalone exams not yet assigned to any course),
  // and are not yet assigned to any curriculum item node in the active course curriculum.
  const unassignedExams = availableExams
    .filter((ex) => {
      const hasThisCourse = Array.isArray(ex.course_ids) && ex.course_ids.includes(selectedCourseId);
      const isStandalone = !Array.isArray(ex.course_ids) || ex.course_ids.length === 0;
      return hasThisCourse || isStandalone;
    })
    .filter((ex) => !items.some((item) => item.exam_id === ex.id))
    .filter((ex) => {
      const matchSearch = unassignedSearchQuery
        ? ex.title.toLowerCase().includes(unassignedSearchQuery.toLowerCase())
        : true;
      const matchSkill =
        unassignedSkillFilter === "ALL"
          ? true
          : Array.isArray(ex.skills)
          ? ex.skills.includes(unassignedSkillFilter)
          : true;
      return matchSearch && matchSkill;
    });

  // Flat list of lessons/exams in the current course for Tab 2 (Danh Sách Bài Học)
  const courseLessonsAndExams = items
    .filter((item) => item.type !== "UNIT")
    .map((item) => {
      const parentUnit = item.parent_id ? items.find((u) => u.id === item.parent_id) : null;
      const examData = availableExams.find((e) => e.id === item.exam_id);
      return {
        ...item,
        unitTitle: parentUnit ? parentUnit.title : "Cấp Gốc (Standalone)",
        skills: examData?.skills || (item.type === "EXAM" ? ["Reading", "Writing"] : ["General"]),
        duration_minutes: examData?.duration_minutes || (item.type === "EXAM" ? 60 : 45),
        question_count: examData?.question_count || examData?.question_ids?.length || 0,
      };
    });

  // Filtered list for Tab 2 Table
  const filteredCourseLessons = courseLessonsAndExams.filter((item) => {
    const matchSearch = tableSearchQuery
      ? item.title.toLowerCase().includes(tableSearchQuery.toLowerCase()) ||
        item.unitTitle.toLowerCase().includes(tableSearchQuery.toLowerCase())
      : true;
    const matchType = tableTypeFilter === "ALL" ? true : item.type === tableTypeFilter;
    const matchSkill =
      tableSkillFilter === "ALL"
        ? true
        : Array.isArray(item.skills)
        ? item.skills.includes(tableSkillFilter)
        : true;
    return matchSearch && matchType && matchSkill;
  });

  // Quick add unassigned exam to current syllabus
  const handleAddUnassignedExam = async (exam: ExamOption) => {
    try {
      const res = await fetch("/api/teacher/curriculum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          course_id: selectedCourseId,
          title: exam.title,
          type: "EXAM",
          parent_id: null,
          exam_id: exam.id,
          order_index: items.length + 1,
        }),
      });

      const json = await res.json().catch(() => ({ success: false, error: "Phản hồi từ máy chủ không hợp lệ" }));
      if (json.success) {
        let rawItems = json.items;
        if (typeof rawItems === "string") {
          try { rawItems = JSON.parse(rawItems); } catch { rawItems = []; }
        }
        if (Array.isArray(rawItems)) {
          setItems(flattenTreeToItems(rawItems, null, selectedCourseId));
        }
        showToast(`Đã thêm "${exam.title}" vào lộ trình!`, "success");
        fetchCurriculum(selectedCourseId);
      } else {
        showToast("Lỗi thêm bài tập vào lộ trình: " + (json.error || "Không thể xử lý yêu cầu"), "error");
      }
    } catch (err) {
      console.error("Add unassigned exam error:", err);
    }
  };

  // Open Unified Modal for Adding
  const openAddModal = (type: "LESSON" | "EXAM" | "UNIT" = "LESSON", parentId: string | null = null) => {
    setEditingItem(null);
    setModalType(type);
    setTargetParentId(parentId);
    setNewTitle("");
    const initialExam = availableExams[0]?.id || "";
    setSelectedExamId(initialExam);
    setShowModal(true);
  };

  // Open Unified Modal for Editing
  const openEditModal = (item: CurriculumItem) => {
    setEditingItem(item);
    setModalType(item.type === "UNIT" ? "UNIT" : item.type);
    setTargetParentId(item.parent_id || null);
    setNewTitle(item.title);
    setSelectedExamId(item.exam_id || (availableExams[0]?.id || ""));
    setShowModal(true);
  };

  // Submit Modal (Create or Edit)
  const handleSubmitModal = async () => {
    const selectedExamObj = availableExams.find((e) => e.id === selectedExamId);
    
    let finalTitle = newTitle.trim();
    if (!finalTitle) {
      if (modalType === "UNIT") {
        finalTitle = "Unit Mới";
      } else if (selectedExamObj) {
        finalTitle = selectedExamObj.title;
      } else {
        finalTitle = "Bài Học Mới";
      }
    }

    try {
      if (editingItem) {
        // Edit Mode
        const res = await fetch("/api/teacher/curriculum", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            courseId: selectedCourseId,
            items: [
              {
                id: editingItem.id,
                title: finalTitle,
                type: modalType,
                exam_id: modalType !== "UNIT" ? selectedExamId || null : null,
              },
            ],
          }),
        });

        const json = await res.json().catch(() => ({ success: false, error: "Phản hồi từ máy chủ không hợp lệ" }));
        if (json.success) {
          setShowModal(false);
          let rawItems = json.items;
          if (typeof rawItems === "string") {
            try { rawItems = JSON.parse(rawItems); } catch { rawItems = []; }
          }
          if (Array.isArray(rawItems)) {
            setItems(flattenTreeToItems(rawItems, null, selectedCourseId));
          }
          fetchCurriculum(selectedCourseId);
        } else {
          alert("Lỗi cập nhật: " + (json.error || "Không thể cập nhật mục"));
        }
      } else {
        // Create Mode
        const res = await fetch("/api/teacher/curriculum", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            course_id: selectedCourseId,
            title: finalTitle,
            type: modalType,
            parent_id: targetParentId,
            exam_id: modalType !== "UNIT" ? selectedExamId || null : null,
            order_index: items.length + 1,
          }),
        });

        const json = await res.json().catch(() => ({ success: false, error: "Phản hồi từ máy chủ không hợp lệ" }));
        if (json.success) {
          setShowModal(false);
          let rawItems = json.items;
          if (typeof rawItems === "string") {
            try { rawItems = JSON.parse(rawItems); } catch { rawItems = []; }
          }
          if (Array.isArray(rawItems)) {
            setItems(flattenTreeToItems(rawItems, null, selectedCourseId));
          }
          fetchCurriculum(selectedCourseId);
        } else {
          alert("Lỗi tạo mục mới: " + (json.error || "Không thể tạo mục mới"));
        }
      }
    } catch (err: any) {
      console.error("Submit modal error:", err);
    }
  };

  // Delete Node
  const handleDeleteNode = async (id: string) => {
    if (!confirm("Bạn có chắc chắn muốn xóa mục này khỏi lộ trình học không?")) return;
    try {
      const res = await fetch(`/api/teacher/curriculum?id=${id}&courseId=${selectedCourseId}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({ success: false, error: "Phản hồi từ máy chủ không hợp lệ" }));
      if (json.success) {
        fetchCurriculum(selectedCourseId);
      } else {
        alert(json.error || "Không thể xóa mục này");
      }
    } catch (err) {
      console.error("Delete node error:", err);
    }
  };

  // Reorder via Arrow Buttons
  const handleMoveArrow = (index: number, direction: "UP" | "DOWN", parentId: string | null) => {
    const siblingList = items
      .filter((i) => (i.parent_id || null) === parentId)
      .sort((a, b) => a.order_index - b.order_index);

    const targetIndex = direction === "UP" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= siblingList.length) return;

    const reordered = [...siblingList];
    const temp = reordered[index];
    reordered[index] = reordered[targetIndex];
    reordered[targetIndex] = temp;

    applyNewSiblingOrder(reordered, parentId);
  };

  // Apply new sibling order to React state & DB
  const applyNewSiblingOrder = (reorderedSiblings: CurriculumItem[], parentId: string | null) => {
    const updatedSiblings = reorderedSiblings.map((item, idx) => ({
      ...item,
      order_index: idx + 1,
      parent_id: parentId,
    }));

    setItems((prevItems) => {
      const nonSiblings = prevItems.filter((i) => (i.parent_id || null) !== parentId);
      const newFullList = [...nonSiblings, ...updatedSiblings].sort((a, b) => (a.order_index || 0) - (b.order_index || 0));
      syncToBackend(newFullList);
      return newFullList;
    });
  };

  const syncToBackend = async (fullItemsList: CurriculumItem[]) => {
    const treePayload = buildTreeFromFlatItems(fullItemsList);

    try {
      const res = await fetch("/api/teacher/curriculum", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: selectedCourseId,
          curriculum: treePayload,
        }),
      });
      const json = await res.json().catch(() => ({ success: false }));
      if (!json.success) {
        console.warn("Backend order sync failed:", json.error);
      }
    } catch (err) {
      console.error("Sync order error:", err);
    }
  };

  // Group items into Top-Level Root Items and Children
  const rootItems = items.filter((item) => !item.parent_id).sort((a, b) => a.order_index - b.order_index);
  const getChildItems = (parentId: string) =>
    items.filter((item) => item.parent_id === parentId).sort((a, b) => a.order_index - b.order_index);

  // =========================================================================
  // BOUNDARY-AWARE POINTER DRAG ENGINE
  // =========================================================================
  const handleStartPointerDrag = (
    e: React.PointerEvent,
    item: CurriculumItem,
    index: number
  ) => {
    const targetEl = e.target as HTMLElement;
    if (targetEl.closest("button, a, input, select, [role='button']")) {
      return;
    }

    e.preventDefault();
    e.stopPropagation();

    const parentId = item.parent_id || null;
    const isUnitCategory = item.type === "UNIT";

    const dragHandleContainer = e.currentTarget as HTMLElement;
    if (dragHandleContainer && typeof dragHandleContainer.setPointerCapture === "function") {
      try {
        dragHandleContainer.setPointerCapture(e.pointerId);
      } catch (err) {}
    }

    pointerDragInfoRef.current = {
      activeId: item.id,
      initialParentId: parentId,
      initialIndex: index,
      targetParentId: parentId,
      targetIndex: index,
      title: item.title,
      typeStr: item.type === "UNIT" ? "UNIT" : item.type === "EXAM" ? "ĐỀ THI" : "BÀI HỌC",
      isUnitCategory,
    };

    setActivePointerDragId(item.id);
    setPointerTargetState({ parentId, hoverIndex: index });
    setPointerPos({ x: e.clientX, y: e.clientY });

    document.body.style.cursor = "grabbing";
    document.body.style.userSelect = "none";

    const handlePointerMove = (moveEvt: PointerEvent) => {
      moveEvt.preventDefault();
      const clientX = moveEvt.clientX;
      const clientY = moveEvt.clientY;
      setPointerPos({ x: clientX, y: clientY });

      if (!pointerDragInfoRef.current) return;

      const hoveredEl = document.elementFromPoint(clientX, clientY);
      if (!hoveredEl) return;

      if (isUnitCategory) {
        const rootSiblings = items.filter((i) => !i.parent_id).sort((a, b) => a.order_index - b.order_index);
        let computedIdx = rootSiblings.length;
        for (let i = 0; i < rootSiblings.length; i++) {
          const sib = rootSiblings[i];
          const dom = itemDomRefs.current[sib.id] || (document.getElementById(`item_${sib.id}`) as HTMLDivElement | null);
          if (dom) {
            const rect = dom.getBoundingClientRect();
            if (clientY < rect.top + rect.height / 2) {
              computedIdx = i;
              break;
            }
          }
        }
        pointerDragInfoRef.current.targetParentId = null;
        pointerDragInfoRef.current.targetIndex = computedIdx;
        setPointerTargetState({ parentId: null, hoverIndex: computedIdx });
        return;
      }

      const cardContainer = hoveredEl.closest("[data-order-idx]");
      if (cardContainer) {
        const rawParent = cardContainer.getAttribute("data-parent-id");
        const cardParentId = rawParent === "root" ? null : rawParent;
        const targetIdx = parseInt(cardContainer.getAttribute("data-order-idx") || "0", 10);

        const rect = cardContainer.getBoundingClientRect();
        const isBelowMid = clientY > rect.top + rect.height / 2;
        const finalTargetIdx = isBelowMid ? targetIdx + 1 : targetIdx;

        if (cardParentId !== undefined) {
          pointerDragInfoRef.current.targetParentId = cardParentId;
          pointerDragInfoRef.current.targetIndex = Math.max(0, finalTargetIdx);
          setPointerTargetState({ parentId: cardParentId, hoverIndex: Math.max(0, finalTargetIdx) });
        }
      }
    };

    const handlePointerUp = (upEvt: PointerEvent) => {
      upEvt.preventDefault();
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);

      if (dragHandleContainer && typeof dragHandleContainer.releasePointerCapture === "function") {
        try {
          dragHandleContainer.releasePointerCapture(upEvt.pointerId);
        } catch (err) {}
      }

      document.body.style.cursor = "";
      document.body.style.userSelect = "";

      if (pointerDragInfoRef.current) {
        const { activeId, targetParentId, targetIndex } = pointerDragInfoRef.current;

        setItems((latestItems) => {
          const draggedObj = latestItems.find((i) => i.id === activeId);
          if (!draggedObj) return latestItems;

          const sourceParentId = draggedObj.parent_id || null;
          const itemsWithoutDragged = latestItems.filter((i) => i.id !== activeId);

          // 1. Re-index source siblings if moving to a different parent
          let baseItems = itemsWithoutDragged;
          if (sourceParentId !== targetParentId) {
            const sourceSiblings = baseItems
              .filter((i) => (i.parent_id || null) === sourceParentId)
              .sort((a, b) => (a.order_index || 0) - (b.order_index || 0))
              .map((it, idx) => ({
                ...it,
                order_index: idx + 1,
              }));
            const otherItems = baseItems.filter((i) => (i.parent_id || null) !== sourceParentId);
            baseItems = [...otherItems, ...sourceSiblings];
          }

          // 2. Prepare target siblings with the dragged object inserted
          const targetSiblings = baseItems
            .filter((i) => (i.parent_id || null) === targetParentId)
            .sort((a, b) => (a.order_index || 0) - (b.order_index || 0));

          const updatedDraggedObj: CurriculumItem = {
            ...draggedObj,
            parent_id: targetParentId,
          };

          const clampTargetIdx = Math.max(0, Math.min(targetIndex, targetSiblings.length));
          targetSiblings.splice(clampTargetIdx, 0, updatedDraggedObj);

          const reorderedTargetSiblings = targetSiblings.map((it, idx) => ({
            ...it,
            order_index: idx + 1,
          }));

          // 3. Assemble complete list of all items across the whole course
          const nonTargetSiblings = baseItems.filter((i) => (i.parent_id || null) !== targetParentId);
          const fullNewItems = [...nonTargetSiblings, ...reorderedTargetSiblings].sort(
            (a, b) => (a.order_index || 0) - (b.order_index || 0)
          );

          // 4. Save COMPLETE curriculum tree to database
          syncToBackend(fullNewItems);
          return fullNewItems;
        });
      }

      setActivePointerDragId(null);
      setPointerTargetState(null);
      setPointerPos(null);
      pointerDragInfoRef.current = null;
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
  };

  const selectedCourseObj = courses.find((c) => c.id === selectedCourseId) || courses[0] || { id: "crs_01", title: "IELTS Academic Master 7.5" };

  return (
    <TeacherLayout>
      <div className="max-w-[1280px] mx-auto space-y-6 font-sans text-[#211a16] select-none">
        
        {/* Floating Pointer Drag Preview Box */}
        {activePointerDragId && pointerPos && pointerDragInfoRef.current && (
          <div
            style={{
              top: `${pointerPos.y + 12}px`,
              left: `${pointerPos.x + 12}px`,
            }}
            className="fixed pointer-events-none z-50 px-4 py-3 rounded-2xl border-2 border-[#6d3807] bg-[#fff1ea] text-[#6d3807] text-xs font-bold shadow-2xl opacity-95 flex items-center space-x-2 shrink-0 max-w-sm"
          >
            <GripVertical className="w-4 h-4 text-[#6d3807]" />
            <span className="px-2 py-0.5 rounded-full bg-[#6d3807] text-white text-[10px]">
              {pointerDragInfoRef.current.typeStr}
            </span>
            <span className="truncate">{pointerDragInfoRef.current.title}</span>
          </div>
        )}

        {/* Unified Smooth Sliding Toast Notification Banner */}
        <div
          className={`overflow-hidden transition-all duration-300 ease-in-out ${
            toastVisible && toast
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
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#6d3807]" />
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

        {/* Page Top Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#d8c2b6]/40 pb-5">
          <div>
            <h1 className="font-headline text-2xl md:text-3xl font-bold text-[#211a16] tracking-tight flex items-center gap-2.5">
              <Layers className="w-7 h-7 text-[#6d3807]" />
              <span>Quản Lý Khóa Học &amp; Lộ Trình</span>
            </h1>
            <p className="text-xs text-[#52443a] mt-1">
              Quản lý danh mục khóa học, biên soạn lộ trình kéo thả mượt mà và kiểm tra chi tiết cấu hình bài học.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href={`/teacher/tests/create?mode=upload&source=course&courseId=${encodeURIComponent(selectedCourseId)}`}
              className="px-4 py-2 bg-[#fff1ea] text-[#6d3807] hover:bg-[#ffdcc5] border border-[#d8c2b6] rounded-xl text-xs font-bold flex items-center space-x-1.5 transition-all shadow-xs"
            >
              <Sparkles className="w-4 h-4 text-[#6d3807]" />
              <span>Upload đề thi / bài tập</span>
            </Link>

            <Link
              href="/teacher/tests/create"
              className="px-4 py-2 bg-[#6d3807] hover:bg-[#572c05] text-white text-xs font-bold rounded-xl shadow-xs transition-all flex items-center space-x-1.5"
            >
              <PlusCircle className="w-4 h-4 text-[#ffdcc5]" />
              <span>Soạn Bộ Đề / Bài Mới</span>
            </Link>
          </div>
        </div>

        {/* Content Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Left Sidebar - Course Selection & Unassigned Exams */}
          <div className="lg:col-span-4 xl:col-span-3 space-y-5">
            {/* Box 1: Course Categories */}
            <div className="bg-white p-4.5 rounded-2xl border border-[#d8c2b6] shadow-sm space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#6d3807] flex items-center space-x-2">
                  <GraduationCap className="w-4 h-4 text-[#6d3807]" />
                  <span>Danh Mục Khóa Học</span>
                </h2>
                <button
                  onClick={() => {
                    setCourseTitle("");
                    setCourseDesc("");
                    setShowAddCourseModal(true);
                  }}
                  className="px-2.5 py-1 bg-[#6d3807] hover:bg-[#572c05] text-white text-[11px] font-bold rounded-lg transition-all flex items-center space-x-1 shadow-2xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Thêm</span>
                </button>
              </div>
              
              <div className="flex flex-col space-y-1.5 max-h-[260px] overflow-y-auto pr-0.5">
                {courses.map((course) => {
                  const isSelected = selectedCourseId === course.id;
                  return (
                    <div
                      key={course.id}
                      className={`group w-full px-3 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-between border ${
                        isSelected
                          ? "bg-[#6d3807] text-white shadow-sm border-[#6d3807]"
                          : "text-[#52443a] hover:bg-[#fff8f5] hover:text-[#6d3807] border-transparent hover:border-[#d8c2b6]/40"
                      }`}
                    >
                      <button
                        onClick={() => {
                          setSelectedCourseId(course.id);
                          setInspectingExam(null);
                        }}
                        className="flex items-center space-x-2 max-w-[70%] text-left flex-1 truncate cursor-pointer"
                      >
                        <BookOpen className="w-4 h-4 shrink-0" />
                        <span className="truncate">{course.title}</span>
                      </button>

                      <div className="flex items-center space-x-1 shrink-0">
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-[#ffdcc5] shrink-0 mr-1" />}
                        <button
                          title="Sửa khóa học"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingCourse(course);
                            setCourseTitle(course.title);
                            setCourseDesc(course.description || "");
                            setShowEditCourseModal(true);
                          }}
                          className={`p-1 rounded-lg transition-all cursor-pointer ${
                            isSelected ? "hover:bg-white/20 text-white" : "hover:bg-[#d8c2b6]/30 text-[#857469]"
                          }`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          title="Xóa khóa học"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteCourse(course.id, course.title);
                          }}
                          className={`p-1 rounded-lg transition-all cursor-pointer ${
                            isSelected ? "hover:bg-rose-950/40 text-rose-200" : "hover:bg-rose-100 text-rose-600"
                          }`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Box 2: Unassigned Exams / Exercises (FILTERED BY SELECTED COURSE & SKILL CATEGORY) */}
            <div className="bg-white p-4.5 rounded-2xl border border-[#d8c2b6] shadow-sm space-y-3.5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#6d3807] flex items-center space-x-1.5">
                    <BookMarked className="w-4 h-4 text-[#6d3807]" />
                    <span>Bài Chưa Có Lộ Trình</span>
                  </h2>
                  <p className="text-[10px] text-[#52443a] mt-0.5">
                    Lọc theo: <b>{selectedCourseObj.title}</b>
                  </p>
                </div>
                <span className="px-2 py-0.5 bg-[#fff1ea] text-[#6d3807] text-[10px] font-bold rounded-full border border-[#d8c2b6]">
                  {unassignedExams.length}
                </span>
              </div>

              {/* Search & Skill Filter for Unassigned Box */}
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={unassignedSearchQuery}
                    onChange={(e) => setUnassignedSearchQuery(e.target.value)}
                    placeholder="Tìm kiếm bài tập..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#faf8f6] border border-[#d8c2b6] rounded-xl outline-none focus:ring-2 focus:ring-[#6d3807]"
                  />
                </div>

                <div className="flex flex-wrap gap-1">
                  {["ALL", "Reading", "Listening", "Writing", "Speaking"].map((sk) => (
                    <button
                      key={sk}
                      onClick={() => setUnassignedSkillFilter(sk)}
                      className={`px-2 py-0.5 text-[10px] font-bold rounded-lg transition-all ${
                        unassignedSkillFilter === sk
                          ? "bg-[#6d3807] text-white"
                          : "bg-[#fff1ea] text-[#6d3807] hover:bg-[#ffdcc5] border border-[#d8c2b6]/60"
                      }`}
                    >
                      {sk === "ALL" ? "Tất Cả" : sk}
                    </button>
                  ))}
                </div>
              </div>

              {unassignedExams.length === 0 ? (
                <p className="text-xs text-[#52443a] italic py-3 text-center bg-[#fff8f5] rounded-xl border border-dashed border-[#d8c2b6]">
                  Không có bài tập nào chưa gắn vào lộ trình này.
                </p>
              ) : (
                <div className="flex flex-col space-y-2 max-h-[300px] overflow-y-auto pr-1">
                  {unassignedExams.map((ex) => (
                    <div
                      key={ex.id}
                      className="p-2.5 rounded-xl border border-[#d8c2b6]/50 bg-[#faf8f6] hover:bg-[#fff8f5] transition-all flex items-center justify-between gap-2 group shadow-2xs"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="text-[11px] font-bold text-[#211a16] block truncate">
                          {ex.title}
                        </span>
                        <span className="text-[10px] text-[#52443a] flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3 text-[#6d3807]" />
                          <span>{ex.duration_minutes || 60}m</span>
                          {ex.skills && ex.skills.length > 0 && (
                            <span className="text-[#6d3807] font-semibold">| {ex.skills.join(", ")}</span>
                          )}
                        </span>
                      </div>
                      <div className="flex items-center space-x-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleInspectExam(ex.id, ex.title, "EXAM")}
                          className="p-1.5 text-gray-500 hover:text-[#6d3807] hover:bg-white rounded-lg transition-all border border-[#d8c2b6]/30"
                          title="Xem chi tiết"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddUnassignedExam(ex)}
                          className="p-1.5 bg-[#fff1ea] text-[#6d3807] hover:bg-[#6d3807] hover:text-white rounded-lg transition-all border border-[#d8c2b6]"
                          title="Thêm vào lộ trình này"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Main Panel - 2 Tabs (Lộ Trình & Danh Sách Bài Học) OR Inspector View */}
          <div className="lg:col-span-8 xl:col-span-9">
            
            {/* ========================================================================= */}
            {/* VIEW A: LESSON / EXAM DETAIL INSPECTOR VIEW */}
            {/* ========================================================================= */}
            {isLoadingInspect ? (
              <div className="bg-white rounded-2xl border border-[#d8c2b6] p-12 text-center space-y-3 shadow-sm">
                <Loader2 className="w-8 h-8 animate-spin text-[#6d3807] mx-auto" />
                <p className="text-xs font-bold text-[#52443a]">Đang nạp cấu hình và danh sách câu hỏi...</p>
              </div>
            ) : inspectingExam ? (
              <div className="bg-white rounded-2xl border border-[#d8c2b6] shadow-sm overflow-hidden space-y-0">
                {/* Inspector Header */}
                <div className="p-4 sm:p-5 bg-gradient-to-r from-[#6d3807] to-[#8a4f1e] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                  <div className="flex items-center space-x-3">
                    <button
                      onClick={() => setInspectingExam(null)}
                      className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white transition-all shrink-0 cursor-pointer"
                      title="Quay lại"
                    >
                      <ArrowLeft className="w-5 h-5" />
                    </button>
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#ffdcc5] text-[#6d3807]">
                          {inspectingExam.type === "LESSON" ? "BÀI HỌC" : "ĐỀ THI"}
                        </span>
                        <span className="text-xs text-[#ffdcc5] font-medium">
                          Khóa: {inspectingExam.courseTitle || selectedCourseObj.title}
                        </span>
                      </div>
                      <h2 className="text-lg sm:text-xl font-bold text-white mt-0.5">{inspectingExam.title}</h2>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 self-end sm:self-auto">
                    <Link
                      href={`/teacher/tests/create?id=${inspectingExam.id}`}
                      className="px-3.5 py-1.5 bg-white text-[#6d3807] hover:bg-[#fff1ea] rounded-xl text-xs font-bold flex items-center space-x-1.5 transition shadow-xs"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Sửa Bài Thi</span>
                    </Link>
                    <button
                      onClick={() => handleDeleteExam(inspectingExam.id, inspectingExam.title)}
                      className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold flex items-center space-x-1.5 transition shadow-xs cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Xóa Bài</span>
                    </button>
                  </div>
                </div>

                <div className="p-5 sm:p-6 space-y-6">
                  {/* Metadata Configuration Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 bg-[#faf8f6] rounded-xl border border-[#d8c2b6]/60">
                      <span className="text-[10px] font-bold uppercase text-[#857469] block">Thời Lượng</span>
                      <span className="text-sm font-black text-[#6d3807] flex items-center gap-1 mt-0.5">
                        <Clock className="w-3.5 h-3.5" />
                        {inspectingExam.duration_minutes || 60} Phút
                      </span>
                    </div>

                    <div className="p-3 bg-[#faf8f6] rounded-xl border border-[#d8c2b6]/60">
                      <span className="text-[10px] font-bold uppercase text-[#857469] block">Kỹ Năng</span>
                      <span className="text-xs font-bold text-[#211a16] mt-0.5 block truncate">
                        {Array.isArray(inspectingExam.skills) && inspectingExam.skills.length > 0
                          ? inspectingExam.skills.join(", ")
                          : "Reading, Writing"}
                      </span>
                    </div>

                    <div className="p-3 bg-[#faf8f6] rounded-xl border border-[#d8c2b6]/60">
                      <span className="text-[10px] font-bold uppercase text-[#857469] block">Số Câu Hỏi</span>
                      <span className="text-sm font-black text-[#6d3807] flex items-center gap-1 mt-0.5">
                        <Hash className="w-3.5 h-3.5" />
                        {(() => {
                          const qs = inspectingExam.questions || [];
                          let total = 0;
                          qs.forEach((q: any) => {
                            const subs = q.content?.sub_questions;
                            if (Array.isArray(subs) && subs.length > 0) {
                              total += subs.length;
                            } else {
                              total += 1;
                            }
                          });
                          return total;
                        })()} Câu
                      </span>
                    </div>

                    <div className="p-3 bg-[#faf8f6] rounded-xl border border-[#d8c2b6]/60">
                      <span className="text-[10px] font-bold uppercase text-[#857469] block">Mã Bài</span>
                      <span className="text-xs font-mono font-bold text-[#211a16] mt-0.5 block truncate">
                        {inspectingExam.id}
                      </span>
                    </div>
                  </div>

                  {/* Reading Passage Stimulus if available */}
                  {inspectingExam.reading_passage && (
                    <div className="p-4 bg-[#fff8f5] rounded-2xl border border-[#d8c2b6] space-y-2">
                      <div className="flex items-center space-x-2 text-xs font-bold uppercase text-[#6d3807]">
                        <BookOpen className="w-4 h-4" />
                        <span>Đoạn Văn Bài Đọc (Reading Passage)</span>
                      </div>
                      <div className="text-xs text-[#211a16] max-h-48 overflow-y-auto whitespace-pre-line leading-relaxed bg-white p-3.5 rounded-xl border border-[#d8c2b6]/40 font-serif">
                        {inspectingExam.reading_passage}
                      </div>
                    </div>
                  )}

                  {/* Listening Audio if available */}
                  {inspectingExam.listening_audio_url && (
                    <div className="p-4 bg-[#fff8f5] rounded-2xl border border-[#d8c2b6] space-y-2">
                      <div className="flex items-center space-x-2 text-xs font-bold uppercase text-[#6d3807]">
                        <Volume2 className="w-4 h-4" />
                        <span>Âm Thanh Bài Nghe (Listening Audio)</span>
                      </div>
                      <audio controls className="w-full rounded-xl" src={inspectingExam.listening_audio_url} />
                    </div>
                  )}

                  {/* Writing Prompt if available */}
                  {inspectingExam.writing_prompt && (
                    <div className="p-4 bg-[#fff8f5] rounded-2xl border border-[#d8c2b6] space-y-2">
                      <div className="flex items-center space-x-2 text-xs font-bold uppercase text-[#6d3807]">
                        <FileText className="w-4 h-4" />
                        <span>Đề Bài Tự Luận Writing</span>
                      </div>
                      <p className="text-xs text-[#211a16] bg-white p-3 rounded-xl border border-[#d8c2b6]/40 font-medium">
                        {inspectingExam.writing_prompt}
                      </p>
                    </div>
                  )}

                    {/* Question Inspector List */}
                    {(() => {
                      const questionsList = inspectingExam.questions || [];
                      let totalActualQuestions = 0;
                      questionsList.forEach((q: any) => {
                        const subs = q.content?.sub_questions;
                        if (Array.isArray(subs) && subs.length > 0) {
                          totalActualQuestions += subs.length;
                        } else {
                          totalActualQuestions += 1;
                        }
                      });

                      return (
                        <div className="space-y-4 pt-2">
                          <div className="flex items-center justify-between pb-3 border-b border-[#d8c2b6]/60">
                            <div>
                              <h3 className="text-base font-bold text-[#211a16]">Danh Sách Các Câu Hỏi Trong Đề</h3>
                              <p className="text-xs text-[#52443a]">Hiển thị đầy đủ ngữ cảnh chung, các câu hỏi con, các lựa chọn và đáp án đúng.</p>
                            </div>
                            <span className="px-3 py-1 bg-[#fff1ea] text-[#6d3807] font-bold text-xs rounded-xl border border-[#d8c2b6]">
                              Tổng: {totalActualQuestions} câu ({questionsList.length} nhóm)
                            </span>
                          </div>

                          {questionsList.length === 0 ? (
                            <div className="p-8 text-center bg-[#faf8f6] rounded-2xl border border-dashed border-[#d8c2b6] space-y-2">
                              <AlertCircle className="w-8 h-8 text-[#6d3807] mx-auto opacity-70" />
                              <p className="text-xs text-[#52443a] italic font-medium">
                                Bài học này chưa có câu hỏi chi tiết. Nhấn nút "Sửa Bài Thi" bên trên để thêm câu hỏi.
                              </p>
                            </div>
                          ) : (
                            <div className="space-y-4">
                              {questionsList.map((q: any, qIdx: number) => {
                                const qContent = q.content || {};
                                const subQuestions = Array.isArray(qContent.sub_questions) ? qContent.sub_questions : [];
                                const options = q.options || qContent.options || [];
                                const correctAnswer = qContent.correctAnswer || qContent.correct_answer || q.correctAnswer || "";

                                return (
                                  <div
                                    key={q.id || qIdx}
                                    className="p-5 bg-white rounded-2xl border border-[#d8c2b6] shadow-2xs space-y-3.5"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex items-center space-x-2">
                                        <span className="w-7 h-7 rounded-lg bg-[#6d3807] text-white font-bold text-xs flex items-center justify-center shrink-0">
                                          {qIdx + 1}
                                        </span>
                                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#fff1ea] text-[#6d3807] border border-[#d8c2b6]/60">
                                          {q.skill || "Skill"} | {q.category || qContent.type || "Câu hỏi"}
                                        </span>
                                        {subQuestions.length > 0 && (
                                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                            {subQuestions.length} câu hỏi con
                                          </span>
                                        )}
                                      </div>
                                      <span className="text-[11px] font-mono text-gray-400">ID: {q.id}</span>
                                    </div>

                                    {/* Question Prompt / Main Context */}
                                    <div className="text-xs font-bold text-[#211a16] leading-relaxed bg-[#fff8f5] p-3 rounded-xl border border-[#d8c2b6]/40">
                                      {q.prompt || qContent.prompt || qContent.questionTitle || "Nội dung câu hỏi / Ngữ cảnh chung"}
                                    </div>

                                    {/* Stimulus Sub-text if any */}
                                    {q.stimulus_text && (
                                      <div className="text-xs bg-[#faf8f6] p-3.5 rounded-xl border border-[#d8c2b6]/40 text-[#52443a] font-serif leading-relaxed whitespace-pre-wrap">
                                        {q.stimulus_text}
                                      </div>
                                    )}

                                    {/* Sub-Questions Rendering (Context Group) */}
                                    {subQuestions.length > 0 && (
                                      <div className="space-y-3 pt-2">
                                        <div className="text-[11px] font-bold uppercase tracking-wider text-[#6d3807] flex items-center gap-1.5">
                                          <ListOrdered className="w-3.5 h-3.5" />
                                          <span>Danh Sách Câu Hỏi Con & Đáp Án ({subQuestions.length} câu):</span>
                                        </div>

                                        <div className="space-y-3 pl-2 sm:pl-3 border-l-2 border-[#d8c2b6]/60">
                                          {subQuestions.map((sub: any, sIdx: number) => {
                                            const subNumber = sub.number || sIdx + 1;
                                            const subText = sub.text || sub.prompt || `Câu hỏi con ${subNumber}`;
                                            const subCorrectAnswer = (sub.correct_answer || sub.correctAnswer || "").trim().toUpperCase();

                                            // Options resolution for sub-question
                                            let subOptions: any[] = [];
                                            if (Array.isArray(sub.options) && sub.options.length > 0) {
                                              subOptions = sub.options;
                                            } else {
                                              ["a", "b", "c", "d"].forEach((key) => {
                                                const optVal = sub[`option_${key}`];
                                                if (optVal) {
                                                  subOptions.push({ key: key.toUpperCase(), text: optVal });
                                                }
                                              });
                                            }

                                            return (
                                              <div
                                                key={sub.id || sIdx}
                                                className="p-3.5 bg-[#faf8f6] rounded-xl border border-[#d8c2b6]/60 space-y-2.5"
                                              >
                                                <div className="flex items-start justify-between gap-2">
                                                  <div className="flex items-start space-x-2">
                                                    <span className="w-5 h-5 rounded-md bg-[#857469] text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                                                      {subNumber}
                                                    </span>
                                                    <span className="text-xs font-semibold text-[#211a16] leading-relaxed">
                                                      {subText}
                                                    </span>
                                                  </div>
                                                  {subCorrectAnswer && (
                                                    <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-black tracking-wide border border-emerald-300 shrink-0">
                                                      Đáp án: {subCorrectAnswer}
                                                    </span>
                                                  )}
                                                </div>

                                                {/* Sub-Question Options */}
                                                {subOptions.length > 0 && (
                                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                                                    {subOptions.map((opt: any, oIdx: number) => {
                                                      const optKey = (opt.key || String.fromCharCode(65 + oIdx)).toUpperCase();
                                                      const optLabel = typeof opt === "string" ? opt : opt.text || opt.label || "";
                                                      const isCorrectOpt =
                                                        subCorrectAnswer === optKey ||
                                                        subCorrectAnswer === optLabel.trim().toUpperCase() ||
                                                        Boolean(opt.isCorrect);

                                                      return (
                                                        <div
                                                          key={oIdx}
                                                          className={`p-2 rounded-lg border text-xs flex items-center justify-between transition-all ${
                                                            isCorrectOpt
                                                              ? "bg-emerald-50 border-emerald-300 text-emerald-900 font-bold"
                                                              : "bg-white border-[#d8c2b6]/40 text-[#52443a]"
                                                          }`}
                                                        >
                                                          <div className="flex items-center space-x-2 min-w-0">
                                                            <span className={`w-4.5 h-4.5 rounded text-[10px] font-bold flex items-center justify-center shrink-0 ${
                                                              isCorrectOpt ? "bg-emerald-600 text-white" : "bg-[#ffdcc5] text-[#6d3807]"
                                                            }`}>
                                                              {optKey}
                                                            </span>
                                                            <span className="truncate">{optLabel}</span>
                                                          </div>
                                                          {isCorrectOpt && (
                                                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 ml-1" />
                                                          )}
                                                        </div>
                                                      );
                                                    })}
                                                  </div>
                                                )}
                                              </div>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    )}

                                    {/* Standalone Multiple Choice Options List (When no sub-questions) */}
                                    {subQuestions.length === 0 && options.length > 0 && (
                                      <div className="space-y-1.5 pt-1">
                                        <span className="text-[10px] font-bold uppercase text-[#857469] block">
                                          Các Lựa Chọn Đáp Án:
                                        </span>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                          {options.map((opt: any, optIdx: number) => {
                                            const optLabel = typeof opt === "string" ? opt : opt.label || opt.text || "";
                                            const optKey = typeof opt === "object" && opt.key ? opt.key : String.fromCharCode(65 + optIdx);
                                            const isCorrect =
                                              correctAnswer === optKey ||
                                              correctAnswer === optLabel ||
                                              (typeof opt === "object" && opt.isCorrect);

                                            return (
                                              <div
                                                key={optIdx}
                                                className={`p-2.5 rounded-xl border text-xs flex items-center justify-between transition-all ${
                                                  isCorrect
                                                    ? "bg-emerald-50 border-emerald-300 text-emerald-900 font-bold"
                                                    : "bg-[#faf8f6] border-[#d8c2b6]/40 text-[#52443a]"
                                                }`}
                                              >
                                                <div className="flex items-center space-x-2">
                                                  <span className={`w-5 h-5 rounded-md text-[10px] font-bold flex items-center justify-center ${
                                                    isCorrect ? "bg-emerald-600 text-white" : "bg-[#ffdcc5] text-[#6d3807]"
                                                  }`}>
                                                    {optKey}
                                                  </span>
                                                  <span>{optLabel}</span>
                                                </div>
                                                {isCorrect && (
                                                  <span className="flex items-center space-x-1 text-[11px] text-emerald-700 font-bold">
                                                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                                    <span>Đáp án đúng</span>
                                                  </span>
                                                )}
                                              </div>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    )}

                                    {/* Matching / Fill-in / Sentence Rewrite specific details */}
                                    {qContent.matchingPairs && Array.isArray(qContent.matchingPairs) && (
                                      <div className="space-y-1 pt-1">
                                        <span className="text-[10px] font-bold uppercase text-[#857469] block">Cặp Ghép Nối (Matching Pairs):</span>
                                        <div className="space-y-1">
                                          {qContent.matchingPairs.map((p: any, pIdx: number) => (
                                            <div key={pIdx} className="p-2 bg-emerald-50 border border-emerald-200 rounded-lg text-xs flex justify-between">
                                              <span className="font-bold text-emerald-900">{p.left}</span>
                                              <span className="text-emerald-700 font-semibold">➡️ {p.right}</span>
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                </div>
              </div>
            ) : (
              /* ========================================================================= */
              /* VIEW B: MAIN 2 TABS INTERFACE (TAB 1: LỘ TRÌNH, TAB 2: DANH SÁCH BÀI HỌC) */
              /* ========================================================================= */
              <div className="bg-white rounded-2xl border border-[#d8c2b6] shadow-sm overflow-hidden space-y-0">
                
                {/* PROMINENT HEADER BANNER */}
                <div className="bg-gradient-to-r from-[#6d3807] via-[#8a4f1e] to-[#6d3807] text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                  <div className="flex items-center space-x-3">
                    <div className="p-2.5 bg-white/10 backdrop-blur-xs rounded-xl text-white">
                      <BookOpen className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#ffdcc5] block">
                        Khóa Học Đang Chọn
                      </span>
                      <h2 className="text-lg font-headline font-bold text-white flex items-center space-x-2.5 mt-0.5">
                        <span>{selectedCourseObj.title}</span>
                        <span className="px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-xs text-white text-[11px] font-bold border border-white/20">
                          {selectedCourseObj.level || "IELTS Master"}
                        </span>
                      </h2>
                    </div>
                  </div>
                </div>

                {/* 2 MAIN TABS SWITCHER: 1. LỘ TRÌNH, 2. DANH SÁCH BÀI HỌC */}
                <div className="flex border-b border-[#d8c2b6]/60 bg-[#fff8f5]">
                  <button
                    onClick={() => setActiveTab("curriculum")}
                    className={`flex items-center space-x-2 px-5 py-3 font-semibold text-xs border-b-2 transition cursor-pointer ${
                      activeTab === "curriculum"
                        ? "border-[#6d3807] text-[#6d3807] bg-white font-bold"
                        : "border-transparent text-[#52443a] hover:text-[#6d3807] hover:border-[#d8c2b6]"
                    }`}
                  >
                    <Layers className="w-4 h-4" />
                    <span>1. Cây Lộ Trình</span>
                    <span className="ml-1 px-2 py-0.5 rounded-full text-[10px] bg-[#fff1ea] text-[#6d3807] border border-[#d8c2b6]/60">
                      {rootItems.length} Mục
                    </span>
                  </button>

                  <button
                    onClick={() => setActiveTab("lessons")}
                    className={`flex items-center space-x-2 px-5 py-3 font-semibold text-xs border-b-2 transition cursor-pointer ${
                      activeTab === "lessons"
                        ? "border-[#6d3807] text-[#6d3807] bg-white font-bold"
                        : "border-transparent text-[#52443a] hover:text-[#6d3807] hover:border-[#d8c2b6]"
                    }`}
                  >
                    <ListOrdered className="w-4 h-4" />
                    <span>2. Danh Sách Bài Học</span>
                    <span className="ml-1 px-2 py-0.5 rounded-full text-[10px] bg-[#fff1ea] text-[#6d3807] border border-[#d8c2b6]/60">
                      {courseLessonsAndExams.length} Bài
                    </span>
                  </button>
                </div>

                {/* ===================================================================== */}
                {/* TAB 1: CURRICULUM TREE VIEW (DRAG & DROP REORDERING) */}
                {/* ===================================================================== */}
                {activeTab === "curriculum" && (
                  <div className="p-5 bg-[#faf8f6]/40">
                    {loading ? (
                      <div className="flex items-center justify-center space-x-2 text-xs text-[#52443a] py-16 bg-white rounded-2xl border border-[#d8c2b6]">
                        <Loader2 className="w-5 h-5 animate-spin text-[#6d3807]" />
                        <span className="font-bold">Đang nạp cây lộ trình...</span>
                      </div>
                    ) : rootItems.length === 0 ? (
                      <div className="py-16 text-center bg-white rounded-2xl border border-[#d8c2b6] space-y-4">
                        <div className="w-12 h-12 bg-[#fff1ea] rounded-full flex items-center justify-center mx-auto text-[#6d3807]">
                          <BookMarked className="w-6 h-6" />
                        </div>
                        <div className="space-y-1">
                          <h3 className="text-sm font-bold text-[#211a16]">Chưa có bài học hoặc đề thi trong khóa này</h3>
                          <p className="text-xs text-[#52443a] max-w-md mx-auto">
                            Bắt đầu xây dựng chương trình bằng cách tạo Unit hoặc chèn đề thi phía dưới.
                          </p>
                        </div>
                      </div>
                    ) : (
                      /* Level 1 Container (Root Items) */
                      <div className="space-y-3 transition-all duration-200">
                        {rootItems.map((rootNode, rootIdx) => {
                          const children = getChildItems(rootNode.id);
                          const isUnit = rootNode.type === "UNIT";
                          const isExpanded = expandedUnits[rootNode.id] !== false;
                          const isBeingDragged = activePointerDragId === rootNode.id;

                          const isTargetHoveredRoot =
                            pointerTargetState?.parentId === null && pointerTargetState?.hoverIndex === rootIdx;

                          const isTargetHoveredRootEnd =
                            pointerTargetState?.parentId === null &&
                            rootIdx === rootItems.length - 1 &&
                            pointerTargetState?.hoverIndex >= rootItems.length;

                          return (
                            <div
                              key={rootNode.id}
                              id={`item_${rootNode.id}`}
                              data-order-idx={rootIdx}
                              data-parent-id="root"
                              ref={(el) => { itemDomRefs.current[rootNode.id] = el; }}
                              className="space-y-2 transition-all duration-200"
                            >
                              {/* DASHED TARGET PREVIEW SLOT FOR ROOT LEVEL (BEFORE ITEM) */}
                              {isTargetHoveredRoot && !isBeingDragged && (
                                <div className="border-2 border-dashed border-[#6d3807] bg-[#fff8f5]/80 rounded-2xl h-16 transition-all duration-200 animate-pulse my-2 shrink-0 pointer-events-none shadow-inner" />
                              )}

                              {/* Main Root Item Card (FULL BAR DRAG) */}
                              <div
                                onPointerDown={(e) => handleStartPointerDrag(e, rootNode, rootIdx)}
                                className={`bg-white rounded-2xl border transition-all duration-150 overflow-hidden cursor-grab active:cursor-grabbing ${
                                  isBeingDragged
                                    ? "opacity-40 border-2 border-dashed border-[#6d3807] bg-[#fff8f5] shadow-inner"
                                    : "border-[#d8c2b6] shadow-2xs hover:border-[#6d3807]"
                                }`}
                              >
                                {/* Root Level Header Row (Unit or Course Exam) */}
                                <div className={`p-4 flex items-center justify-between gap-3 border-b ${
                                  isUnit ? "bg-[#fff8f5] border-[#d8c2b6]/60" : "bg-[#faf8f6] border-[#d8c2b6]/30"
                                }`}>
                                  <div className="flex items-center space-x-2 max-w-[70%]">
                                    {/* Drag Handle Icon */}
                                    <GripVertical className="w-4.5 h-4.5 text-[#52443a]/60 group-hover:text-[#6d3807] shrink-0" />

                                    {isUnit ? (
                                      <button
                                        type="button"
                                        onClick={() => toggleUnitExpand(rootNode.id)}
                                        className="p-1 text-[#6d3807] hover:bg-[#fff1ea] rounded-lg transition-all shrink-0"
                                      >
                                        {isExpanded ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
                                      </button>
                                    ) : (
                                      <Award className="w-5 h-5 text-amber-600 shrink-0 ml-1" />
                                    )}

                                    <div>
                                      <div className="flex items-center space-x-2">
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                          isUnit
                                            ? "bg-[#6d3807] text-white"
                                            : rootNode.type === "EXAM"
                                            ? "bg-amber-600 text-white"
                                            : "bg-blue-600 text-white"
                                        }`}>
                                          {isUnit ? "UNIT" : rootNode.type === "EXAM" ? "ĐỀ THI" : "BÀI HỌC"}
                                        </span>

                                        {rootNode.exam && (
                                          <span className="text-[10px] text-[#52443a] flex items-center space-x-1">
                                            <Clock className="w-3 h-3 text-[#6d3807]" />
                                            <span>{rootNode.exam.duration_minutes || 60} Phút</span>
                                          </span>
                                        )}
                                      </div>

                                      <h3 className="text-sm font-bold text-[#211a16] mt-0.5">{rootNode.title}</h3>
                                    </div>
                                  </div>

                                  {/* Actions for Root Item */}
                                  <div className="flex items-center space-x-1.5 shrink-0">
                                    {/* Reorder Arrow Buttons */}
                                    <button
                                      type="button"
                                      onClick={() => handleMoveArrow(rootIdx, "UP", null)}
                                      disabled={rootIdx === 0}
                                      className="p-1.5 text-[#52443a] hover:bg-[#fff1ea] rounded-lg disabled:opacity-30 transition-all border border-[#d8c2b6]/40"
                                      title="Lên"
                                    >
                                      <ArrowUp className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleMoveArrow(rootIdx, "DOWN", null)}
                                      disabled={rootIdx === rootItems.length - 1}
                                      className="p-1.5 text-[#52443a] hover:bg-[#fff1ea] rounded-lg disabled:opacity-30 transition-all border border-[#d8c2b6]/40"
                                      title="Xuống"
                                    >
                                      <ArrowDown className="w-4 h-4" />
                                    </button>

                                    {/* Add Lesson to Unit */}
                                    {isUnit && (
                                      <button
                                        type="button"
                                        onClick={() => openAddModal("LESSON", rootNode.id)}
                                        className="px-2.5 py-1.5 bg-[#fff1ea] text-[#6d3807] hover:bg-[#ffdcc5] text-[11px] font-bold rounded-lg border border-[#d8c2b6] flex items-center space-x-1"
                                      >
                                        <FilePlus className="w-3.5 h-3.5" />
                                        <span>Bài Học</span>
                                      </button>
                                    )}

                                    {/* Inspect Exam Button */}
                                    {!isUnit && (
                                      <button
                                        type="button"
                                        onClick={() => handleInspectExam(rootNode.exam_id || rootNode.id, rootNode.title, rootNode.type)}
                                        className="p-1.5 text-[#6d3807] hover:bg-[#fff1ea] rounded-lg transition-all border border-[#d8c2b6]/40"
                                        title="Xem chi tiết & câu hỏi"
                                      >
                                        <Eye className="w-4 h-4" />
                                      </button>
                                    )}

                                    {/* Edit Button */}
                                    <button
                                      type="button"
                                      onClick={() => openEditModal(rootNode)}
                                      className="p-1.5 text-[#6d3807] hover:bg-[#fff1ea] rounded-lg transition-all border border-[#d8c2b6]/40"
                                      title="Chỉnh sửa"
                                    >
                                      <Pencil className="w-4 h-4" />
                                    </button>

                                    {/* Delete Item */}
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteNode(rootNode.id)}
                                      className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition-all border border-rose-200"
                                      title="Xóa"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>

                                {/* Children Items List (Lessons inside Unit - LEVEL 2 Container) */}
                                {isUnit && isExpanded && (
                                  <div
                                    data-order-idx="0"
                                    data-parent-id={rootNode.id}
                                    className="p-3 pl-8 bg-white space-y-2 border-t border-[#d8c2b6]/20 transition-all duration-200"
                                  >
                                    {/* PREVIEW FRAME FOR EMPTY UNIT DROP ZONE */}
                                    {children.length === 0 ? (
                                      pointerTargetState?.parentId === rootNode.id ? (
                                        <div className="border-2 border-dashed border-[#6d3807] bg-[#fff8f5]/80 rounded-xl h-14 transition-all duration-200 animate-pulse my-1 shrink-0 pointer-events-none shadow-inner flex items-center justify-center">
                                          <span className="text-xs font-bold text-[#6d3807] animate-pulse">Thả bài học vào đây...</span>
                                        </div>
                                      ) : (
                                        <div className="p-4 border-2 border-dashed border-[#d8c2b6] rounded-xl bg-[#fff8f5] text-center space-y-1">
                                          <p className="text-xs text-[#52443a] italic font-bold">
                                            Chưa có bài học nào trong Unit này.
                                          </p>
                                          <p className="text-[11px] text-[#6d3807] font-medium">
                                            Nhấp "Bài Học" hoặc <b>Kéo thả bài học vào đây</b>.
                                          </p>
                                        </div>
                                      )
                                    ) : (
                                      children.map((child, childIdx) => {
                                        const isChildBeingDragged = activePointerDragId === child.id;
                                        const isTargetHoveredChild =
                                          pointerTargetState?.parentId === rootNode.id &&
                                          pointerTargetState?.hoverIndex === childIdx;

                                        const isTargetHoveredChildEnd =
                                          pointerTargetState?.parentId === rootNode.id &&
                                          childIdx === children.length - 1 &&
                                          pointerTargetState?.hoverIndex >= children.length;

                                        return (
                                          <div
                                            key={child.id}
                                            id={`item_${child.id}`}
                                            data-order-idx={childIdx}
                                            data-parent-id={rootNode.id}
                                            ref={(el) => { itemDomRefs.current[child.id] = el; }}
                                            className="space-y-1.5 transition-all duration-200"
                                          >
                                            {/* DASHED TARGET PREVIEW SLOT FOR CHILD LEVEL (BEFORE CHILD) */}
                                            {isTargetHoveredChild && !isChildBeingDragged && (
                                              <div className="border-2 border-dashed border-[#6d3807] bg-[#fff8f5]/80 rounded-xl h-12 transition-all duration-200 animate-pulse my-1 shrink-0 pointer-events-none shadow-inner" />
                                            )}

                                            <div
                                              onPointerDown={(e) => handleStartPointerDrag(e, child, childIdx)}
                                              className={`p-3 rounded-xl border transition-all duration-150 flex items-center justify-between gap-3 cursor-grab active:cursor-grabbing ${
                                                isChildBeingDragged
                                                  ? "opacity-40 border-2 border-dashed border-[#6d3807] bg-gray-50 shadow-inner"
                                                  : "border-[#d8c2b6]/40 hover:border-[#6d3807] bg-[#faf8f6] hover:bg-[#fff8f5]"
                                              }`}
                                            >
                                              <div className="flex items-center space-x-2.5">
                                                <GripVertical className="w-3.5 h-3.5 text-[#52443a]/50 group-hover:text-[#6d3807] shrink-0" />

                                                <div className="w-7 h-7 rounded-lg bg-[#fff1ea] text-[#6d3807] font-bold text-xs flex items-center justify-center shrink-0">
                                                  {childIdx + 1}
                                                </div>
                                                <div>
                                                  <div className="flex items-center space-x-2">
                                                    <span className="px-2 py-0.2 rounded-md bg-[#6d3807]/10 text-[#6d3807] text-[10px] font-bold">
                                                      {child.type === "EXAM" ? "Đề Thi" : "Bài Học"}
                                                    </span>
                                                    {child.exam && (
                                                      <span className="text-[10px] text-[#52443a] flex items-center space-x-1">
                                                        <Clock className="w-3 h-3 text-[#6d3807]" />
                                                        <span>{child.exam.duration_minutes || 45} mins</span>
                                                      </span>
                                                    )}
                                                  </div>
                                                  <h4 className="text-xs font-bold text-[#211a16] mt-0.5">{child.title}</h4>
                                                </div>
                                              </div>

                                              <div className="flex items-center space-x-1 shrink-0">
                                                <button
                                                  type="button"
                                                  onClick={() => handleMoveArrow(childIdx, "UP", rootNode.id)}
                                                  disabled={childIdx === 0}
                                                  className="p-1 text-[#52443a] hover:bg-white rounded disabled:opacity-30 border border-[#d8c2b6]/30"
                                                  title="Lên"
                                                >
                                                  <ArrowUp className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => handleMoveArrow(childIdx, "DOWN", rootNode.id)}
                                                  disabled={childIdx === children.length - 1}
                                                  className="p-1 text-[#52443a] hover:bg-white rounded disabled:opacity-30 border border-[#d8c2b6]/30"
                                                  title="Xuống"
                                                >
                                                  <ArrowDown className="w-3.5 h-3.5" />
                                                </button>

                                                {/* Inspect Exam Button */}
                                                <button
                                                  type="button"
                                                  onClick={() => handleInspectExam(child.exam_id || child.id, child.title, child.type)}
                                                  className="p-1 text-[#6d3807] hover:bg-[#fff1ea] rounded border border-[#d8c2b6]/30"
                                                  title="Xem chi tiết & câu hỏi"
                                                >
                                                  <Eye className="w-3.5 h-3.5" />
                                                </button>

                                                {/* Edit Button */}
                                                <button
                                                  type="button"
                                                  onClick={() => openEditModal(child)}
                                                  className="p-1 text-[#6d3807] hover:bg-[#fff1ea] rounded border border-[#d8c2b6]/30"
                                                  title="Chỉnh sửa"
                                                >
                                                  <Pencil className="w-3.5 h-3.5" />
                                                </button>

                                                <button
                                                  type="button"
                                                  onClick={() => handleDeleteNode(child.id)}
                                                  className="p-1 text-rose-600 hover:bg-rose-50 rounded border border-rose-200"
                                                  title="Xóa"
                                                >
                                                  <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                              </div>
                                            </div>

                                            {/* DASHED TARGET PREVIEW SLOT AT VERY END OF UNIT CHILDREN */}
                                            {isTargetHoveredChildEnd && !isChildBeingDragged && (
                                              <div className="border-2 border-dashed border-[#6d3807] bg-[#fff8f5]/80 rounded-xl h-12 transition-all duration-200 animate-pulse my-1 shrink-0 pointer-events-none shadow-inner" />
                                            )}
                                          </div>
                                        );
                                      })
                                    )}
                                  </div>
                                )}
                              </div>

                              {/* DASHED TARGET PREVIEW SLOT AT VERY END OF ROOT LIST */}
                              {isTargetHoveredRootEnd && !isBeingDragged && (
                                <div className="border-2 border-dashed border-[#6d3807] bg-[#fff8f5]/80 rounded-2xl h-16 transition-all duration-200 animate-pulse my-2 shrink-0 pointer-events-none shadow-inner" />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Bottom Action Buttons */}
                    <div className="mt-6 pt-5 border-t border-[#d8c2b6]/60 flex flex-wrap items-center justify-center gap-4">
                      <button
                        onClick={() => openAddModal("UNIT", null)}
                        className="px-6 py-3 bg-[#fff1ea] text-[#6d3807] hover:bg-[#ffdcc5] border border-[#d8c2b6] rounded-2xl text-xs font-bold flex items-center space-x-2 transition-all shadow-2xs hover:shadow-md cursor-pointer"
                      >
                        <FolderPlus className="w-4 h-4 text-[#6d3807]" />
                        <span>Thêm Unit / Chương Mới</span>
                      </button>

                      <button
                        onClick={() => openAddModal("LESSON", null)}
                        className="px-6 py-3 bg-[#6d3807] text-white hover:bg-[#572c05] border border-[#6d3807] rounded-2xl text-xs font-bold flex items-center space-x-2 transition-all shadow-2xs hover:shadow-md cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Thêm Bài Học / Đề Thi Mới</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* ===================================================================== */}
                {/* TAB 2: DANH SÁCH BÀI HỌC (TABLE VIEW WITH EDIT, DELETE, INSPECT) */}
                {/* ===================================================================== */}
                {activeTab === "lessons" && (
                  <div className="p-5 space-y-4">
                    {/* Table Filters Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#d8c2b6]/40">
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Search Input */}
                        <div className="relative min-w-[200px]">
                          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                          <input
                            type="text"
                            value={tableSearchQuery}
                            onChange={(e) => setTableSearchQuery(e.target.value)}
                            placeholder="Tìm kiếm theo tên bài..."
                            className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#faf8f6] border border-[#d8c2b6] rounded-xl outline-none focus:ring-2 focus:ring-[#6d3807]"
                          />
                        </div>

                        {/* Type Filter */}
                        <select
                          value={tableTypeFilter}
                          onChange={(e) => setTableTypeFilter(e.target.value as any)}
                          className="px-3 py-1.5 text-xs font-bold bg-[#faf8f6] border border-[#d8c2b6] rounded-xl text-[#211a16] outline-none"
                        >
                          <option value="ALL">Tất cả loại bài</option>
                          <option value="LESSON">Chỉ Bài Học</option>
                          <option value="EXAM">Chỉ Đề Thi</option>
                        </select>

                        {/* Skill Filter */}
                        <select
                          value={tableSkillFilter}
                          onChange={(e) => setTableSkillFilter(e.target.value)}
                          className="px-3 py-1.5 text-xs font-bold bg-[#faf8f6] border border-[#d8c2b6] rounded-xl text-[#211a16] outline-none"
                        >
                          <option value="ALL">Tất cả kỹ năng</option>
                          <option value="Reading">Reading</option>
                          <option value="Listening">Listening</option>
                          <option value="Writing">Writing</option>
                          <option value="Speaking">Speaking</option>
                        </select>
                      </div>

                      <Link
                        href="/teacher/tests/create"
                        className="px-4 py-2 bg-[#6d3807] hover:bg-[#572c05] text-white text-xs font-bold rounded-xl shadow-xs transition-all flex items-center space-x-1.5 shrink-0 self-end sm:self-auto"
                      >
                        <PlusCircle className="w-4 h-4 text-[#ffdcc5]" />
                        <span>Soạn Bài Mới</span>
                      </Link>
                    </div>

                    {/* Table View */}
                    {filteredCourseLessons.length === 0 ? (
                      <div className="py-12 text-center bg-[#faf8f6] rounded-2xl border border-dashed border-[#d8c2b6] space-y-2">
                        <BookMarked className="w-8 h-8 text-[#6d3807] mx-auto opacity-60" />
                        <p className="text-xs text-[#52443a] italic font-semibold">
                          Không tìm thấy bài học nào phù hợp với bộ lọc.
                        </p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto rounded-2xl border border-[#d8c2b6] shadow-2xs">
                        <table className="w-full text-left border-collapse bg-white">
                          <thead>
                            <tr className="bg-[#fff8f5] text-[#6d3807] text-[11px] uppercase font-bold tracking-wider border-b border-[#d8c2b6]">
                              <th className="p-3.5">STT</th>
                              <th className="p-3.5">Tên Bài Học / Đề Thi</th>
                              <th className="p-3.5">Kỹ Năng</th>
                              <th className="p-3.5">Thời Lượng</th>
                              <th className="p-3.5 text-right">Thao Tác</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#d8c2b6]/30 text-xs font-medium">
                            {filteredCourseLessons.map((item, idx) => (
                              <tr key={item.id} className="hover:bg-[#fff8f5] transition-all">
                                <td className="p-3.5 text-gray-400 font-mono text-xs">{idx + 1}</td>
                                <td className="p-3.5">
                                  <button
                                    onClick={() => handleInspectExam(item.exam_id || item.id, item.title, item.type)}
                                    className="text-left font-bold text-[#211a16] hover:text-[#6d3807] transition cursor-pointer flex items-center space-x-2"
                                  >
                                    <span className="truncate max-w-sm">{item.title}</span>
                                  </button>
                                </td>
                                <td className="p-3.5 text-[#52443a] font-semibold">
                                  {Array.isArray(item.skills) ? item.skills.join(", ") : "General"}
                                </td>
                                <td className="p-3.5 text-gray-600">
                                  {item.duration_minutes || 60} phút
                                </td>
                                <td className="p-3.5 text-right">
                                  <div className="flex items-center justify-end space-x-1.5">
                                    <button
                                      onClick={() => handleInspectExam(item.exam_id || item.id, item.title, item.type)}
                                      className="px-2.5 py-1.5 bg-[#fff1ea] hover:bg-[#ffdcc5] text-[#6d3807] rounded-lg text-xs font-bold border border-[#d8c2b6] flex items-center space-x-1 transition shadow-2xs cursor-pointer"
                                      title="Xem chi tiết & câu hỏi"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                      <span>Xem</span>
                                    </button>

                                    <Link
                                      href={`/teacher/tests/create?id=${item.exam_id || item.id}`}
                                      className="p-1.5 bg-white hover:bg-[#fff1ea] text-[#6d3807] rounded-lg border border-[#d8c2b6] transition shadow-2xs"
                                      title="Sửa bài thi"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </Link>

                                    <button
                                      onClick={() => handleDeleteNode(item.id)}
                                      className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg border border-rose-200 transition shadow-2xs cursor-pointer"
                                      title="Xóa khỏi lộ trình"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

              </div>
            )}
          </div>

        </div>
      </div>

      {/* Streamlined Unified Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-[#d8c2b6] space-y-5">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#d8c2b6]/40 pb-3">
              <h3 className="text-base font-bold text-[#211a16]">
                {editingItem
                  ? "Chỉnh Sửa Mục"
                  : modalType === "UNIT"
                  ? "Tạo Unit / Chương Mới"
                  : "Thêm Bài Học / Đề Thi Mới"}
              </h3>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form Fields - Streamlined Labels */}
            <div className="space-y-4 text-xs">
              
              {/* FIELD 1: Select Exam / Exercise */}
              {modalType !== "UNIT" && (
                <div className="space-y-1.5">
                  <label className="block font-bold text-[#52443a]">1. Chọn Đề Thi / Bài Tập</label>
                  <select
                    value={selectedExamId}
                    onChange={(e) => setSelectedExamId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#d8c2b6] text-xs font-medium text-[#211a16] bg-white focus:outline-none focus:border-[#6d3807] focus:ring-2 focus:ring-[#6d3807]/15 transition-all shadow-2xs"
                  >
                    {availableExams.length === 0 ? (
                      <option value="">Chưa có đề thi sẵn</option>
                    ) : (
                      availableExams.map((ex) => (
                        <option key={ex.id} value={ex.id}>
                          {ex.title}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}

              {/* FIELD 2: Select Category (Radio Buttons) */}
              {modalType !== "UNIT" && (
                <div className="space-y-1.5">
                  <label className="block font-bold text-[#52443a]">2. Chọn Phân Loại</label>
                  <div className="grid grid-cols-2 gap-3">
                    <label
                      className={`flex items-center space-x-2.5 p-3 rounded-xl border cursor-pointer transition-all ${
                        modalType === "LESSON"
                          ? "border-[#6d3807] bg-[#fff8f5] ring-1 ring-[#6d3807]"
                          : "border-[#d8c2b6] bg-white hover:bg-[#faf8f6]"
                      }`}
                    >
                      <input
                        type="radio"
                        name="modalTypeRadio"
                        value="LESSON"
                        checked={modalType === "LESSON"}
                        onChange={() => setModalType("LESSON")}
                        className="w-4 h-4 text-[#6d3807] focus:ring-[#6d3807] accent-[#6d3807]"
                      />
                      <span className="text-xs font-bold text-[#211a16]">Bài Học</span>
                    </label>

                    <label
                      className={`flex items-center space-x-2.5 p-3 rounded-xl border cursor-pointer transition-all ${
                        modalType === "EXAM"
                          ? "border-[#6d3807] bg-[#fff8f5] ring-1 ring-[#6d3807]"
                          : "border-[#d8c2b6] bg-white hover:bg-[#faf8f6]"
                      }`}
                    >
                      <input
                        type="radio"
                        name="modalTypeRadio"
                        value="EXAM"
                        checked={modalType === "EXAM"}
                        onChange={() => setModalType("EXAM")}
                        className="w-4 h-4 text-[#6d3807] focus:ring-[#6d3807] accent-[#6d3807]"
                      />
                      <span className="text-xs font-bold text-[#211a16]">Đề Thi</span>
                    </label>
                  </div>
                </div>
              )}

              {/* FIELD 3: Custom Title Input */}
              <div className="space-y-1.5">
                <label className="block font-bold text-[#52443a]">
                  {modalType === "UNIT" ? "Tên Unit / Chương" : "3. Tên Tùy Chọn"}
                </label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder={
                    modalType === "UNIT"
                      ? "Nhập tên Unit..."
                      : "Để trống để tự động lấy tên đề thi/bài tập"
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#d8c2b6] text-xs font-medium text-[#211a16] bg-white focus:outline-none focus:border-[#6d3807] focus:ring-2 focus:ring-[#6d3807]/15 transition-all shadow-2xs placeholder:text-gray-400"
                />
              </div>

            </div>

            {/* Actions */}
            <div className="flex justify-end space-x-2 pt-3 border-t border-[#d8c2b6]/30">
              <button
                onClick={() => setShowModal(false)}
                className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-xs transition-colors"
              >
                Hủy
              </button>
              <button
                onClick={handleSubmitModal}
                className="px-5 py-2.5 bg-[#6d3807] hover:bg-[#8a4f1e] text-[#ffffff] font-bold rounded-xl text-xs shadow-sm transition-all"
              >
                {editingItem ? "Lưu Thay Đổi" : "Tạo Mới"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Add New Course */}
      {showAddCourseModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 font-sans">
          <div className="bg-white rounded-3xl p-6 md:p-8 max-w-md w-full shadow-2xl border border-[#d8c2b6] space-y-6 animate-in fade-in zoom-in-95">
            <div className="flex justify-between items-center border-b border-[#d8c2b6]/40 pb-4">
              <h2 className="text-xl font-bold text-[#6d3807] flex items-center space-x-2">
                <GraduationCap className="w-5 h-5 text-[#6d3807]" />
                <span>Thêm Khóa Học Mới</span>
              </h2>
              <button onClick={() => setShowAddCourseModal(false)} className="text-[#857469] hover:text-[#211a16]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCourse} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-[#211a16] mb-1">Tên Khóa Học (*)</label>
                <input
                  type="text"
                  required
                  value={courseTitle}
                  onChange={(e) => setCourseTitle(e.target.value)}
                  placeholder="Ví dụ: IELTS Academic Master 7.5+"
                  className="w-full px-3.5 py-2.5 bg-[#fff8f5] border border-[#d8c2b6] rounded-xl text-xs font-bold focus:outline-none focus:border-[#6d3807]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#211a16] mb-1">Mô Tả Chi Tiết Khóa Học</label>
                <textarea
                  rows={3}
                  value={courseDesc}
                  onChange={(e) => setCourseDesc(e.target.value)}
                  placeholder="Mô tả lộ trình học, mục tiêu đầu ra..."
                  className="w-full px-3.5 py-2.5 bg-[#fff8f5] border border-[#d8c2b6] rounded-xl text-xs font-medium focus:outline-none focus:border-[#6d3807]"
                />
              </div>

              <div className="pt-2 flex space-x-3">
                <button type="button" onClick={() => setShowAddCourseModal(false)} className="flex-1 py-3 border border-[#d8c2b6] text-[#52443a] rounded-xl text-xs font-medium">Hủy</button>
                <button type="submit" disabled={isCourseSubmitting} className="flex-1 py-3 bg-[#6d3807] text-[#ffffff] rounded-xl text-xs font-bold shadow flex items-center justify-center space-x-1">
                  {isCourseSubmitting ? <Loader2 className="w-4 h-4 animate-spin text-white" /> : <span>Thêm Khóa Học</span>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Course */}
      {showEditCourseModal && editingCourse && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 font-sans">
          <div className="bg-white rounded-3xl p-6 md:p-8 max-w-md w-full shadow-2xl border border-[#d8c2b6] space-y-6 animate-in fade-in zoom-in-95">
            <div className="flex justify-between items-center border-b border-[#d8c2b6]/40 pb-4">
              <h2 className="text-xl font-bold text-[#6d3807] flex items-center space-x-2">
                <Pencil className="w-5 h-5 text-[#6d3807]" />
                <span>Chỉnh Sửa Khóa Học</span>
              </h2>
              <button onClick={() => setShowEditCourseModal(false)} className="text-[#857469] hover:text-[#211a16]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateCourse} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-[#211a16] mb-1">Tên Khóa Học (*)</label>
                <input
                  type="text"
                  required
                  value={courseTitle}
                  onChange={(e) => setCourseTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#fff8f5] border border-[#d8c2b6] rounded-xl text-xs font-bold focus:outline-none focus:border-[#6d3807]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-[#211a16] mb-1">Mô Tả Chi Tiết Khóa Học</label>
                <textarea
                  rows={3}
                  value={courseDesc}
                  onChange={(e) => setCourseDesc(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#fff8f5] border border-[#d8c2b6] rounded-xl text-xs font-medium focus:outline-none focus:border-[#6d3807]"
                />
              </div>

              <div className="pt-2 flex space-x-3">
                <button type="button" onClick={() => setShowEditCourseModal(false)} className="flex-1 py-3 border border-[#d8c2b6] text-[#52443a] rounded-xl text-xs font-medium">Hủy</button>
                <button type="submit" disabled={isCourseSubmitting} className="flex-1 py-3 bg-[#6d3807] text-[#ffffff] rounded-xl text-xs font-bold shadow flex items-center justify-center space-x-1">
                  {isCourseSubmitting ? <Loader2 className="w-4 h-4 animate-spin text-white" /> : <span>Lưu Thay Đổi</span>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </TeacherLayout>
  );
}
