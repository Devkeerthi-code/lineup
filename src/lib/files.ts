export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

export type UploadKind = "IMAGE" | "PDF";

const SIGNATURES: { mime: string; kind: UploadKind; bytes: number[] }[] = [
  { mime: "image/jpeg", kind: "IMAGE", bytes: [0xff, 0xd8, 0xff] },
  { mime: "image/png", kind: "IMAGE", bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { mime: "application/pdf", kind: "PDF", bytes: [0x25, 0x50, 0x44, 0x46, 0x2d] },
];

/** Identifies a file by its first bytes, not by the name or the browser's claim. */
export function sniffFile(bytes: Uint8Array): { mime: string; kind: UploadKind } | null {
  for (const sig of SIGNATURES) {
    if (sig.bytes.every((b, i) => bytes[i] === b)) return { mime: sig.mime, kind: sig.kind };
  }
  return null;
}

export function safeFileName(name: string): string {
  return name.replace(/[^\w.\- ]+/g, "_").slice(0, 120) || "upload";
}
