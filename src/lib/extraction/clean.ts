import type { EventMode, EventType } from "@/generated/prisma/enums";
import { isValidDateString, isValidTimeString } from "@/lib/time";

// Lenient converters used on AI output and form input alike. Each returns null
// rather than guessing when the value doesn't clearly mean something.

const EMPTY_MARKERS = new Set([
  "",
  "null",
  "none",
  "n/a",
  "na",
  "nil",
  "-",
  "tbd",
  "tba",
  "unknown",
  "not mentioned",
  "not specified",
  "not available",
]);

export function cleanString(value: unknown, maxLength = 300): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = String(value).replace(/\s+/g, " ").trim();
  if (EMPTY_MARKERS.has(text.toLowerCase())) return null;
  return text.slice(0, maxLength);
}

/** Like cleanString but keeps line breaks (for contact blocks, eligibility). */
export function cleanMultiline(value: unknown, maxLength = 1000): string | null {
  if (typeof value !== "string") return cleanString(value, maxLength);
  const text = value
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
  if (EMPTY_MARKERS.has(text.toLowerCase())) return null;
  return text.slice(0, maxLength);
}

export function cleanStringList(value: unknown, maxItems = 30): string[] {
  const items = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/\r?\n|,|;/)
      : [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const text = cleanString(item, 120);
    if (!text || seen.has(text.toLowerCase())) continue;
    seen.add(text.toLowerCase());
    out.push(text);
    if (out.length >= maxItems) break;
  }
  return out;
}

const TYPE_SYNONYMS: [RegExp, EventType][] = [
  [/\bmun\b|model united nations/i, "MUN"],
  [/debat/i, "DEBATE"],
  [/quiz/i, "QUIZ"],
  [/hack/i, "HACKATHON"],
  [/ideathon|idea\s*(pitch|competition)/i, "IDEATHON"],
  [/startup|start-up|sprint|bootcamp|b-?plan|business plan/i, "STARTUP_SPRINT"],
  [/case/i, "CASE_COMP"],
];

export function parseEventType(value: unknown): EventType | null {
  const text = cleanString(value);
  if (!text) return null;
  const upper = text.toUpperCase().replace(/[\s-]+/g, "_");
  if (["MUN", "DEBATE", "QUIZ", "HACKATHON", "IDEATHON", "STARTUP_SPRINT", "CASE_COMP", "OTHER"].includes(upper)) {
    return upper as EventType;
  }
  for (const [re, type] of TYPE_SYNONYMS) if (re.test(text)) return type;
  return "OTHER";
}

export function parseEventMode(value: unknown): EventMode | null {
  const text = cleanString(value)?.toLowerCase();
  if (!text) return null;
  if (/hybrid/.test(text)) return "HYBRID";
  if (/online|virtual|remote/.test(text)) return "ONLINE";
  if (/offline|in[-\s]?person|on[-\s]?campus|physical/.test(text)) return "OFFLINE";
  return null;
}

export function parseDate(value: unknown): string | null {
  const text = cleanString(value);
  if (!text) return null;
  const iso = text.slice(0, 10);
  return isValidDateString(iso) ? iso : null;
}

/** Accepts "18:00", "6:00 PM", "6 pm". Returns HH:mm or null. */
export function parseTime(value: unknown): string | null {
  const text = cleanString(value)?.toLowerCase();
  if (!text) return null;
  if (isValidTimeString(text)) return text;
  const m = /^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?$/.exec(text);
  if (!m) return null;
  let hours = Number(m[1]);
  const minutes = Number(m[2] ?? "0");
  const meridiem = m[3];
  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    if (meridiem === "pm" && hours !== 12) hours += 12;
    if (meridiem === "am" && hours === 12) hours = 0;
  }
  const result = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  return isValidTimeString(result) ? result : null;
}

export function parseCount(value: unknown, max = 50): number | null {
  const num = typeof value === "number" ? value : Number(cleanString(value)?.replace(/[^\d.]/g, ""));
  if (!Number.isFinite(num) || num < 1 || num > max) return null;
  return Math.round(num);
}

/** Team size as a consistent [min, max] pair; swaps reversed values. */
export function parseTeamSize(minValue: unknown, maxValue: unknown): { teamMin: number | null; teamMax: number | null } {
  const min = parseCount(minValue);
  const max = parseCount(maxValue);
  if (min !== null && max !== null && min > max) return { teamMin: max, teamMax: min };
  return { teamMin: min, teamMax: max };
}

/** "₹500", "Rs. 1,200", "500 INR" → rupees. Only whole positive amounts. */
export function parseRupees(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) && value >= 0 && value < 1e7 ? Math.round(value) : null;
  const text = cleanString(value);
  if (!text) return null;
  if (/^free$/i.test(text)) return 0;
  const m = /(\d[\d,]*(?:\.\d+)?)/.exec(text);
  if (!m) return null;
  const amount = Number(m[1].replace(/,/g, ""));
  return Number.isFinite(amount) && amount < 1e7 ? Math.round(amount) : null;
}

export function parseBoolean(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  const text = cleanString(value)?.toLowerCase();
  if (text === "true" || text === "yes") return true;
  if (text === "false" || text === "no") return false;
  return null;
}

/** Only http(s) links. Adds https:// to bare domains like "unstop.com/x". */
export function parseUrl(value: unknown): string | null {
  const text = cleanString(value, 500);
  if (!text || /\s/.test(text)) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.hostname.includes(".")) return null;
    return url.toString();
  } catch {
    return null;
  }
}
