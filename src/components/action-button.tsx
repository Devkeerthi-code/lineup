"use client";

import { useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/server/actions/types";

type Props = {
  action: () => Promise<ActionResult | void>;
  children: ReactNode;
  pendingLabel?: ReactNode;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
  confirm?: string;
  className?: string;
};

/** A button that runs a server action once, shows pending state, and toasts the result. */
export function ActionButton({ action, children, pendingLabel, variant = "secondary", size = "md", confirm, className }: Props) {
  const [pending, startTransition] = useTransition();

  function run() {
    if (confirm && !window.confirm(confirm)) return;
    startTransition(async () => {
      try {
        const result = await action();
        if (!result) return;
        if (result.ok) {
          if (result.message) toast.success(result.message);
        } else {
          toast.error(result.error);
        }
      } catch (error) {
        // redirect() inside an action throws a special error that Next handles.
        if (error instanceof Error && "digest" in error && String(error.digest).startsWith("NEXT_REDIRECT")) throw error;
        toast.error("Something went wrong. Check your connection and try again.");
      }
    });
  }

  return (
    <Button variant={variant} size={size} onClick={run} pending={pending} pendingLabel={pendingLabel} className={className}>
      {children}
    </Button>
  );
}
