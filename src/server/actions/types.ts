import type { FieldErrors } from "@/lib/events/form";

export type ActionResult =
  | { ok: true; message?: string }
  | { ok: false; error: string; fieldErrors?: FieldErrors };

export const fail = (error: string, fieldErrors?: FieldErrors): ActionResult => ({ ok: false, error, fieldErrors });
