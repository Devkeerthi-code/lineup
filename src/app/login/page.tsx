import { Bell, CalendarRange, ScanText, Users } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LogoMark } from "@/components/logo";
import { Alert } from "@/components/ui/panel";
import { getOptionalUser } from "@/lib/session";
import { LoginForms } from "./login-forms";

export const metadata: Metadata = { title: "Sign in" };

const AUTH_ERRORS: Record<string, string> = {
  Verification: "That sign-in link has expired or was already used. Ask for a new one.",
  Configuration: "Sign-in is misconfigured on this server. Try password sign-in.",
  AccessDenied: "You don't have access.",
};

const POINTS = [
  { icon: ScanText, text: "Paste a WhatsApp forward or upload a poster or PDF. Lineup pulls out the dates, fee, team size and link." },
  { icon: CalendarRange, text: "Every registration and round deadline on one timeline, with countdowns." },
  { icon: Bell, text: "Reminders on your phone 3 days, 24 hours and 3 hours before each deadline." },
  { icon: Users, text: "Share an event with your team and split the work with a checklist." },
];

export default async function LoginPage(props: PageProps<"/login">) {
  if (await getOptionalUser()) redirect("/");
  const params = await props.searchParams;
  const callbackUrl = typeof params.callbackUrl === "string" ? params.callbackUrl : "/";
  const error = typeof params.error === "string" ? (AUTH_ERRORS[params.error] ?? "Sign-in failed. Try again.") : null;

  return (
    <div className="mx-auto grid min-h-dvh max-w-5xl items-center gap-8 px-4 py-10 md:grid-cols-[1.1fr_1fr] md:gap-12 md:px-8">
      <section>
        <div className="mb-6 flex items-center gap-2 text-lg font-semibold">
          <LogoMark className="size-7" />
          Lineup
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">Never miss a registration deadline again.</h1>
        <p className="mt-2 max-w-md text-text-2">
          A tracker for college competitions: MUNs, debates, quizzes, hackathons, ideathons and case competitions.
        </p>
        <ul className="mt-6 hidden flex-col gap-3 md:flex">
          {POINTS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex gap-3 text-sm text-text-2">
              <Icon className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
              {text}
            </li>
          ))}
        </ul>
      </section>
      <section className="rounded-lg border border-border bg-surface p-5 md:p-6">
        <h2 className="mb-4 font-semibold">Sign in or create an account</h2>
        {error && (
          <Alert tone="danger" className="mb-4">
            {error}
          </Alert>
        )}
        <LoginForms callbackUrl={callbackUrl} />
      </section>
    </div>
  );
}
