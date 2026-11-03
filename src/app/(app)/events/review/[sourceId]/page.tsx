import { Sparkles } from "lucide-react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { EventForm } from "@/components/event-form";
import { PageHeader } from "@/components/page-header";
import { SourcePreview } from "@/components/source-preview";
import { Alert } from "@/components/ui/panel";
import { prisma } from "@/lib/db";
import { findDuplicates } from "@/lib/events/duplicates";
import { emptyFormValues, extractedToForm } from "@/lib/events/form";
import { isEmptyExtraction } from "@/lib/extraction/normalise";
import { extractedEventSchema } from "@/lib/extraction/schema";
import { requireUser } from "@/lib/session";
import { formatDate, istToUtc } from "@/lib/time";
import { saveDraftAction } from "@/server/actions/events";
import { duplicateCandidates } from "@/server/events";
import { DiscardDraftButton } from "./discard-draft-button";

export const metadata: Metadata = { title: "Check the details" };

export default async function ReviewPage(props: PageProps<"/events/review/[sourceId]">) {
  const user = await requireUser();
  const { sourceId } = await props.params;
  const search = await props.searchParams;

  const source = await prisma.source.findFirst({
    where: { id: sourceId, userId: user.id },
    select: { id: true, kind: true, rawText: true, fileName: true, extracted: true, event: { select: { id: true } } },
  });
  if (!source) notFound();
  if (source.event) redirect(`/events/${source.event.id}`);

  const parsed = extractedEventSchema.safeParse(source.extracted);
  const extracted = parsed.success ? parsed.data : null;
  const initial = extracted ? extractedToForm(extracted) : emptyFormValues();
  const manual = !extracted || search.manual === "1";

  const duplicates = initial.name
    ? findDuplicates(
        {
          name: initial.name,
          startsAt: initial.startDate ? istToUtc(initial.startDate) : null,
          registrationUrl: initial.registrationUrl || null,
        },
        await duplicateCandidates(user.id),
      ).map((d) => ({ id: d.id, name: d.name, when: d.startsAt ? formatDate(d.startsAt) : null }))
    : [];

  const hasSource = source.kind !== "MANUAL";

  return (
    <>
      <PageHeader
        title={manual ? "Add the details" : "Check the details"}
        description={
          manual
            ? "Fill in what you know. Only the name is required."
            : "Here's what we read from the notice. Fix anything that's off, then save."
        }
        actions={<DiscardDraftButton sourceId={source.id} />}
      />
      <div className={hasSource ? "grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]" : "max-w-3xl"}>
        {hasSource && (
          <aside className="lg:sticky lg:top-8 lg:self-start">
            <details open className="group rounded-lg border border-border bg-surface p-4 lg:[&>summary]:pointer-events-none">
              <summary className="cursor-pointer text-sm font-semibold marker:text-text-3">Original notice</summary>
              <div className="mt-3">
                <SourcePreview source={source} />
              </div>
            </details>
          </aside>
        )}
        <EventForm
          initial={initial}
          action={saveDraftAction.bind(null, source.id)}
          submitLabel="Save event"
          cancelHref="/events/new"
          duplicates={duplicates}
          notice={
            extracted && !manual ? (
              <Alert tone={isEmptyExtraction(extracted) ? "warn" : "info"}>
                <span className="inline-flex items-start gap-2">
                  <Sparkles className="mt-0.5 size-4 shrink-0" aria-hidden />
                  {isEmptyExtraction(extracted)
                    ? "We couldn't find much in this notice. Fill in what you can see."
                    : "Filled in by AI. Empty fields weren't in the notice. Check dates carefully, especially the year."}
                </span>
              </Alert>
            ) : null
          }
        />
      </div>
    </>
  );
}
