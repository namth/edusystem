import { promises as fs, createReadStream } from "fs";
import { Readable } from "stream";
import { MIME_BY_EXT, fileExtension, resolveMediaPath } from "@/lib/media-storage";

// Serves files from the media folder at request time. Next.js only serves public/ files that existed
// when the server started, so files uploaded afterwards are served here (with Range for audio seeking).
export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path: segments } = await params;
  const fullPath = resolveMediaPath(segments.map(decodeURIComponent).join("/"));
  const contentType = MIME_BY_EXT[fileExtension(segments[segments.length - 1] || "")];
  if (!fullPath || !contentType) {
    return new Response("Not found", { status: 404 });
  }

  let size: number;
  try {
    const stat = await fs.stat(fullPath);
    if (!stat.isFile()) return new Response("Not found", { status: 404 });
    size = stat.size;
  } catch {
    return new Response("Not found", { status: 404 });
  }

  const headers: Record<string, string> = {
    "Content-Type": contentType,
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
  };

  const range = req.headers.get("range")?.match(/^bytes=(\d*)-(\d*)$/);
  if (range && (range[1] || range[2])) {
    let start = range[1] ? parseInt(range[1], 10) : size - parseInt(range[2], 10);
    let end = range[1] && range[2] ? parseInt(range[2], 10) : size - 1;
    start = Math.max(0, start);
    end = Math.min(end, size - 1);
    if (start > end) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    }
    const stream = Readable.toWeb(createReadStream(fullPath, { start, end })) as ReadableStream;
    return new Response(stream, {
      status: 206,
      headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) },
    });
  }

  const stream = Readable.toWeb(createReadStream(fullPath)) as ReadableStream;
  return new Response(stream, { headers: { ...headers, "Content-Length": String(size) } });
}
