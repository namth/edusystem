"use client";

import React, { useState, useEffect } from "react";
import AdminLayout from "@/components/AdminLayout";
import {
  Sparkles,
  Cpu,
  Save,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Sliders,
  ShieldCheck,
  Zap,
  Info,
  Server,
  Database,
  Layers,
  Trash2,
  Play,
  Activity,
  Clock,
  ArrowRight
} from "lucide-react";

interface ModelOption {
  id: string;
  name: string;
  provider: "google" | "openai" | "portkey";
  desc: string;
  badge?: string;
}

const PRESET_MODELS: ModelOption[] = [
  {
    id: "gemini-2.5-flash",
    name: "Google Gemini 2.5 Flash",
    provider: "google",
    desc: "Mô hình Multimodal Vision siêu nhanh, tiết kiệm chi phí, hỗ trợ context window lên tới 1 triệu tokens.",
    badge: "Khuyên dùng (Mặc định)",
  },
  {
    id: "gemini-2.5-pro",
    name: "Google Gemini 2.5 Pro",
    provider: "google",
    desc: "Mô hình cao cấp với khả năng suy luận sâu và trích xuất tài liệu học thuật phức tạp với độ chính xác cao nhất.",
    badge: "Độ chính xác cao",
  },
  {
    id: "gpt-4o",
    name: "OpenAI GPT-4o (Omni)",
    provider: "openai",
    desc: "Mô hình đa phương thức hàng đầu của OpenAI, phân tích hình ảnh và bài thi tiếng Anh cực kỳ chuẩn mực.",
  },
  {
    id: "gpt-4o-mini",
    name: "OpenAI GPT-4o Mini",
    provider: "openai",
    desc: "Phiên bản tinh gọn, phản hồi nhanh chóng và tối ưu ngân sách.",
  },
];

