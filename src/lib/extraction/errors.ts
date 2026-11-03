export type ExtractionErrorCode =
  | "NOT_CONFIGURED"
  | "RATE_LIMITED"
  | "UNAVAILABLE"
  | "BAD_OUTPUT"
  | "BLOCKED";

const MESSAGES: Record<ExtractionErrorCode, string> = {
  NOT_CONFIGURED: "AI extraction isn't set up on this server. You can still fill the details in yourself.",
  RATE_LIMITED: "The AI is getting too many requests right now. Try again in a minute, or fill the details in yourself.",
  UNAVAILABLE: "Couldn't reach the AI service. Check your connection and try again, or fill the details in yourself.",
  BAD_OUTPUT: "The AI couldn't make sense of this notice. Try a clearer image, or fill the details in yourself.",
  BLOCKED: "The AI declined to read this file. Fill the details in yourself.",
};

export class ExtractionError extends Error {
  constructor(
    readonly code: ExtractionErrorCode,
    cause?: unknown,
  ) {
    super(MESSAGES[code], { cause });
    this.name = "ExtractionError";
  }
}
