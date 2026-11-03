"use client";

import { FileText, ImageIcon, PenLine, TextQuote, Upload } from "lucide-react";
import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { Alert } from "@/components/ui/panel";
import { cn } from "@/lib/cn";
import { extractEventAction, startManualEventAction } from "@/server/actions/extract";

type Mode = "text" | "image" | "pdf";

const MODES: { value: Mode; label: string; icon: typeof TextQuote }[] = [
  { value: "text", label: "Paste text", icon: TextQuote },
  { value: "image", label: "Poster", icon: ImageIcon },
  { value: "pdf", label: "PDF", icon: FileText },
];

const MAX_BYTES = 4 * 1024 * 1024;

export function AddEventForm() {
  const [mode, setMode] = useState<Mode>("text");
  const [state, action, pending] = useActionState(extractEventAction, null);

  // Submitting manually (not via the form action prop) stops React from resetting
  // the form, so pasted text survives an extraction error.
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => action(data));
  }

  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label="How to add" className="grid grid-cols-3 rounded-md bg-surface-2 p-1 text-sm">
        {MODES.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={mode === value}
            onClick={() => setMode(value)}
            disabled={pending}
            className={cn(
              "inline-flex h-9 items-center justify-center gap-1.5 rounded-sm transition-colors duration-150",
              mode === value ? "bg-surface font-medium shadow-[0_1px_2px_rgb(0_0_0/0.06)]" : "text-text-2",
            )}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <input type="hidden" name="mode" value={mode === "text" ? "text" : "file"} />
        {mode === "text" ? <TextInput disabled={pending} /> : <FileInput key={mode} kind={mode} disabled={pending} />}

        {state?.error && (
          <Alert tone="danger">
            <p>{state.error}</p>
            {state.sourceId && (
              <Link href={`/events/review/${state.sourceId}?manual=1`} className="mt-2 inline-flex items-center gap-1.5 font-medium underline underline-offset-2">
                <PenLine className="size-3.5" aria-hidden />
                Fill in manually, with the notice beside you
              </Link>
            )}
          </Alert>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="primary" pending={pending} pendingLabel="Reading the notice…">
            Extract details
          </Button>
          {pending && <span className="text-sm text-text-3">This usually takes 5–20 seconds.</span>}
        </div>
      </form>

      <div className="flex items-center gap-3 border-t border-border pt-4 text-sm text-text-2">
        <span>No notice to hand?</span>
        <form action={startManualEventAction}>
          <button type="submit" className={buttonClass("ghost", "sm")} disabled={pending}>
            <PenLine aria-hidden />
            Fill in manually
          </button>
        </form>
      </div>
    </div>
  );
}

function TextInput({ disabled }: { disabled: boolean }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="notice-text" className="text-sm font-medium text-text-2">
        Paste the WhatsApp forward, email or Instagram caption
      </label>
      <Textarea
        id="notice-text"
        name="text"
        required
        minLength={20}
        maxLength={20000}
        rows={10}
        disabled={disabled}
        placeholder="e.g. Coding Club presents CodeQuest 2.0, a 24-hour hackathon on 13–14 Dec. Teams of 2–4. Register by 30 Nov: unstop.com/…"
      />
    </div>
  );
}

function FileInput({ kind, disabled }: { kind: "image" | "pdf"; disabled: boolean }) {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const previewRef = useRef<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const accept = kind === "image" ? "image/jpeg,image/png" : "application/pdf";

  useEffect(() => () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
  }, []);

  function showPreview(f: File | null) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = f && f.type.startsWith("image/") ? URL.createObjectURL(f) : null;
    setPreview(previewRef.current);
  }

  function choose(f: File | undefined, input?: HTMLInputElement) {
    if (!f) return;
    if (f.size > MAX_BYTES) {
      setError("That file is over 4 MB. Try a screenshot or a compressed PDF.");
      setFile(null);
      showPreview(null);
      if (input) input.value = "";
      return;
    }
    setError(null);
    setFile(f);
    showPreview(f);
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor="notice-file"
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const dropped = e.dataTransfer.files[0];
          const input = document.getElementById("notice-file") as HTMLInputElement | null;
          if (dropped && input) {
            input.files = e.dataTransfer.files;
            choose(dropped, input);
          }
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border-strong bg-surface px-4 py-8 text-center transition-colors duration-150 hover:bg-surface-2",
          dragging && "border-accent bg-accent-soft",
          disabled && "pointer-events-none opacity-60",
        )}
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- local object URL preview
          <img src={preview} alt="Selected poster" className="max-h-56 rounded-md object-contain" />
        ) : (
          <Upload className="size-6 text-text-3" aria-hidden />
        )}
        <span className="text-sm font-medium">{file ? file.name : kind === "image" ? "Choose a poster (JPG or PNG)" : "Choose a PDF brochure"}</span>
        <span className="text-xs text-text-3">{file ? `${(file.size / 1024).toFixed(0)} KB · tap to change` : "Up to 4 MB. You can also drag it here."}</span>
      </label>
      <input
        id="notice-file"
        name="file"
        type="file"
        accept={accept}
        required
        disabled={disabled}
        className="sr-only"
        onChange={(e) => choose(e.target.files?.[0], e.target)}
      />
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