export default function AdminSettingsPage() {
  const [activeTab, setActiveTab] = useState<"ai-model" | "data-integrity">("ai-model");

  // Tab 1: AI Model Settings State
  const [selectedModel, setSelectedModel] = useState("gemini-2.5-flash");
  const [selectedProvider, setSelectedProvider] = useState<"google" | "openai" | "portkey">("google");
  const [temperature, setTemperature] = useState(0.1);
  const [maxTokens, setMaxTokens] = useState(8192);
  const [isLoadingAiConfig, setIsLoadingAiConfig] = useState(true);
  const [isSavingAiConfig, setIsSavingAiConfig] = useState(false);
  const [aiStatusMessage, setAiStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Tab 2: Data Reconciliation State (FEAT-010)
  const [integrityData, setIntegrityData] = useState<any | null>(null);
  const [isLoadingIntegrity, setIsLoadingIntegrity] = useState(false);
  const [isExecutingSync, setIsExecutingSync] = useState(false);
  const [syncStatusMessage, setSyncStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Load AI Config
  const loadAiConfig = async () => {
    setIsLoadingAiConfig(true);
    setAiStatusMessage(null);
    try {
      const res = await fetch("/api/admin/settings/ai-model");
      const data = await res.json();
      if (data.success && data.config) {
        setSelectedModel(data.config.model || "gemini-2.5-flash");
        setSelectedProvider(data.config.provider || "google");
        setTemperature(data.config.temperature ?? 0.1);
        setMaxTokens(data.config.max_tokens ?? 8192);
      }
    } catch (err: any) {
      console.warn("Load config error:", err);
    } finally {
      setIsLoadingAiConfig(false);
    }
  };

  // Load Data Integrity Report
  const loadIntegrityReport = async () => {
    setIsLoadingIntegrity(true);
    setSyncStatusMessage(null);
    try {
      const res = await fetch("/api/admin/reconcile-graph");
      const data = await res.json();
      if (data.success) {
        setIntegrityData(data);
      } else {
        setSyncStatusMessage({ type: "error", text: data.error || "Không thể tải báo cáo đối soát." });
      }
    } catch (err: any) {
      setSyncStatusMessage({ type: "error", text: err.message || "Lỗi kết nối tới máy chủ đối soát." });
    } finally {
      setIsLoadingIntegrity(false);
    }
  };

  useEffect(() => {
    loadAiConfig();
  }, []);

  useEffect(() => {
    if (activeTab === "data-integrity") {
      loadIntegrityReport();
    }
  }, [activeTab]);

  const handleSelectModel = (preset: ModelOption) => {
    setSelectedModel(preset.id);
    setSelectedProvider(preset.provider);
  };

  const handleSaveAiConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingAiConfig(true);
    setAiStatusMessage(null);

    try {
      const res = await fetch("/api/admin/settings/ai-model", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: selectedModel,
          provider: selectedProvider,
          temperature,
          max_tokens: maxTokens,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Không thể cập nhật cấu hình.");
      }

      setAiStatusMessage({
        type: "success",
        text: `Đã cập nhật thành công mô hình AI sang "${selectedModel}". Các yêu cầu bóc tách tiếp theo của giáo viên sẽ áp dụng ngay lập tức mà không cần khởi động lại máy chủ!`,
      });
    } catch (err: any) {
      setAiStatusMessage({
        type: "error",
        text: err.message || "Đã xảy ra lỗi khi lưu cấu hình.",
      });
    } finally {
      setIsSavingAiConfig(false);
    }
  };

  // Execute Sync or Purge
  const handleExecuteSync = async (action: "AUDIT" | "FULL_SYNC" | "PURGE_ORPHANS") => {
    setIsExecutingSync(true);
    setSyncStatusMessage(null);
    try {
      const res = await fetch("/api/admin/reconcile-graph", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Quá trình thực thi đối soát thất bại.");
      }

      setSyncStatusMessage({
        type: "success",
        text: data.message || "Thao tác đối soát hoàn tất thành công!",
      });
      // Refresh report
      await loadIntegrityReport();
    } catch (err: any) {
      setSyncStatusMessage({
        type: "error",
        text: err.message || "Lỗi thực thi đối soát CSDL.",
      });
    } finally {
      setIsExecutingSync(false);
    }
  };

  return (
    <AdminLayout>
      <div className="max-w-5xl mx-auto space-y-6 font-sans text-[#211a16]">
        {/* Navigation Tabs Header */}
        <div className="bg-white border border-[#d8c2b6] rounded-2xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-[#004d5e] uppercase tracking-wider mb-1">
              <Cpu className="w-4 h-4 text-[#004d5e]" />
              <span>Quản Trị Hệ Thống • System Settings & Data Integrity</span>
            </div>
            <h1 className="text-2xl font-bold text-[#6d3807] tracking-tight">
              Cấu Hình &amp; Toàn Vẹn Hệ Thống
            </h1>
            <p className="text-xs md:text-sm text-[#52443a] mt-1">
              Quản trị mô hình AI bóc tách đề thi và giám sát đối soát dữ liệu 2 chiều giữa PostgreSQL và Neo4j.
            </p>
          </div>

          {/* Tab Switcher Pills */}
          <div className="flex items-center bg-[#f8f7f6] p-1.5 rounded-2xl border border-[#d8c2b6] self-start md:self-auto">
            <button
              onClick={() => setActiveTab("ai-model")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === "ai-model"
                  ? "bg-[#6d3807] text-white shadow-xs"
                  : "text-[#52443a] hover:text-[#211a16] hover:bg-[#fff1ea]"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Mô Hình AI Bóc Tách</span>
            </button>
            <button
              onClick={() => setActiveTab("data-integrity")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === "data-integrity"
                  ? "bg-[#6d3807] text-white shadow-xs"
                  : "text-[#52443a] hover:text-[#211a16] hover:bg-[#fff1ea]"
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span>Toàn Vẹn CSDL &amp; Đồ Thị</span>
            </button>
          </div>
        </div>

        {/* ======================================================== */}
        {/* TAB 1: AI MODEL CONFIGURATION (FEAT-009)                  */}
        {/* ======================================================== */}
        {activeTab === "ai-model" && (
          <div className="space-y-6">
            {/* Feedback Messages */}
            {aiStatusMessage && (
              <div
                className={`p-4 rounded-2xl text-xs flex items-start gap-3 border ${
                  aiStatusMessage.type === "success"
                    ? "bg-emerald-50 text-emerald-900 border-emerald-200"
                    : "bg-rose-50 text-rose-900 border-rose-200"
                }`}
              >
                {aiStatusMessage.type === "success" ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                )}
                <div className="font-medium leading-relaxed">{aiStatusMessage.text}</div>
              </div>
            )}

            <form onSubmit={handleSaveAiConfig} className="space-y-6">
              {/* Preset Models Grid */}
              <div className="bg-white border border-[#d8c2b6] rounded-2xl p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-[#d8c2b6]/60 pb-3">
                  <div>
                    <h2 className="text-base font-bold text-[#211a16] flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#6d3807]" />
                      <span>Chọn Mô Hình AI Xử Lý Mặc Định</span>
                    </h2>
                    <p className="text-xs text-[#52443a] mt-0.5">
                      Mô hình được áp dụng trực tiếp cho Dual-Engine Ingestion (Mammoth + Multimodal Vision).
                    </p>
                  </div>
                  <span className="text-[11px] font-mono font-bold bg-[#fff1ea] text-[#6d3807] border border-[#ffb782] px-2.5 py-1 rounded-lg">
                    Đang chọn: {selectedModel}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  {PRESET_MODELS.map((preset) => {
                    const isSelected = selectedModel === preset.id;
                    return (
                      <div
                        key={preset.id}
                        onClick={() => handleSelectModel(preset)}
                        className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between space-y-3 ${
                          isSelected
                            ? "border-[#6d3807] bg-[#fff8f5] shadow-xs"
                            : "border-[#d8c2b6]/60 bg-white hover:border-[#6d3807]/40 hover:bg-[#fffbf9]"
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-sm text-[#211a16] flex items-center gap-2">
                              {preset.name}
                            </span>
                            {preset.badge && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                                {preset.badge}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-mono text-[#004d5e] font-semibold block">
                            Provider: {preset.provider.toUpperCase()}
                          </span>
                          <p className="text-xs text-[#52443a] leading-relaxed pt-1">
                            {preset.desc}
                          </p>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-[#d8c2b6]/40 text-xs">
                          <span className="font-mono text-[11px] text-[#857469]">{preset.id}</span>
                          <div className="flex items-center gap-1.5 font-bold text-xs">
                            {isSelected ? (
                              <span className="text-[#6d3807] flex items-center gap-1">
                                <CheckCircle2 className="w-4 h-4 text-[#6d3807]" /> Đang chọn
                              </span>
                            ) : (
                              <span className="text-[#857469]">Nhấp để chọn</span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Advanced Hyperparameters Box */}
              <div className="bg-white border border-[#d8c2b6] rounded-2xl p-6 shadow-xs space-y-4">
                <h3 className="text-sm font-bold text-[#211a16] flex items-center gap-2 border-b border-[#d8c2b6]/60 pb-3">
                  <Sliders className="w-4 h-4 text-[#6d3807]" />
                  <span>Siêu Tham Số Điều Khiển (Hyperparameters)</span>
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-1">
                  {/* Temperature */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-[#211a16]">
                      <span>Temperature (Độ ngẫu nhiên):</span>
                      <span className="font-mono text-[#6d3807]">{temperature}</span>
                    </div>
                    <input
                      type="range"
                      min="0.0"
                      max="1.0"
                      step="0.05"
                      value={temperature}
                      onChange={(e) => setTemperature(parseFloat(e.target.value))}
                      className="w-full accent-[#6d3807] cursor-pointer"
                    />
                    <p className="text-[11px] text-[#52443a]">
                      Khuyên dùng giá trị thấp (0.0 - 0.2) để việc bóc tách đề thi chính xác 100%, không bị bịa đặt nội dung.
                    </p>
                  </div>

                  {/* Max Tokens */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-[#211a16]">
                      <span>Max Output Tokens:</span>
                      <span className="font-mono text-[#6d3807]">{maxTokens}</span>
                    </div>
                    <input
                      type="number"
                      min="1024"
                      max="16384"
                      step="512"
                      value={maxTokens}
                      onChange={(e) => setMaxTokens(parseInt(e.target.value) || 8192)}
                      className="w-full p-2.5 rounded-xl border border-[#d8c2b6] bg-[#f8f7f6] text-xs font-semibold focus:outline-none focus:border-[#6d3807]"
                    />
                    <p className="text-[11px] text-[#52443a]">
                      8192 tokens đủ để xuất 40 - 50 câu hỏi IELTS kèm 3 bài đọc trong 1 lần gọi duy nhất.
                    </p>
                  </div>
                </div>
              </div>

              {/* Submit Button */}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="submit"
                  disabled={isSavingAiConfig}
                  className="px-6 py-3 bg-[#6d3807] hover:bg-[#8a4f1e] text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isSavingAiConfig ? (
                    <RefreshCw className="w-4 h-4 animate-spin text-white" />
                  ) : (
                    <Save className="w-4 h-4 text-[#ffb782]" />
                  )}
                  <span>Lưu Cấu Hình Mô Hình AI</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 2: DATA INTEGRITY & NEO4J RECONCILIATION (FEAT-010)   */}
        {/* ======================================================== */}
        {activeTab === "data-integrity" && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* Feedback Messages */}
            {syncStatusMessage && (
              <div
                className={`p-4 rounded-2xl text-xs flex items-start gap-3 border ${
                  syncStatusMessage.type === "success"
                    ? "bg-emerald-50 text-emerald-900 border-emerald-200"
                    : "bg-rose-50 text-rose-900 border-rose-200"
                }`}
              >
                {syncStatusMessage.type === "success" ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                )}
                <div className="font-medium leading-relaxed">{syncStatusMessage.text}</div>
              </div>
            )}

            {/* Service Health Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* PostgreSQL Status */}
              <div className="p-4 bg-white rounded-2xl border border-[#d8c2b6] shadow-xs flex items-center justify-between">
                <div className="space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#857469] flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5 text-[#004d5e]" /> PostgreSQL (SSOT)
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-[#211a16]">
                      {integrityData?.health?.postgres?.status === "CONNECTED" ? "🟢 Hoạt Động" : "🔴 Mất Kết Nối"}
                    </span>
                    {integrityData?.health?.postgres?.latencyMs !== undefined && (
                      <span className="text-[11px] font-mono text-[#857469]">
                        ({integrityData.health.postgres.latencyMs}ms)
                      </span>
                    )}
                  </div>
                </div>
                <span className="px-2.5 py-1 bg-[#f0f9ff] text-[#0369a1] border border-[#bae6fd] text-[10px] font-bold rounded-lg font-mono">
                  12 Bảng Chuẩn
                </span>
              </div>

              {/* Neo4j Status */}
              <div className="p-4 bg-white rounded-2xl border border-[#d8c2b6] shadow-xs flex items-center justify-between">
                <div className="space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#857469] flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[#6d3807]" /> Neo4j Graph DB
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-[#211a16]">
                      {integrityData?.health?.neo4j?.status === "CONNECTED" ? "🟢 Hoạt Động" : "🔴 Mất Kết Nối"}
                    </span>
                    {integrityData?.health?.neo4j?.latencyMs !== undefined && (
                      <span className="text-[11px] font-mono text-[#857469]">
                        ({integrityData.health.neo4j.latencyMs}ms)
                      </span>
                    )}
                  </div>
                </div>
                <span className="px-2.5 py-1 bg-[#fff8f5] text-[#6d3807] border border-[#ffb782] text-[10px] font-bold rounded-lg font-mono">
                  Graph Engine
                </span>
              </div>

              {/* Redis Streams Queue Status */}
              <div className="p-4 bg-white rounded-2xl border border-[#d8c2b6] shadow-xs flex items-center justify-between">
                <div className="space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#857469] flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-amber-600" /> Redis Event Queue
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-[#211a16]">
                      {integrityData?.health?.redis?.status === "ACTIVE" ? "⚡ Đang Xử Lý" : "⚪ Offline"}
                    </span>
                    {integrityData?.health?.redis?.latencyMs !== undefined && (
                      <span className="text-[11px] font-mono text-[#857469]">
                        ({integrityData.health.redis.latencyMs}ms)
                      </span>
                    )}
                  </div>
                </div>
                <span className="px-2.5 py-1 bg-[#fefce8] text-[#a16207] border border-[#fef08a] text-[10px] font-bold rounded-lg font-mono">
                  Stream Sync
                </span>
              </div>
            </div>

            {/* Discrepancy Matrix Card */}
            <div className="bg-white border border-[#d8c2b6] rounded-2xl p-6 shadow-xs space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#d8c2b6]/60 pb-4">
                <div>
                  <h2 className="text-base font-bold text-[#211a16] flex items-center gap-2">
                    <Activity className="w-4 h-4 text-[#6d3807]" />
                    <span>Ma Trận Đối Soát Số Lượng Bản Ghi (Discrepancy Matrix)</span>
                  </h2>
                  <p className="text-xs text-[#52443a] mt-0.5">
                    So sánh đối soát trực tiếp giữa Nguồn Chân Lý PostgreSQL (SSOT) và Đồ thị quan hệ Neo4j.
                  </p>
                </div>

                <button
                  onClick={loadIntegrityReport}
                  disabled={isLoadingIntegrity}
                  className="px-3.5 py-2 bg-[#fff1ea] hover:bg-[#ffdcc5] text-[#6d3807] border border-[#ffb782] rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer self-start md:self-auto"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingIntegrity ? "animate-spin" : ""}`} />
                  <span>Quét Lại Số Liệu</span>
                </button>
              </div>

              {/* Table Matrix */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#d8c2b6]/60 text-[#857469] font-bold uppercase tracking-wider text-[11px]">
                      <th className="py-3 px-4">Thực Thể Cốt Lõi</th>
                      <th className="py-3 px-4">PostgreSQL (SSOT)</th>
                      <th className="py-3 px-4">Neo4j Graph</th>
                      <th className="py-3 px-4">Chênh Lệch</th>
                      <th className="py-3 px-4">Trạng Thái Toàn Vẹn</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d8c2b6]/40 font-medium">
                    {/* Courses */}
                    <tr className="hover:bg-[#fff8f5]/40 transition">
                      <td className="py-3.5 px-4 font-bold text-[#211a16] flex items-center gap-2">
                        <span>Khóa Học &amp; Cây Lộ Trình</span>
                        <span className="text-[10px] font-mono text-[#857469]">(Course)</span>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-[#004d5e]">
                        {integrityData?.metrics?.courses?.postgres ?? "—"}
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-[#6d3807]">
                        {integrityData?.metrics?.courses?.neo4j ?? "—"}
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold">
                        {integrityData?.metrics?.courses?.discrepancy === 0 ? (
                          <span className="text-emerald-700">0</span>
                        ) : integrityData?.metrics?.courses?.discrepancy < 0 ? (
                          <span className="text-rose-600">{integrityData.metrics.courses.discrepancy} (Thiếu)</span>
                        ) : (
                          <span className="text-amber-600">+{integrityData?.metrics?.courses?.discrepancy} (Dư)</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        {integrityData?.metrics?.courses?.discrepancy === 0 ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            🟢 Khớp 100%
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold">
                            ⚠️ Bị lệch dữ liệu
                          </span>
                        )}
                      </td>
                    </tr>

                    {/* Classes */}
                    <tr className="hover:bg-[#fff8f5]/40 transition">
                      <td className="py-3.5 px-4 font-bold text-[#211a16] flex items-center gap-2">
                        <span>Lớp Học &amp; Giáo Viên</span>
                        <span className="text-[10px] font-mono text-[#857469]">(Class, MANAGES)</span>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-[#004d5e]">
                        {integrityData?.metrics?.classes?.postgres ?? "—"}
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-[#6d3807]">
                        {integrityData?.metrics?.classes?.neo4j ?? "—"}
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold">
                        {integrityData?.metrics?.classes?.discrepancy === 0 ? (
                          <span className="text-emerald-700">0</span>
                        ) : integrityData?.metrics?.classes?.discrepancy < 0 ? (
                          <span className="text-rose-600">{integrityData.metrics.classes.discrepancy} (Thiếu)</span>
                        ) : (
                          <span className="text-amber-600">+{integrityData?.metrics?.classes?.discrepancy} (Dư)</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        {integrityData?.metrics?.classes?.discrepancy === 0 ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            🟢 Khớp 100%
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold">
                            ⚠️ Bị lệch dữ liệu
                          </span>
                        )}
                      </td>
                    </tr>

                    {/* Exams */}
                    <tr className="hover:bg-[#fff8f5]/40 transition">
                      <td className="py-3.5 px-4 font-bold text-[#211a16] flex items-center gap-2">
                        <span>Kho Đề Thi &amp; Bài Học Lộ Trình</span>
                        <span className="text-[10px] font-mono text-[#857469]">(Exam, HAS_EXAM)</span>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-[#004d5e]">
                        {integrityData?.metrics?.exams?.postgres ?? "—"}
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-[#6d3807]">
                        {integrityData?.metrics?.exams?.neo4j ?? "—"}
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold">
                        {integrityData?.metrics?.exams?.discrepancy === 0 ? (
                          <span className="text-emerald-700">0</span>
                        ) : integrityData?.metrics?.exams?.discrepancy < 0 ? (
                          <span className="text-rose-600">{integrityData.metrics.exams.discrepancy} (Thiếu)</span>
                        ) : (
                          <span className="text-amber-600">+{integrityData?.metrics?.exams?.discrepancy} (Dư)</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        {integrityData?.metrics?.exams?.discrepancy === 0 ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            🟢 Khớp 100%
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold">
                            ⚠️ Bị lệch dữ liệu
                          </span>
                        )}
                      </td>
                    </tr>

                    {/* Students */}
                    <tr className="hover:bg-[#fff8f5]/40 transition">
                      <td className="py-3.5 px-4 font-bold text-[#211a16] flex items-center gap-2">
                        <span>Học Viên &amp; Tuyển Sinh</span>
                        <span className="text-[10px] font-mono text-[#857469]">(Student, ENROLLED_IN)</span>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-[#004d5e]">
                        {integrityData?.metrics?.students?.postgres ?? "—"}
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-[#6d3807]">
                        {integrityData?.metrics?.students?.neo4j ?? "—"}
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold">
                        {integrityData?.metrics?.students?.discrepancy === 0 ? (
                          <span className="text-emerald-700">0</span>
                        ) : (
                          <span className="text-amber-600">{integrityData?.metrics?.students?.discrepancy}</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        {integrityData?.metrics?.students?.discrepancy === 0 ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            🟢 Khớp 100%
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                            ℹ️ Sai lệch danh sách
                          </span>
                        )}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Action Buttons Toolbar */}
              <div className="pt-4 border-t border-[#d8c2b6]/60 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-[#857469] flex items-center gap-1.5 font-medium">
                  <Clock className="w-4 h-4 text-[#6d3807]" />
                  <span>
                    Chạy ngầm tự động lúc <strong>02:00 AM</strong> hàng ngày qua Redis Lock.
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleExecuteSync("AUDIT")}
                    disabled={isExecutingSync || isLoadingIntegrity}
                    className="px-4 py-2.5 bg-white border border-[#d8c2b6] hover:bg-[#fff8f5] text-[#52443a] rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Activity className="w-3.5 h-3.5 text-[#004d5e]" />
                    <span>Kiểm Tra Nhanh (Audit)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleExecuteSync("PURGE_ORPHANS")}
                    disabled={isExecutingSync || isLoadingIntegrity}
                    className="px-4 py-2.5 bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-800 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                    <span>Dọn Node Mồ Côi</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleExecuteSync("FULL_SYNC")}
                    disabled={isExecutingSync || isLoadingIntegrity}
                    className="px-5 py-2.5 bg-[#6d3807] hover:bg-[#8a4f1e] text-white rounded-xl text-xs font-bold shadow-xs transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isExecutingSync ? (
                      <RefreshCw className="w-4 h-4 animate-spin text-white" />
                    ) : (
                      <Play className="w-4 h-4 text-[#ffb782] fill-current" />
                    )}
                    <span>Đồng Bộ &amp; Tự Lành Toàn Diện</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Last Execution Info Card */}
            {integrityData?.lastSyncLog && (
              <div className="bg-[#fff8f5] border border-[#ffb782] rounded-2xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#6d3807]" />
                    <span className="font-bold text-xs uppercase text-[#6d3807]">
                      Lịch Sử Đối Soát Gần Nhất ({integrityData.lastSyncLog.action})
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                      {integrityData.lastSyncLog.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#52443a]">
                    Thời điểm:{" "}
                    <strong>{new Date(integrityData.lastSyncLog.created_at).toLocaleString("vi-VN")}</strong> • Thời lượng:{" "}
                    <strong>{integrityData.lastSyncLog.execution_duration_ms} ms</strong>
                  </p>
                </div>

                <div className="text-xs font-mono text-[#6d3807] bg-white px-3.5 py-2 rounded-xl border border-[#d8c2b6] self-start md:self-auto">
                  Audit ID: {integrityData.lastSyncLog.id.slice(0, 8)}...
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
