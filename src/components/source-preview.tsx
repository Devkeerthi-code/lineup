import { FileText } from "lucide-react";

type Source = {
  id: string;
  kind: "TEXT" | "IMAGE" | "PDF" | "MANUAL";
  rawText: string | null;
  fileName: string | null;
};

/** The original notice, shown beside the form so details can be checked. */
export function SourcePreview({ source }: { source: Source }) {
  const fileUrl = `/api/sources/${source.id}/file`;
  if (source.kind === "IMAGE") {
    return (
      <a href={fileUrl} target="_blank" rel="noreferrer" className="block">
        {/* eslint-disable-next-line @next/next/no-img-element -- auth-protected file, not suitable for next/image */}
        <img src={fileUrl} alt="The uploaded poster" className="w-full rounded-md border border-border object-contain" />
        <span className="mt-2 block text-xs text-text-3">Tap to open full size</span>
      </a>
    );
  }
  if (source.kind === "PDF") {
    return (
      <div className="flex flex-col gap-3">
        <a href={fileUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-medium text-accent hover:underline">
          <FileText className="size-4" aria-hidden />
          Open {source.fileName ?? "the PDF"}
        </a>
        {source.rawText && <SourceText text={source.rawText} />}
      </div>
    );
  }
  if (source.kind === "TEXT" && source.rawText) return <SourceText text={source.rawText} />;
  return <p className="text-sm text-text-3">No notice attached. You&apos;re filling this in by hand.</p>;
}

function SourceText({ text }: { text: string }) {
  return (
    <pre className="max-h-[60vh] overflow-auto rounded-md bg-surface-2 p-3 font-sans text-sm whitespace-pre-wrap text-text-2">
      {text}
    </pre>
  );
}
