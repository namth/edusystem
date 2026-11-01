"use client";

import React, { useState } from "react";
import {
  Sparkles,
  Monitor,
  Laptop,
  Tablet,
  Smartphone,
  Layers,
  ChevronRight,
  Sliders,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Inbox,
  Layout,
  FileCode,
  X
} from "lucide-react";
import { ScreenState } from "./screens/SCR16_AiExamIngestionStudio";

interface ScreenMeta {
  id: string;
  code: string;
  name: string;
  role: "Teacher" | "Admin" | "Student" | "Candidate";
  route: string;
  component: React.ComponentType<{ forcedState?: ScreenState; onStateChange?: (st: ScreenState) => void }>;
}

interface Props {
  screens: ScreenMeta[];
  defaultScreenId?: string;
}

export default function StorybookShell({ screens, defaultScreenId }: Props) {
  const [selectedScreenId, setSelectedScreenId] = useState(defaultScreenId || screens[0]?.id);
  const [activeState, setActiveState] = useState<ScreenState>("success");
  const [viewport, setViewport] = useState<"desktop" | "laptop" | "tablet" | "mobile">("desktop");
  const [withShell, setWithShell] = useState<boolean>(true);
  const [isDockOpen, setIsDockOpen] = useState<boolean>(true);
  const [showScreenDropdown, setShowScreenDropdown] = useState<boolean>(false);

  const activeScreen = screens.find((s) => s.id === selectedScreenId) || screens[0];
  const ActiveComponent = activeScreen?.component;

  const getViewportWidth = () => {
    switch (viewport) {
      case "laptop":
        return "max-w-[1280px]";
      case "tablet":
        return "max-w-[768px]";
      case "mobile":
        return "max-w-[390px]";
      case "desktop":
      default:
        return "w-full";
    }
  };

  return (
    <div className="min-h-screen bg-[#f8f7f6] flex flex-col font-sans text-[#211a16] relative">
      {/* ========================================================================= */}
      {/* FLOATING RIGHT-EDGE DOCK CONTROLLER (HOVER TOOLTIPS + COLLAPSIBLE)         */}
      {/* ========================================================================= */}

      {/* Button to open dock when collapsed */}
      {!isDockOpen && (
        <button
          onClick={() => setIsDockOpen(true)}
          className="fixed right-0 top-24 z-50 bg-[#211a16] hover:bg-[#362f2a] text-[#ffb782] p-2.5 rounded-l-2xl shadow-2xl border-l border-y border-[#52443a] transition-all flex flex-col items-center gap-1 cursor-pointer group hover:pr-3.5"
          title="Mở thanh điều khiển Storybook"
        >
          <Sliders className="w-5 h-5 text-[#ffb782] group-hover:scale-110 transition-transform" />
          <span className="text-[10px] font-bold text-white uppercase tracking-wider [writing-mode:vertical-lr] rotate-180 py-1">
            4-States
          </span>
        </button>
      )}

      {/* Expanded Vertical Floating Dock */}
      {isDockOpen && (
        <aside
          className="fixed right-4 top-20 z-50 bg-[#211a16]/95 backdrop-blur-md text-[#fff8f5] p-2 rounded-2xl shadow-2xl border border-[#362f2a] flex flex-col items-center gap-2 transition-all animate-in fade-in slide-in-from-right-4"
          aria-label="Storybook Controller"
        >
          {/* Header & Collapse Button */}
          <div className="flex items-center justify-between w-full px-1 pb-1 border-b border-[#362f2a]/60">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#ffb782] px-1 font-mono">
              SB Hub
            </span>
            <button
              onClick={() => setIsDockOpen(false)}
              className="p-1 rounded-lg text-[#857469] hover:text-white hover:bg-[#362f2a] transition cursor-pointer"
              title="Thu gọn thanh điều khiển"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Screen Selector Icon with Popover */}
          <div className="relative group">
            <button
              onClick={() => setShowScreenDropdown(!showScreenDropdown)}
              className={`p-2 rounded-xl text-xs font-semibold transition cursor-pointer flex items-center justify-center ${
                showScreenDropdown ? "bg-[#6d3807] text-[#ffb782]" : "text-[#d8c2b6] hover:bg-[#362f2a] hover:text-white"
              }`}
            >
              <FileCode className="w-5 h-5" />
            </button>

            {/* Tooltip to the left */}
            <div className="absolute right-full mr-3 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-xl bg-[#211a16] text-[#fff8f5] border border-[#52443a] text-xs font-semibold whitespace-nowrap shadow-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
              Chọn Màn Hình ({activeScreen.code})
            </div>

            {/* Screen Dropdown Popover */}
            {showScreenDropdown && (
              <div className="absolute right-full mr-3 top-0 w-64 bg-[#211a16] border border-[#52443a] rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in">
                <div className="text-[10px] font-bold uppercase text-[#ffb782] px-2 py-1 border-b border-[#362f2a] mb-1">
                  Danh Mục Màn Hình
                </div>
                {screens.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => {
                      setSelectedScreenId(s.id);
                      setShowScreenDropdown(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs font-medium transition flex items-center justify-between ${
                      selectedScreenId === s.id
                        ? "bg-[#6d3807] text-[#ffb782] font-bold"
                        : "text-[#d8c2b6] hover:bg-[#362f2a] hover:text-white"
                    }`}
                  >
                    <span>{s.code}: {s.name}</span>
                    <span className="text-[10px] opacity-70">({s.role})</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="w-6 h-px bg-[#362f2a]" />

          {/* 4-State Buttons (Icons only with Tooltips) */}
          {/* 1. Empty */}
          <div className="relative group">
            <button
              onClick={() => setActiveState("empty")}
              className={`p-2 rounded-xl transition cursor-pointer flex items-center justify-center ${
                activeState === "empty"
                  ? "bg-[#6d3807] text-[#ffb782] shadow-sm ring-2 ring-[#ffb782]/40"
                  : "text-[#d8c2b6] hover:bg-[#362f2a] hover:text-white"
              }`}
            >
              <Inbox className="w-5 h-5" />
            </button>
            <div className="absolute right-full mr-3 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-xl bg-[#211a16] text-[#fff8f5] border border-[#52443a] text-xs font-semibold whitespace-nowrap shadow-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
              1. Empty State (Dropzone rỗng)
            </div>
          </div>

          {/* 2. Loading */}
          <div className="relative group">
            <button
              onClick={() => setActiveState("loading")}
              className={`p-2 rounded-xl transition cursor-pointer flex items-center justify-center ${
                activeState === "loading"
                  ? "bg-[#6d3807] text-[#ffb782] shadow-sm ring-2 ring-[#ffb782]/40"
                  : "text-[#d8c2b6] hover:bg-[#362f2a] hover:text-white"
              }`}
            >
              <Clock className="w-5 h-5" />
            </button>
            <div className="absolute right-full mr-3 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-xl bg-[#211a16] text-[#fff8f5] border border-[#52443a] text-xs font-semibold whitespace-nowrap shadow-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
              2. Loading Stepper (Đang xử lý)
            </div>
          </div>

          {/* 3. Success */}
          <div className="relative group">
            <button
              onClick={() => setActiveState("success")}
              className={`p-2 rounded-xl transition cursor-pointer flex items-center justify-center ${
                activeState === "success"
                  ? "bg-[#6d3807] text-[#ffb782] shadow-sm ring-2 ring-[#ffb782]/40"
                  : "text-[#d8c2b6] hover:bg-[#362f2a] hover:text-white"
              }`}
            >
              <CheckCircle2 className="w-5 h-5" />
            </button>
            <div className="absolute right-full mr-3 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-xl bg-[#211a16] text-[#fff8f5] border border-[#52443a] text-xs font-semibold whitespace-nowrap shadow-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
              3. Success View (Duyệt dự thảo)
            </div>
          </div>

          {/* 4. Error */}
          <div className="relative group">
            <button
              onClick={() => setActiveState("error")}
              className={`p-2 rounded-xl transition cursor-pointer flex items-center justify-center ${
                activeState === "error"
                  ? "bg-[#ba1a1a] text-white shadow-sm ring-2 ring-rose-400"
                  : "text-[#d8c2b6] hover:bg-[#362f2a] hover:text-white"
              }`}
            >
              <AlertTriangle className="w-5 h-5" />
            </button>
            <div className="absolute right-full mr-3 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-xl bg-[#211a16] text-[#fff8f5] border border-[#52443a] text-xs font-semibold whitespace-nowrap shadow-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
              4. Error State (Cảnh báo lỗi tệp)
            </div>
          </div>

          <div className="w-6 h-px bg-[#362f2a]" />

          {/* Toggle Master Shell (Sidebar & Header) */}
          <div className="relative group">
            <button
              onClick={() => setWithShell(!withShell)}
              className={`p-2 rounded-xl transition cursor-pointer flex items-center justify-center ${
                withShell ? "text-[#ffb782] bg-[#362f2a]" : "text-[#857469] hover:bg-[#362f2a] hover:text-white"
              }`}
            >
              <Layout className="w-5 h-5" />
            </button>
            <div className="absolute right-full mr-3 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-xl bg-[#211a16] text-[#fff8f5] border border-[#52443a] text-xs font-semibold whitespace-nowrap shadow-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
              {withShell ? "Đang bật Master Shell (Click để tắt)" : "Đang tắt Master Shell (Click để bật)"}
            </div>
          </div>

          <div className="w-6 h-px bg-[#362f2a]" />

          {/* Viewport Icons */}
          {/* Desktop */}
          <div className="relative group">
            <button
              onClick={() => setViewport("desktop")}
              className={`p-2 rounded-xl transition cursor-pointer flex items-center justify-center ${
                viewport === "desktop" ? "bg-[#6d3807] text-[#ffb782]" : "text-[#857469] hover:bg-[#362f2a] hover:text-white"
              }`}
            >
              <Monitor className="w-4 h-4" />
            </button>
            <div className="absolute right-full mr-3 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-xl bg-[#211a16] text-[#fff8f5] border border-[#52443a] text-xs font-semibold whitespace-nowrap shadow-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
              Desktop (100%)
            </div>
          </div>

          {/* Laptop */}
          <div className="relative group">
            <button
              onClick={() => setViewport("laptop")}
              className={`p-2 rounded-xl transition cursor-pointer flex items-center justify-center ${
                viewport === "laptop" ? "bg-[#6d3807] text-[#ffb782]" : "text-[#857469] hover:bg-[#362f2a] hover:text-white"
              }`}
            >
              <Laptop className="w-4 h-4" />
            </button>
            <div className="absolute right-full mr-3 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-xl bg-[#211a16] text-[#fff8f5] border border-[#52443a] text-xs font-semibold whitespace-nowrap shadow-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
              Laptop (1280px)
            </div>
          </div>

          {/* Tablet */}
          <div className="relative group">
            <button
              onClick={() => setViewport("tablet")}
              className={`p-2 rounded-xl transition cursor-pointer flex items-center justify-center ${
                viewport === "tablet" ? "bg-[#6d3807] text-[#ffb782]" : "text-[#857469] hover:bg-[#362f2a] hover:text-white"
              }`}
            >
              <Tablet className="w-4 h-4" />
            </button>
            <div className="absolute right-full mr-3 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-xl bg-[#211a16] text-[#fff8f5] border border-[#52443a] text-xs font-semibold whitespace-nowrap shadow-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
              Tablet (768px)
            </div>
          </div>

          {/* Mobile */}
          <div className="relative group">
            <button
              onClick={() => setViewport("mobile")}
              className={`p-2 rounded-xl transition cursor-pointer flex items-center justify-center ${
                viewport === "mobile" ? "bg-[#6d3807] text-[#ffb782]" : "text-[#857469] hover:bg-[#362f2a] hover:text-white"
              }`}
            >
              <Smartphone className="w-4 h-4" />
            </button>
            <div className="absolute right-full mr-3 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-xl bg-[#211a16] text-[#fff8f5] border border-[#52443a] text-xs font-semibold whitespace-nowrap shadow-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
              Mobile (390px)
            </div>
          </div>
        </aside>
      )}

      {/* ========================================================================= */}
      {/* CANVAS WORKSPACE AREA (FULL-SCREEN, UNOBSTRUCTED)                         */}
      {/* ========================================================================= */}
      <main className="flex-1 flex justify-center items-start overflow-x-auto w-full">
        <div
          className={`${getViewportWidth()} transition-all duration-300 ${
            viewport !== "desktop" ? "border-2 border-dashed border-[#857469]/50 p-2 rounded-3xl bg-white shadow-xl my-6" : ""
          }`}
        >
          {withShell ? (
            /* ===================================================================== */
            /* MOCKED MASTER SHELL (EDUTEST TEACHER PORTAL)                          */
            /* ===================================================================== */
            <div className="min-h-screen flex bg-[#fff8f5] w-full">
              {/* Teacher SideNav (Mocked) */}
              <aside className="w-64 bg-[#fff8f5] border-r border-[#d8c2b6] p-4 hidden md:flex flex-col shrink-0 select-none">
                <div className="px-3 py-4 mb-4 flex flex-col items-center border-b border-[#ede0d9]">
                  <div className="h-12 w-12 rounded-full mb-2 bg-[#785841] text-white flex items-center justify-center font-bold text-lg font-mono">
                    TP
                  </div>
                  <h2 className="text-base font-bold text-[#6d3807]">Teacher Portal</h2>
                  <p className="text-[11px] text-[#52443a] font-medium">Academic Management</p>
                </div>

                <div className="space-y-1 text-xs font-semibold">
                  <div className="flex items-center px-3 py-2.5 rounded-xl text-[#52443a] hover:bg-[#f9ebe4]">
                    Quản Lý Lớp Học
                  </div>
                  <div className="flex items-center px-3 py-2.5 rounded-xl text-[#52443a] hover:bg-[#f9ebe4]">
                    Quản Lý Khóa Học
                  </div>
                  <div className="flex items-center px-3 py-2.5 rounded-xl text-[#6d3807] bg-[#f9ebe4] font-bold">
                    Soạn & Tạo Đề Thi
                  </div>
                  <div className="flex items-center px-3 py-2.5 rounded-xl text-[#52443a] hover:bg-[#f9ebe4]">
                    Quản Lý Flashcards
                  </div>
                  <div className="flex items-center px-3 py-2.5 rounded-xl text-[#52443a] hover:bg-[#f9ebe4]">
                    Tạo Acc Học Sinh
                  </div>
                  <div className="flex items-center px-3 py-2.5 rounded-xl text-[#52443a] hover:bg-[#f9ebe4]">
                    Mua Slot Tài Khoản
                  </div>
                  <div className="flex items-center px-3 py-2.5 rounded-xl text-[#52443a] hover:bg-[#f9ebe4]">
                    Duyệt Điểm AI
                  </div>
                </div>

                <div className="mt-auto pt-4 border-t border-[#ede0d9] text-[11px] text-[#857469]">
                  Master Shell: <strong className="text-emerald-700">Sync 100% ✓</strong>
                </div>
              </aside>

              {/* Main Content Pane */}
              <div className="flex-1 flex flex-col min-w-0 bg-[#f8f7f6]">
                {/* Header */}
                <header className="h-16 bg-white border-b border-[#d8c2b6] px-6 flex items-center justify-between shrink-0">
                  <div className="font-bold text-sm md:text-base text-[#6d3807]">
                    EduTest Teacher Portal
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs bg-[#fff1ea] text-[#6d3807] border border-[#ffb782] px-2.5 py-1 rounded-full font-bold">
                      Slot AI: 2,450
                    </span>
                    <div className="w-8 h-8 rounded-full bg-[#785841] text-white flex items-center justify-center font-bold text-xs">
                      T
                    </div>
                  </div>
                </header>

                {/* Sub-view Content */}
                <div className="p-4 md:p-8 flex-1">
                  {ActiveComponent && (
                    <ActiveComponent forcedState={activeState} onStateChange={(st) => setActiveState(st)} />
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* ===================================================================== */
            /* PURE COMPONENT CANVAS                                                 */
            /* ===================================================================== */
            <div className="p-4 md:p-8 bg-[#f8f7f6] rounded-2xl border border-[#d8c2b6] shadow-xs my-6">
              {ActiveComponent && (
                <ActiveComponent forcedState={activeState} onStateChange={(st) => setActiveState(st)} />
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
