import path from "path";

// Media files (lesson images/audio, teacher uploads) live on the server's disk, outside the image.
// Production mounts the host folder at /app/public/media (see docker-compose.yml); MEDIA_DIR overrides.
export const MEDIA_URL_PREFIX = "/media";

export type MediaKind = "image" | "audio";

const MB = 1024 * 1024;

// No SVG/HTML: files are served from our own origin, so scriptable formats would allow XSS.
export const UPLOAD_RULES: Record<MediaKind, { maxBytes: number; extensions: string[] }> = {
  image: { maxBytes: 10 * MB, extensions: ["jpg", "jpeg", "png", "gif", "webp"] },
  audio: { maxBytes: 30 * MB, extensions: ["mp3", "wav", "m4a", "ogg", "webm"] },
};

export const MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  ogg: "audio/ogg",
  webm: "audio/webm",
};

// turbopackIgnore: runtime-only paths; without it the build traces the whole project into standalone output.
export function getMediaRoot(): string {
  return path.resolve(
    /*turbopackIgnore: true*/ process.env.MEDIA_DIR || path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "media")
  );
}

/** Resolve a path relative to the media root; null if it escapes the root. */
export function resolveMediaPath(relativePath: string): string | null {
  const root = getMediaRoot();
  const full = path.resolve(/*turbopackIgnore: true*/ root, relativePath);
  return full.startsWith(root + path.sep) ? full : null;
}

export function fileExtension(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  return dot === -1 ? "" : fileName.slice(dot + 1).toLowerCase();
}
