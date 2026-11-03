import { MailCheck } from "lucide-react";
import type { Metadata } from "next";
import { LinkButton } from "@/components/ui/button";

export const metadata: Metadata = { title: "Check your email" };

export default function CheckEmailPage() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4">
      <div className="rounded-lg border border-border bg-surface p-6">
        <MailCheck className="mb-3 size-6 text-accent" aria-hidden />
        <h1 className="text-lg font-semibold">Check your email</h1>
        <p className="mt-1 text-sm text-text-2">
          We sent you a sign-in link. It works once and expires in 24 hours. If it isn&apos;t there in a minute, check
          your spam folder.
        </p>
        <LinkButton href="/login" variant="secondary" className="mt-5">
          Back to sign in
        </LinkButton>
      </div>
    </div>
  );
}
