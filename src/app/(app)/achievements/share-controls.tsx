"use client";

import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { setAchievementsPublicAction } from "@/server/actions/settings";
import { Toggle } from "../settings/settings-controls";

export function ShareControls({ isPublic, url }: { isPublic: boolean; url: string | null }) {
  async function copy() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied.");
    } catch {
      toast.error("Couldn't copy. Select the link and copy it yourself.");
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <Toggle label="Anyone with the link can see my achievements" checked={isPublic} onChange={setAchievementsPublicAction} />
      {isPublic && url && (
        <div className="flex gap-2">
          <input readOnly value={url} aria-label="Public link" className="field-input min-w-0 flex-1 font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
          <Button onClick={copy} aria-label="Copy public link">
            <Copy aria-hidden />
          </Button>
        </div>
      )}
    </div>
  );
}
