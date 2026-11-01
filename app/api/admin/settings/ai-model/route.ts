import { NextResponse } from "next/server";
import { getAuthenticatedUserFromCookie } from "@/lib/auth";
import { getAiIngestionModelConfig, updateAiIngestionModelConfig } from "@/lib/ai-model-resolver";

export async function GET() {
  try {
    const authUser = await getAuthenticatedUserFromCookie();
    if (!authUser) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const config = await getAiIngestionModelConfig();
    return NextResponse.json({
      success: true,
      config,
      availableModels: [
        { id: "gemini-2.5-flash", name: "Google Gemini 2.5 Flash (Khuyên dùng - Siêu nhanh, Tiết kiệm)", provider: "google" },
        { id: "gemini-2.5-pro", name: "Google Gemini 2.5 Pro (Độ chính xác học thuật cao)", provider: "google" },
        { id: "gpt-4o", name: "OpenAI GPT-4o (Vision & Reasoning)", provider: "openai" },
        { id: "gpt-4o-mini", name: "OpenAI GPT-4o Mini (Kinh tế)", provider: "openai" },
      ],
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const authUser = await getAuthenticatedUserFromCookie();
    if (!authUser || authUser.role !== "ADMIN") {
      return NextResponse.json(
        { success: false, error: "Chỉ Quản trị viên (Admin) mới có quyền thay đổi mô hình AI hệ thống." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { model, provider = "google", temperature = 0.1, max_tokens = 8192 } = body;

    if (!model) {
      return NextResponse.json({ success: false, error: "Thiếu tên mô hình AI." }, { status: 400 });
    }

    const updated = await updateAiIngestionModelConfig(
      { model, provider, temperature, max_tokens },
      authUser.userId
    );

    return NextResponse.json({
      success: true,
      message: `Đã cập nhật mô hình AI bóc tách sang: ${model}`,
      config: updated,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
