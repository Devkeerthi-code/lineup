"use server";

import { AuthError } from "next-auth";
import { z } from "zod";
import { credentialsSchema, signIn, signOut } from "@/auth";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { trackUsage } from "@/lib/usage";
import { fail, type ActionResult } from "./types";

const emailSchema = z.email().max(254).transform((e) => e.trim().toLowerCase());

/** Only allow redirects back into the app, never to another site. */
function safeCallback(value: FormDataEntryValue | null): string {
  const path = typeof value === "string" ? value : "";
  return path.startsWith("/") && !path.startsWith("//") ? path : "/";
}

export async function sendMagicLinkAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const email = emailSchema.safeParse(formData.get("email"));
  if (!email.success) return fail("Enter a valid email address.");
  try {
    await signIn("resend", { email: email.data, redirectTo: safeCallback(formData.get("callbackUrl")) });
  } catch (error) {
    if (error instanceof AuthError) return fail("Couldn't send the sign-in email. Try again, or use a password.");
    throw error;
  }
  return { ok: true };
}

export async function passwordSignInAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = credentialsSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return fail("Enter your email and a password of at least 8 characters.");
  try {
    await signIn("credentials", { ...parsed.data, redirectTo: safeCallback(formData.get("callbackUrl")) });
  } catch (error) {
    if (error instanceof AuthError) return fail("That email and password don't match.");
    throw error;
  }
  return { ok: true };
}

export async function passwordSignUpAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = credentialsSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return fail("Enter a valid email and a password of at least 8 characters.");
  const name = z.string().trim().max(80).safeParse(formData.get("name") ?? "");

  const existing = await prisma.user.findUnique({ where: { email: parsed.data.email }, select: { id: true } });
  if (existing) {
    // Don't let someone attach a password to an account they don't control.
    return fail("An account with this email already exists. Sign in instead, or use an email link.");
  }

  const user = await prisma.user.create({
    data: {
      email: parsed.data.email,
      name: name.success && name.data ? name.data : null,
      passwordHash: await hashPassword(parsed.data.password),
    },
  });
  await trackUsage("USER_SIGNUP", user.id);

  try {
    await signIn("credentials", { ...parsed.data, redirectTo: safeCallback(formData.get("callbackUrl")) });
  } catch (error) {
    if (error instanceof AuthError) return fail("Account created, but signing in failed. Try signing in.");
    throw error;
  }
  return { ok: true };
}

export async function signOutAction() {
  await signOut({ redirectTo: "/login" });
}
