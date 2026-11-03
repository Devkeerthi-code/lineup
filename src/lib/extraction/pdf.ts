import "server-only";
import { extractText, getDocumentProxy } from "unpdf";

// Below this, the PDF is probably a scanned poster and Gemini should read it as a file.
const MIN_USEFUL_TEXT = 200;
const MAX_TEXT = 20_000;

export async function pdfToText(bytes: Uint8Array): Promise<string | null> {
  try {
    const pdf = await getDocumentProxy(new Uint8Array(bytes));
    const { text } = await extractText(pdf, { mergePages: true });
    const cleaned = text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
    return cleaned.length >= MIN_USEFUL_TEXT ? cleaned.slice(0, MAX_TEXT) : null;
  } catch {
    return null;
  }
}
