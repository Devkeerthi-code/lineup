"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { ExtractionError } from "@/lib/extraction/errors";
import { callGemini, type ExtractionInput } from "@/lib/extraction/gemini";
import { normaliseExtraction } from "@/lib/extraction/normalise";
import { pdfToText } from "@/lib/extraction/pdf";
import { MAX_UPLOAD_BYTES, safeFileName, sniffFile } from "@/lib/files";
import { requireUser } from "@/lib/session";
import { countRecentUsage, trackUsage } from "@/lib/usage";

export type ExtractState = { error: string; sourceId?: string } | null;

const EXTRACTIONS_PER_HOUR = 30;
const textSchema = z.string().trim().min(20, "Paste a bit more of the notice (at least a sentence or two).").max(20_000);

type PreparedSource =
  | { kind: "TEXT"; rawText: string; input: ExtractionInput }
  | { kind: "IMAGE" | "PDF"; bytes: Uint8Array<ArrayBuffer>; mime: string; fileName: string; rawText: string | null; input: ExtractionInput };

async function prepare(formData: FormData): Promise<PreparedSource | { error: string }> {
  const mode = formData.get("mode");
  if (mode === "text") {
    const text = textSchema.safeParse(formData.get("text"));
    if (!text.success) return { error: text.error.issues[0].message };
    return { kind: "TEXT", rawText: text.data, input: { kind: "text", text: text.data } };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a file to upload." };
  if (file.size > MAX_UPLOAD_BYTES) return { error: "That file is over 4 MB. Try a smaller image or a compressed PDF." };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const sniffed = sniffFile(bytes);
  if (!sniffed) return { error: "Only JPG, PNG and PDF files are supported." };
  const base = { bytes, mime: sniffed.mime, fileName: safeFileName(file.name) };

  if (sniffed.kind === "IMAGE") {
    return { kind: "IMAGE", ...base, rawText: null, input: { kind: "file", mimeType: sniffed.mime, bytes } };
  }
  // Text PDFs are cheaper and more accurate as text; scanned ones go to Gemini as a file.
  const text = await pdfToText(bytes);
  return {
    kind: "PDF",
    ...base,
    rawText: text,
    input: text ? { kind: "text", text } : { kind: "file", mimeType: sniffed.mime, bytes },
  };
}

export async function extractEventAction(_prev: ExtractState, formData: FormData): Promise<ExtractState> {
  const user = await requireUser();
  const prepared = await prepare(formData);
  if ("error" in prepared) return { error: prepared.error };

  const source = await prisma.source.create({
    data: {
      userId: user.id,
      kind: prepared.kind,
      rawText: prepared.rawText,
      ...(prepared.kind !== "TEXT"
        ? { fileBytes: prepared.bytes, mimeType: prepared.mime, fileName: prepared.fileName }
        : {}),
    },
    select: { id: true },
  });

  const recent = await countRecentUsage("EXTRACTION_RUN", user.id, 60 * 60 * 1000);
  if (recent >= EXTRACTIONS_PER_HOUR) {
    return { error: "You've used AI extraction a lot in the last hour. Fill this one in yourself, or try again later.", sourceId: source.id };
  }
  await trackUsage("EXTRACTION_RUN", user.id);

  try {
    const raw = await callGemini(prepared.input);
    const extracted = normaliseExtraction(raw, { sourceText: prepared.rawText });
    await prisma.source.update({
      where: { id: source.id },
      data: { extracted: extracted as unknown as Prisma.InputJsonValue },
    });
  } catch (error) {
    if (!(error instanceof ExtractionError)) console.error("extraction failed", error);
    const message = error instanceof ExtractionError ? error.message : "Something went wrong reading this notice. Fill the details in yourself.";
    return { error: message, sourceId: source.id };
  }

  redirect(`/events/review/${source.id}`);
}

/** "Fill manually" with no notice at all. */
export async function startManualEventAction() {
  const user = await requireUser();
  const source = await prisma.source.create({ data: { userId: user.id, kind: "MANUAL" }, select: { id: true } });
  redirect(`/events/review/${source.id}?manual=1`);
}
