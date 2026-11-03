import "server-only";
import { Resend } from "resend";
import { env } from "@/lib/env";

let client: Resend | undefined;

export function isEmailConfigured(): boolean {
  return !!env().RESEND_API_KEY;
}

function getClient(): Resend {
  const key = env().RESEND_API_KEY;
  if (!key) throw new Error("Email isn't configured (RESEND_API_KEY missing).");
  client ??= new Resend(key);
  return client;
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

export type EmailContent = {
  to: string;
  subject: string;
  /** Plain paragraphs; the HTML version is built from these. */
  lines: string[];
  action?: { label: string; url: string };
  footer?: string;
};

export async function sendEmail({ to, subject, lines, action, footer }: EmailContent): Promise<void> {
  const text = [...lines, action ? `${action.label}: ${action.url}` : ""].filter(Boolean).join("\n\n");
  const html = `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.5;color:#1c1917;max-width:520px">
${lines.map((l) => `<p style="margin:0 0 12px">${escapeHtml(l)}</p>`).join("\n")}
${
  action
    ? `<p style="margin:20px 0"><a href="${escapeHtml(action.url)}" style="background:#235e52;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none">${escapeHtml(action.label)}</a></p>`
    : ""
}
${footer ? `<p style="margin:24px 0 0;color:#78716c;font-size:13px">${escapeHtml(footer)}</p>` : ""}
</div>`;

  const { error } = await getClient().emails.send({ from: env().EMAIL_FROM, to, subject, text, html });
  if (error) throw new Error(`Email failed: ${error.message}`);
}
