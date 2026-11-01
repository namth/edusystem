import { NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import { getAuthenticatedUserFromCookie } from "@/lib/auth";
import { MEDIA_URL_PREFIX, MediaKind, UPLOAD_RULES, fileExtension, resolveMediaPath } from "@/lib/media-storage";

// Teacher/admin upload of lesson media (flashcard images, listening audio, editor images).
// Files are written to the media folder on the server disk and served back via /media/...
export async function POST(req: Request) {
  try {
    const authUser = await getAuthenticatedUserFromCookie();
    if (!authUser) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
    if (authUser.role !== "TEACHER" && authUser.role !== "ADMIN") {
      return NextResponse.json({ success: false, error: "Chỉ giáo viên hoặc quản trị viên được tải file lên." }, { status: 403 });
    }

    const formData = await req.formData();
    const file = formData.get("file");
    const kind = formData.get("kind") as MediaKind;

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ success: false, error: "Không có file để tải lên." }, { status: 400 });
    }
    const rules = UPLOAD_RULES[kind];
    if (!rules) {
      return NextResponse.json({ success: false, error: "Loại file không hợp lệ (image/audio)." }, { status: 400 });
    }

    const ext = fileExtension(file.name);
    if (!rules.extensions.includes(ext)) {
      return NextResponse.json(
        { success: false, error: `Chỉ nhận file ${rules.extensions.join(", ")}.` },
        { status: 400 }
      );
    }
    if (file.size > rules.maxBytes) {
      return NextResponse.json(
        { success: false, error: `File vượt quá ${Math.round(rules.maxBytes / 1024 / 1024)} MB.` },
        { status: 413 }
      );
    }

    const now = new Date();
    const month = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}`;
    const owner = authUser.userId.replace(/[^A-Za-z0-9_-]/g, "_");
    const fileName = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
    const relativePath = `uploads/${month}/${owner}/${fileName}`;

    const fullPath = resolveMediaPath(relativePath);
    if (!fullPath) {
      return NextResponse.json({ success: false, error: "Đường dẫn lưu file không hợp lệ." }, { status: 400 });
    }

    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, Buffer.from(await file.arrayBuffer()));

    return NextResponse.json({ success: true, url: `${MEDIA_URL_PREFIX}/${relativePath}` });
  } catch (err) {
    console.error("API /api/upload POST Error:", err);
    const message = err instanceof Error ? err.message : "Lỗi lưu file.";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
