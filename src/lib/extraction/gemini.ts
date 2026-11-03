import "server-only";
import { ApiError, GoogleGenAI, ThinkingLevel, type Part } from "@google/genai";
import { env } from "@/lib/env";
import { ExtractionError } from "./errors";
import { extractionInstructions } from "./prompt";
import { geminiResponseSchema } from "./schema";

const TIMEOUT_MS = 30_000;

export type ExtractionInput =
  | { kind: "text"; text: string }
  | { kind: "file"; mimeType: string; bytes: Uint8Array };

let client: GoogleGenAI | undefined;

function getClient(): GoogleGenAI {
  const apiKey = env().GEMINI_API_KEY;
  if (!apiKey) throw new ExtractionError("NOT_CONFIGURED");
  client ??= new GoogleGenAI({ apiKey });
  return client;
}

function toParts(input: ExtractionInput): Part[] {
  if (input.kind === "text") {
    return [{ text: `Notice:\n"""\n${input.text}\n"""` }];
  }
  return [
    { inlineData: { mimeType: input.mimeType, data: Buffer.from(input.bytes).toString("base64") } },
    { text: "Extract the event details from this notice." },
  ];
}

function mapApiError(error: unknown): ExtractionError {
  if (error instanceof ExtractionError) return error;
  if (error instanceof ApiError) {
    if (error.status === 429 || error.status === 503) return new ExtractionError("RATE_LIMITED", error);
    if (error.status === 400) return new ExtractionError("BAD_OUTPUT", error);
    if (error.status === 401 || error.status === 403 || error.status === 404) return new ExtractionError("NOT_CONFIGURED", error);
  }
  return new ExtractionError("UNAVAILABLE", error);
}

function isRetryable(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 429 || error.status >= 500);
}

async function generate(model: string, input: ExtractionInput, now: Date): Promise<string | undefined> {
  const response = await getClient().models.generateContent({
    model,
    contents: [{ role: "user", parts: toParts(input) }],
    config: {
      systemInstruction: extractionInstructions(now),
      responseMimeType: "application/json",
      responseJsonSchema: geminiResponseSchema(),
      temperature: 0,
      // Reading a poster needs little reasoning; low thinking keeps it to a few seconds.
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      // No SDK retries: its default backoff can run past a minute. We fall back
      // to a second model ourselves instead.
      httpOptions: { timeout: TIMEOUT_MS, retryOptions: { attempts: 1 } },
    },
  });
  if (response.promptFeedback?.blockReason) throw new ExtractionError("BLOCKED");
  return response.text;
}

/**
 * Calls Gemini with a JSON schema and returns the parsed (not yet normalised)
 * object. If the main model is overloaded, tries the fallback model once.
 */
export async function callGemini(input: ExtractionInput, now = new Date()): Promise<unknown> {
  const { GEMINI_MODEL, GEMINI_FALLBACK_MODEL } = env();
  const models = [...new Set([GEMINI_MODEL, GEMINI_FALLBACK_MODEL])];
  let text: string | undefined;
  for (const [i, model] of models.entries()) {
    try {
      text = await generate(model, input, now);
      break;
    } catch (error) {
      if (i < models.length - 1 && isRetryable(error)) continue;
      throw mapApiError(error);
    }
  }

  if (!text) throw new ExtractionError("BAD_OUTPUT");
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new ExtractionError("BAD_OUTPUT", error);
  }
}
