import type { DeadlineData, EventData } from "./form";
import { DAY_MS, HOUR_MS } from "@/lib/time";

const STOPWORDS = new Set(["the", "a", "an", "of", "and", "edition", "season", "presents", "by"]);

/** Lowercase, no punctuation, no years or ordinals: "TechFest Hack 2026 (3rd Ed.)" → "techfest hack". */
export function nameKey(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((w) => w && !STOPWORDS.has(w) && !/^(19|20)\d{2}$/.test(w) && !/^\d+(st|nd|rd|th)$/.test(w) && w !== "ed")
    .join(" ");
}

function bigrams(text: string): Map<string, number> {
  const s = text.replace(/\s+/g, " ");
  const grams = new Map<string, number>();
  for (let i = 0; i < s.length - 1; i++) {
    const g = s.slice(i, i + 2);
    grams.set(g, (grams.get(g) ?? 0) + 1);
  }
  return grams;
}

/** Sørensen–Dice similarity on character bigrams, 0..1. */
export function nameSimilarity(a: string, b: string): number {
  const ka = nameKey(a);
  const kb = nameKey(b);
  if (!ka || !kb) return 0;
  if (ka === kb) return 1;
  const ga = bigrams(ka);
  const gb = bigrams(kb);
  let overlap = 0;
  for (const [g, count] of ga) overlap += Math.min(count, gb.get(g) ?? 0);
  const total = [...ga.values()].reduce((s, n) => s + n, 0) + [...gb.values()].reduce((s, n) => s + n, 0);
  return total === 0 ? 0 : (2 * overlap) / total;
}

export function normaliseUrlForMatch(url: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return `${u.hostname.replace(/^www\./, "")}${u.pathname.replace(/\/+$/, "")}`.toLowerCase();
  } catch {
    return null;
  }
}

export type DuplicateCandidate = {
  id: string;
  name: string;
  startsAt: Date | null;
  registrationUrl: string | null;
};

type Incoming = Pick<EventData, "name" | "startsAt" | "registrationUrl">;

export function isLikelyDuplicate(incoming: Incoming, existing: DuplicateCandidate): boolean {
  const urlA = normaliseUrlForMatch(incoming.registrationUrl);
  if (urlA && urlA === normaliseUrlForMatch(existing.registrationUrl)) return true;

  const similarity = nameSimilarity(incoming.name, existing.name);
  if (!incoming.startsAt || !existing.startsAt) return similarity >= 0.85;

  const gap = Math.abs(incoming.startsAt.getTime() - existing.startsAt.getTime());
  if (gap <= DAY_MS) return similarity >= 0.6;
  if (gap <= 3 * DAY_MS) return similarity >= 0.85;
  return false;
}

export function findDuplicates(incoming: Incoming, candidates: DuplicateCandidate[]): DuplicateCandidate[] {
  return candidates
    .filter((c) => isLikelyDuplicate(incoming, c))
    .sort((a, b) => nameSimilarity(incoming.name, b.name) - nameSimilarity(incoming.name, a.name))
    .slice(0, 3);
}

function sameDeadline(a: DeadlineData, b: DeadlineData): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === "REGISTRATION") return true;
  const closeInTime = Math.abs(a.dueAt.getTime() - b.dueAt.getTime()) < HOUR_MS;
  return closeInTime || a.label.trim().toLowerCase() === b.label.trim().toLowerCase();
}

function union(a: string[], b: string[]): string[] {
  const seen = new Set(a.map((x) => x.toLowerCase()));
  return [...a, ...b.filter((x) => !seen.has(x.toLowerCase()))];
}

/**
 * Merges a second notice into an existing event. What's already saved wins;
 * the new notice only fills gaps and adds deadlines we didn't have.
 */
export function mergeEventData(existing: EventData, incoming: EventData): { data: EventData; newDeadlines: DeadlineData[] } {
  const fill = <T>(a: T | null, b: T | null): T | null => (a === null || a === undefined ? b : a);
  const newDeadlines = incoming.deadlines.filter((d) => !existing.deadlines.some((e) => sameDeadline(e, d)));

  return {
    newDeadlines,
    data: {
      name: existing.name,
      type: existing.type === "OTHER" ? incoming.type : existing.type,
      organiser: fill(existing.organiser, incoming.organiser),
      college: fill(existing.college, incoming.college),
      mode: fill(existing.mode, incoming.mode),
      venue: fill(existing.venue, incoming.venue),
      city: fill(existing.city, incoming.city),
      startsAt: fill(existing.startsAt, incoming.startsAt),
      endsAt: fill(existing.endsAt, incoming.endsAt),
      teamMin: fill(existing.teamMin, incoming.teamMin),
      teamMax: fill(existing.teamMax, incoming.teamMax),
      feeAmount: fill(existing.feeAmount, incoming.feeAmount),
      feeNote: fill(existing.feeNote, incoming.feeNote),
      prizePool: fill(existing.prizePool, incoming.prizePool),
      eligibility: fill(existing.eligibility, incoming.eligibility),
      openToOtherColleges: fill(existing.openToOtherColleges, incoming.openToOtherColleges),
      registrationUrl: fill(existing.registrationUrl, incoming.registrationUrl),
      contact: fill(existing.contact, incoming.contact),
      committees: union(existing.committees, incoming.committees),
      tracks: union(existing.tracks, incoming.tracks),
      debateFormat: fill(existing.debateFormat, incoming.debateFormat),
      deadlines: [...existing.deadlines, ...newDeadlines],
    },
  };
}
