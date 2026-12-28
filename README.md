# Lineup

A tracker for college competitions that turns posters, WhatsApp forwards and PDF brochures into one list of deadlines, with reminders on your phone.

**Status:** not hosted yet. [Run it locally](#how-to-run-locally) or [deploy your own](#deploy).

## Who is this for and what problem does it solve?

College students who take part in MUNs, debates, quizzes, hackathons, ideathons, startup sprints and case competitions.

Notices for these events arrive scattered: Instagram posters, WhatsApp forwards, Unstop and Devfolio links, long emails. Each one has a registration deadline, often two or three more round deadlines (idea submission, prototype, finals), and a team that coordinates in a group chat. People miss registrations because a date got buried in a forward from two weeks ago.

With Lineup you paste the text or upload the poster or brochure. It reads the details with AI, you check them against the original, and every deadline lands on one timeline with countdowns. It sends reminders 3 days, 24 hours and 3 hours before each one, to you and your teammates.

## Screenshots

| Timeline (phone) | Event with team and checklist | Poster read by AI, checked side by side |
| --- | --- | --- |
| ![Timeline on a phone](docs/dashboard-timeline-mobile.png) | ![Event detail](docs/event-detail-desktop.png) | ![Review screen with the poster](docs/review-poster-desktop.png) |

| Month calendar | Dark mode | Reminder settings |
| --- | --- | --- |
| ![Calendar](docs/calendar-desktop.png) | ![Dark mode](docs/dashboard-dark.png) | ![Settings](docs/settings-mobile.png) |

Every event in the screenshots is seeded demo data, labelled DEMO in the app. The poster is a test image made for this README.

## Features

- **Three ways to add an event:** paste text, upload a poster (JPG or PNG), or upload a PDF brochure.
- **AI extraction with Gemini (multimodal):** name, type, organiser, college, mode, venue, city, dates, registration deadline, round deadlines, team size, fee, prizes, eligibility, link and contact. It also picks up type-specific details: MUN committees, hackathon and ideathon tracks, and debate format.
  - The output is validated with a strict zod schema. Missing values stay empty and are never guessed. A link whose domain doesn't appear in the source text is dropped.
  - A review screen shows the original notice beside an editable form before anything is saved.
  - Duplicate detection (same registration link, or a similar name with dates close together) offers to merge into the existing event.
  - If the AI fails or is rate limited, you see a clear message and a "Fill in manually" button. The notice stays on screen beside the form.
- **Dashboard:** a "Coming up" timeline of every registration and round deadline with live countdowns. A banner flags anything due within 24 hours. It also has a list view, a month calendar, search, and filters for type, status, mode, city, free or paid, and date range.
- **Statuses:** Interested, Registered, Team formed, Submitted, Shortlisted, Participated, Won, Not selected.
- **Teams:** create a team for an event and share an invite link (which can be reset). Teammates see the same event, deadlines and status, and share a task checklist with assignees.
- **Reminders:** Web Push to an installable PWA, with step-by-step instructions for iPhone (Add to Home Screen first, iOS 16.4+). Email reminders through Resend act as a backup and can be turned off. There's a test-notification button. Reminders stop once a deadline is ticked off or the event moves past it.
- **Export:** an `.ics` file per event for Google or Apple Calendar, and a CSV of all your events.
- **Achievements:** events you took part in, were shortlisted for, or won. A public share link is off by default and never shows demo events.
- **Sign-in:** an email magic link, or email and password.
- **Usage tracking:** counts of sign-ups, events added, extractions, teams and reminders sent. No content, IPs or user agents are stored. Run `npm run stats` to see the numbers.

## Tech stack

Next.js 16 (App Router, server actions) · TypeScript (strict) · Tailwind CSS v4 · PostgreSQL on Neon with Prisma 7 · Auth.js v5 · zod · Gemini API (`@google/genai`) · unpdf for PDF text · web-push (VAPID) · Resend · Vitest.

## Architecture

```mermaid
flowchart LR
  subgraph Phone["Phone / browser (PWA)"]
    UI[Next.js pages]
    SW[Service worker]
  end

  subgraph Vercel["Next.js on Vercel"]
    SA[Server actions<br/>zod validation + access checks]
    API[Route handlers<br/>ICS, CSV, files]
    CRON["/api/cron/reminders"]
    EX[Extraction<br/>PDF text, Gemini, normalise]
  end

  DB[(Postgres on Neon)]
  GEM[Gemini API]
  RES[Resend]
  PUSH[Browser push services]
  SCHED[Vercel Cron daily +<br/>GitHub Actions every 15 min]

  UI --> SA --> DB
  UI --> API --> DB
  SA --> EX --> GEM
  SCHED --> CRON --> DB
  CRON --> RES
  CRON --> PUSH --> SW
```

**Adding an event:** upload → sniff the file type from its bytes → text PDFs become text, while images and scanned PDFs go to Gemini as files → JSON-schema output → normalise and validate with zod → saved as a draft `Source` → review screen → `Event` plus `Deadline` rows.

**Reminders:** the cron loads deadlines in the next 72 hours → a pure function works out which window each one is in (72–24h, 24–3h, 3–0h) and who should hear about it → each `(deadline, user, window, channel)` is claimed by inserting a `ReminderLog` row → only the run that wins the insert sends.

Key tables: `Event`, `Deadline`, `Source` (the original notice), `Team`, `TeamMember`, `Task`, `PushSubscription`, `ReminderLog` (unique on deadline + user + window + channel), `UsageEvent`. See [`prisma/schema.prisma`](prisma/schema.prisma).

## Design decisions

1. **Claim, then send, for idempotent reminders.** A unique index on `(deadlineId, userId, offset, channel)` means inserting the log row is the lock. Overlapping cron runs can't double-send (tested against the real DB with two concurrent calls). A failed send is marked `FAILED` and retried up to 3 times.
   *Alternatives:* a queue (more infrastructure than a free tier allows) or a `lastRemindedAt` column (racy).
   *Trade-off:* if the process dies between claiming and sending, that one reminder is lost. I chose missing one over sending duplicates.
2. **Non-overlapping reminder windows.** An event added 10 hours before its deadline gets only the 3-hour reminder, not three notifications at once. Messages show the real time left ("in 1d 6h") rather than "in 3 days", because the 3-day window spans 72 down to 24 hours.
3. **AI fills in, people confirm.** Nothing the model returns is saved without the review screen. Normalisation is deliberately suspicious: placeholder values like "TBA" or "N/A" become null, dates more than a year off are dropped as a misread year, and links whose domain isn't in the source text are dropped.
   *Trade-off:* the user does one extra tap, in exchange for not trusting a model with deadlines.
4. **JWT sessions with both magic links and passwords.** Resend's test sender only delivers to the account owner until a domain is verified, so magic links alone would lock out everyone else on a free setup. Passwords are hashed with scrypt.
   *Trade-off:* JWTs can't be revoked server-side before they expire (30 days). Every request still checks that the user exists.
5. **Uploaded files live in Postgres (`bytea`, 4 MB max)** instead of object storage. That's one less account to set up, and access control is the same query as for events.
   *Trade-off:* it bloats the database and is slower to serve. See Limitations.

Also: I turned off Next.js Cache Components. Every page here is per-user and dynamic, so it would add Suspense and instant-navigation constraints for little benefit. All times are stored in UTC and shown in IST. IST has no daylight saving, so a fixed +05:30 offset is exact.

## How to run locally

Requires Node 20.9+ and a Postgres database (a free Neon project works).

```bash
cp .env.example .env        # then fill in the values (each is explained in the file)
npm install                 # also generates the Prisma client
npx prisma migrate deploy   # create the tables
npm run db:seed             # optional: DEMO events for the login in DEMO_EMAIL / DEMO_PASSWORD
npm run dev
```

Open http://localhost:3000 and create an account on the Password tab, or tap "Load demo events" on the empty dashboard to try it with sample data. To set up a shared demo login for showing the app, put `DEMO_EMAIL` and `DEMO_PASSWORD` in `.env` and run `npm run db:seed`; keep those values out of the repo. In development, magic sign-in links are also printed to the terminal, so you can sign in without email set up.

Other commands: `npm test` (unit tests), `npm run lint`, `npm run typecheck`, `npm run build`, `npm run stats` (usage numbers).

Push notifications need HTTPS, or `localhost` in Chrome or Edge. To test on a phone, deploy first or use `next dev --experimental-https` on your LAN.

## Deploy

Free tiers: **Vercel** (app and daily cron), **Neon** (Postgres), **Resend** (email), **Google AI Studio** (Gemini), and **GitHub Actions** (15-minute reminder trigger).

1. **Database:** create a Neon project. For users in India, pick the Singapore or Mumbai region, since US regions add about 250 ms to every query. Copy the pooled connection string.
2. **Migrate:** from your machine, with `DATABASE_URL` set, run `npx prisma migrate deploy`.
3. **Vercel:** import the GitHub repo. The framework preset is Next.js and the build command is the default (`npm run build`; `postinstall` runs `prisma generate`).
4. **Environment variables** in Vercel (Production), as described in `.env.example`:
   `DATABASE_URL`, `AUTH_SECRET`, `APP_URL` (your `https://…vercel.app` URL), `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL`, `RESEND_API_KEY`, `EMAIL_FROM`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET`.
5. **Email to other people:** verify a domain in Resend and set `EMAIL_FROM` to an address on it. Until then, email only reaches your own Resend account address. Password sign-up works regardless.
6. **Reminders every 15 minutes:** `vercel.json` adds a daily Vercel Cron (the Hobby plan limit). For the 3-hour reminders, add repository secrets `APP_URL` and `CRON_SECRET` in GitHub. `.github/workflows/reminders.yml` then calls the endpoint every 15 minutes. It's safe to call often.
7. Deploy, open the app on your phone, go to Settings → Enable reminders → Send test notification.

## Limitations and what breaks at scale

- **Reminder timing depends on an external trigger.** Without the GitHub Action, reminders only go out once a day. GitHub can delay scheduled workflows by several minutes under load.
- **The cron does everything in one function call.** It handles a few hundred reminders per run comfortably. With thousands of users it would hit the function time limit and should move to a queue with batched sends.
- **Files in Postgres.** Fine for hundreds of posters, wasteful at tens of thousands (Neon's free tier is 0.5 GB). The next step is object storage (Vercel Blob or R2) with signed URLs.
- **Lost reminder on crash:** a reminder claimed but not sent (process killed mid-send) stays `PENDING` and isn't retried.
- **AI quality and availability.** Gemini can misread stylised posters or guess the wrong year, which is why the review step exists. During my testing, several Gemini models returned 503 "high demand" for long stretches, so the fallback model matters. There's an app-level limit of 30 extractions per user per hour.
- **Duplicate detection** compares against your 500 most recent events in memory. That's fine per user, but it wouldn't catch the same event added by two people who aren't on a team together.
- **iPhone push** only works once Lineup is added to the Home Screen (iOS 16.4+). Many users won't do that, so email stays as the backup.
- **No rate limiting on password sign-in** beyond what Vercel provides, and JWT sessions can't be revoked early.
- **Usage stats** count actions in my own table. There's no analytics on page views.

## What I learned

- React 19 resets a form after its `action` runs. That silently wiped the email field after a wrong password, and wiped edits after a validation error. I found it by clicking through, not from tests, and fixed it with one small `submitWithoutReset` helper.
- An in-memory test double can hide real bugs. My idempotency tests passed, but the Prisma store crashed on the overlapping-runs path because the whole job object reached the `where` clause. Calling the real endpoint twice at once found it within seconds.
- SDK defaults matter for latency. The Gemini SDK retries five times with backoff of up to 60 seconds by default, which turned a 503 into a 90-second spinner. Turning that off and handling the fallback myself got extraction down to about 3–9 seconds.
- Designing reminder windows that don't overlap was harder than the cron itself. Making `currentOffset` a pure function made the edge cases easy to test.

## What I'd improve next

- Move uploads to object storage, and send reminders from a queue with per-user batching (one "3 deadlines today" push instead of three).
- Let users connect Google Calendar for two-way sync instead of one-off `.ics` downloads.
- Accept events forwarded by email, using an inbound email address per user, so adding one is a single forward from Gmail.
