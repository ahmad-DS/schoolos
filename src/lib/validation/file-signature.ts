/**
 * Server-side file checks: never trust the browser's file name or MIME type.
 * Detects the real type from magic bytes.
 */
export type DetectedType = "pdf" | "png" | "jpeg" | "webp" | "zip" | "text" | "unknown";

export function detectFileType(bytes: Uint8Array): DetectedType {
  const at = (i: number, ...values: number[]) => values.every((v, j) => bytes[i + j] === v);
  if (at(0, 0x25, 0x50, 0x44, 0x46, 0x2d)) return "pdf"; // %PDF-
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "png";
  if (at(0, 0xff, 0xd8, 0xff)) return "jpeg";
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return "webp"; // RIFF....WEBP
  if (at(0, 0x50, 0x4b, 0x03, 0x04)) return "zip"; // XLSX is a zip container
  if (isUtf8Text(bytes)) return "text";
  return "unknown";
}

function isUtf8Text(bytes: Uint8Array): boolean {
  if (bytes.length === 0) return false;
  const sample = bytes.subarray(0, Math.min(bytes.length, 64 * 1024));
  if (sample.includes(0)) return false;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(sample.length === bytes.length ? sample : trimPartialUtf8(sample));
    return true;
  } catch {
    return false;
  }
}

/** Drop a trailing incomplete multi-byte sequence from a truncated sample. */
function trimPartialUtf8(b: Uint8Array): Uint8Array {
  const end = b.length;
  for (let i = 1; i <= 3 && end - i >= 0; i++) {
    const byte = b[end - i]!;
    if ((byte & 0xc0) === 0xc0) return b.subarray(0, end - i);
    if ((byte & 0x80) === 0) break;
  }
  return b;
}

export const UPLOAD_RULES = {
  photo: { maxBytes: 5 * 1024 * 1024, types: ["jpeg", "png", "webp"] as const },
  document: { maxBytes: 5 * 1024 * 1024, types: ["pdf", "jpeg", "png"] as const },
} as const;

export const EXTENSION_FOR: Record<"pdf" | "png" | "jpeg" | "webp", string> = { pdf: "pdf", png: "png", jpeg: "jpg", webp: "webp" };
export const MIME_FOR: Record<"pdf" | "png" | "jpeg" | "webp", string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

export type UploadKind = keyof typeof UPLOAD_RULES;

/** Validate an uploaded file. Returns the detected type or a specific error message. */
export async function checkUpload(
  file: File,
  kind: UploadKind,
): Promise<{ ok: true; type: "pdf" | "png" | "jpeg" | "webp"; bytes: Uint8Array } | { ok: false; error: string }> {
  const rule = UPLOAD_RULES[kind];
  if (file.size === 0) return { ok: false, error: "The file is empty." };
  if (file.size > rule.maxBytes) {
    return { ok: false, error: `The file is ${(file.size / 1024 / 1024).toFixed(1)} MB; the limit is ${rule.maxBytes / 1024 / 1024} MB.` };
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectFileType(bytes);
  if (!(rule.types as readonly string[]).includes(type)) {
    const allowed = rule.types.map((t) => t.toUpperCase().replace("JPEG", "JPG")).join(", ");
    return { ok: false, error: `This file isn't a valid ${allowed} file. Its contents don't match an allowed type.` };
  }
  return { ok: true, type: type as "pdf" | "png" | "jpeg" | "webp", bytes };
}
