import { formatDateWithYear, todayIst } from "@/lib/time";

export function extractionInstructions(now = new Date()): string {
  return `You read notices for Indian college competitions (MUNs, debates, quizzes, hackathons,
ideathons, startup sprints, case competitions) and return their details as JSON.

Today is ${formatDateWithYear(now)} (${todayIst(now)}), timezone IST.

Rules:
- Only report what the notice actually says. If something isn't stated, return null
  (or an empty list). Never guess links, fees, prizes, contacts or dates.
- Dates as YYYY-MM-DD and times as 24-hour HH:mm in IST. If a time isn't given, time is null.
- If a date has no year, use the next occurrence on or after today.
- "registrationDeadline" is the last date to register. "rounds" are other dated stages
  such as idea submission, PPT round, prototype, or finals. Don't repeat the registration
  deadline or the event start in rounds.
- "isFree" is true only if the notice says it is free or has no fee. Put details like
  "per team" or early-bird pricing in feeNote.
- "type": pick the closest category; use OTHER if none fit.
- committees only for MUNs, tracks only for hackathons and ideathons, debateFormat only for debates.
- Copy the registration link exactly as printed, including short links.`;
}
