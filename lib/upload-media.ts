import type { MediaKind } from "@/lib/media-storage";

/** Upload a lesson media file to the server's media folder; returns its /media/... URL. */
export async function uploadMediaFile(file: File, kind: MediaKind): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("kind", kind);

  const res = await fetch("/api/upload", { method: "POST", body: formData });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success || !data.url) {
    throw new Error(data.error || `Tải file thất bại (HTTP ${res.status}).`);
  }
  return data.url;
}
