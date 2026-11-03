"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";

/** Shows a toast for flags like ?saved=1 after a redirect, then removes the flag. */
export function FlashToast({ messages }: { messages: Record<string, string> }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const hits = Object.keys(messages).filter((key) => params.has(key));
    if (hits.length === 0) return;
    for (const key of hits) toast.success(messages[key]);
    const next = new URLSearchParams(params.toString());
    for (const key of hits) next.delete(key);
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  }, [params, messages, router, pathname]);

  return null;
}
