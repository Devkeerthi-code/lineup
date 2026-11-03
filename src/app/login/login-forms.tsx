"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Alert } from "@/components/ui/panel";
import { cn } from "@/lib/cn";
import { submitWithoutReset } from "@/lib/submit-without-reset";
import { passwordSignInAction, passwordSignUpAction, sendMagicLinkAction } from "@/server/actions/auth";

type Tab = "link" | "password";

const TABS: [Tab, string][] = [
  ["link", "Email link"],
  ["password", "Password"],
];

export function LoginForms({ callbackUrl }: { callbackUrl: string }) {
  const [tab, setTab] = useState<Tab>("link");

  return (
    <div>
      <div role="tablist" aria-label="Sign-in method" className="mb-5 grid grid-cols-2 rounded-md bg-surface-2 p-1 text-sm">
        {TABS.map(([value, label]) => (
          <button
            key={value}
            role="tab"
            type="button"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className={cn(
              "h-8 rounded-sm transition-colors duration-150",
              tab === value ? "bg-surface font-medium shadow-[0_1px_2px_rgb(0_0_0/0.06)]" : "text-text-2",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "link" ? <MagicLinkForm callbackUrl={callbackUrl} /> : <PasswordForm callbackUrl={callbackUrl} />}
    </div>
  );
}

function MagicLinkForm({ callbackUrl }: { callbackUrl: string }) {
  const [state, action, pending] = useActionState(sendMagicLinkAction, null);
  return (
    <form onSubmit={submitWithoutReset(action)} className="flex flex-col gap-4">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      <Field label="College or personal email">
        {(p) => <Input {...p} name="email" type="email" autoComplete="email" required placeholder="you@college.edu" />}
      </Field>
      {state && !state.ok && <Alert tone="danger">{state.error}</Alert>}
      <Button type="submit" variant="primary" pending={pending} pendingLabel="Sending link…">
        Email me a sign-in link
      </Button>
      <p className="text-xs text-text-3">No password needed. We&apos;ll email you a link that signs you in.</p>
    </form>
  );
}

function PasswordForm({ callbackUrl }: { callbackUrl: string }) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [signInState, signInAction, signingIn] = useActionState(passwordSignInAction, null);
  const [signUpState, signUpAction, signingUp] = useActionState(passwordSignUpAction, null);
  const state = mode === "signin" ? signInState : signUpState;
  const pending = signingIn || signingUp;

  return (
    <form onSubmit={submitWithoutReset(mode === "signin" ? signInAction : signUpAction)} className="flex flex-col gap-4">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      {mode === "signup" && (
        <Field label="Your name" hint="Shown to teammates.">
          {(p) => <Input {...p} name="name" autoComplete="name" maxLength={80} />}
        </Field>
      )}
      <Field label="Email">{(p) => <Input {...p} name="email" type="email" autoComplete="email" required />}</Field>
      <Field label="Password" hint={mode === "signup" ? "At least 8 characters." : undefined}>
        {(p) => (
          <Input
            {...p}
            name="password"
            type="password"
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            minLength={8}
            required
          />
        )}
      </Field>
      {state && !state.ok && <Alert tone="danger">{state.error}</Alert>}
      <Button
        type="submit"
        variant="primary"
        pending={pending}
        pendingLabel={mode === "signin" ? "Signing in…" : "Creating account…"}
      >
        {mode === "signin" ? "Sign in" : "Create account"}
      </Button>
      <p className="text-sm text-text-2">
        {mode === "signin" ? "New here? " : "Already have an account? "}
        <button
          type="button"
          className="font-medium text-accent underline-offset-2 hover:underline"
          onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
        >
          {mode === "signin" ? "Create an account" : "Sign in"}
        </button>
      </p>
    </form>
  );
}
