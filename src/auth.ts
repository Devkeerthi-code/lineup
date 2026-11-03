import { PrismaAdapter } from "@auth/prisma-adapter";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Resend from "next-auth/providers/resend";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { sendEmail } from "@/lib/notify/email";
import { verifyPassword } from "@/lib/password";
import { trackUsage } from "@/lib/usage";

export const credentialsSchema = z.object({
  email: z.email().max(254).transform((e) => e.trim().toLowerCase()),
  password: z.string().min(8).max(200),
});

async function sendMagicLink({ identifier, url }: { identifier: string; url: string }) {
  // Without a Resend key (or before a domain is verified) local dev still works:
  // the link is printed to the server console instead.
  if (process.env.NODE_ENV !== "production") console.info(`\nSign-in link for ${identifier}:\n${url}\n`);
  if (!env().RESEND_API_KEY) {
    if (process.env.NODE_ENV === "production") throw new Error("Email sign-in isn't configured.");
    return;
  }
  try {
    await sendEmail({
      to: identifier,
      subject: "Your Lineup sign-in link",
      lines: ["Use the button below to sign in to Lineup. The link works once and expires in 24 hours."],
      action: { label: "Sign in to Lineup", url },
      footer: "If you didn't ask for this, you can ignore this email.",
    });
  } catch (error) {
    if (process.env.NODE_ENV === "production") throw error;
    console.warn("Magic link email failed; use the link printed above.", error);
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth(() => ({
  adapter: PrismaAdapter(prisma),
  // JWT sessions so password sign-in works alongside magic links.
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  trustHost: true,
  secret: env().AUTH_SECRET,
  pages: { signIn: "/login", verifyRequest: "/login/check-email", error: "/login" },
  providers: [
    Resend({
      apiKey: env().RESEND_API_KEY ?? "unset",
      from: env().EMAIL_FROM,
      sendVerificationRequest: sendMagicLink,
    }),
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;
        const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
        if (!user?.passwordHash) return null;
        if (!(await verifyPassword(parsed.data.password, user.passwordHash))) return null;
        return { id: user.id, email: user.email, name: user.name };
      },
    }),
  ],
  callbacks: {
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
  events: {
    async createUser({ user }) {
      await trackUsage("USER_SIGNUP", user.id);
    },
  },
}));
