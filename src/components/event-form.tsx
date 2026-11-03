"use client";

import { GitMerge, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { startTransition, useActionState, useState, type FormEvent, type ReactNode } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Alert } from "@/components/ui/panel";
import { EVENT_MODES, EVENT_TYPES } from "@/lib/event-meta";
import type { EventFormValues } from "@/lib/events/form";
import type { ActionResult } from "@/server/actions/types";

export type DuplicateSuggestion = { id: string; name: string; when: string | null };

type Props = {
  initial: EventFormValues;
  action: (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>;
  submitLabel: string;
  cancelHref: string;
  duplicates?: DuplicateSuggestion[];
  notice?: ReactNode;
};

type Round = EventFormValues["rounds"][number] & { key: number };

let roundKey = 0;
const withKey = (r: EventFormValues["rounds"][number]): Round => ({ ...r, key: roundKey++ });

export function EventForm({ initial, action, submitLabel, cancelHref, duplicates = [], notice }: Props) {
  const [state, dispatch, pending] = useActionState(action, null);
  const [type, setType] = useState(initial.type);
  const [fee, setFee] = useState(initial.fee);
  const [rounds, setRounds] = useState<Round[]>(() => initial.rounds.map(withKey));
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  const err = (key: string) => errors[key];

  // Submit manually so React doesn't reset the inputs when validation fails,
  // and so the clicked button (save vs merge) is included.
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const data = new FormData(e.currentTarget, submitter);
    startTransition(() => dispatch(data));
  }

  const updateRound = (key: number, patch: Partial<Round>) =>
    setRounds((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6" noValidate>
      {notice}

      {duplicates.length > 0 && (
        <div className="rounded-lg border border-warn/30 bg-warn-soft p-4 text-sm">
          <p className="font-medium text-warn">This looks like an event you already have.</p>
          <p className="mt-1 text-text-2">
            Merging keeps what&apos;s already saved and only adds what&apos;s new from this notice: missing details and
            deadlines you didn&apos;t have.
          </p>
          <ul className="mt-3 flex flex-col gap-2">
            {duplicates.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface px-3 py-2">
                <span className="min-w-0">
                  <Link href={`/events/${d.id}`} className="font-medium underline-offset-2 hover:underline" target="_blank">
                    {d.name}
                  </Link>
                  {d.when && <span className="ml-2 text-text-3">{d.when}</span>}
                </span>
                <Button type="submit" name="mergeInto" value={d.id} size="sm" disabled={pending}>
                  <GitMerge aria-hidden />
                  Merge into this
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Section title="Basics">
        <Field label="Event name" error={err("name")} className="sm:col-span-2">
          {(p) => <Input {...p} name="name" defaultValue={initial.name} required maxLength={200} />}
        </Field>
        <Field label="Type">
          {(p) => (
            <Select {...p} name="type" value={type} onChange={(e) => setType(e.target.value)}>
              {EVENT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Organiser" hint="Club, society or company">
          {(p) => <Input {...p} name="organiser" defaultValue={initial.organiser} maxLength={200} />}
        </Field>
        <Field label="College" className="sm:col-span-2">
          {(p) => <Input {...p} name="college" defaultValue={initial.college} maxLength={200} />}
        </Field>
      </Section>

      <Section title="When and where">
        <Field label="Mode">
          {(p) => (
            <Select {...p} name="mode" defaultValue={initial.mode}>
              <option value="">Not stated</option>
              {EVENT_MODES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="City">{(p) => <Input {...p} name="city" defaultValue={initial.city} maxLength={100} />}</Field>
        <Field label="Venue" className="sm:col-span-2">
          {(p) => <Input {...p} name="venue" defaultValue={initial.venue} maxLength={300} />}
        </Field>
        <DateTimeFields label="Starts" names={["startDate", "startTime"]} values={[initial.startDate, initial.startTime]} error={err("startDate")} />
        <DateTimeFields label="Ends" names={["endDate", "endTime"]} values={[initial.endDate, initial.endTime]} error={err("endDate")} />
      </Section>

      <Section title="Deadlines" description="Times are in IST. Leave the time empty if the notice only gives a date; we'll treat it as end of day.">
        <DateTimeFields
          label="Registration closes"
          names={["regDate", "regTime"]}
          values={[initial.regDate, initial.regTime]}
          error={err("regDate")}
          className="sm:col-span-2"
        />
        <div className="flex flex-col gap-3 sm:col-span-2">
          {rounds.map((r, i) => (
            <fieldset key={r.key} className="grid gap-3 rounded-md border border-border p-3 sm:grid-cols-[1.4fr_1fr_0.8fr_auto] sm:items-end">
              <legend className="sr-only">Round {i + 1}</legend>
              <Field label="Round" error={err(`round.${i}`)}>
                {(p) => (
                  <Input {...p} name="roundLabel" value={r.label} onChange={(e) => updateRound(r.key, { label: e.target.value })} placeholder="e.g. Idea submission" maxLength={120} />
                )}
              </Field>
              <Field label="Date">
                {(p) => <Input {...p} type="date" name="roundDate" value={r.date} onChange={(e) => updateRound(r.key, { date: e.target.value })} />}
              </Field>
              <Field label="Time">
                {(p) => <Input {...p} type="time" name="roundTime" value={r.time} onChange={(e) => updateRound(r.key, { time: e.target.value })} />}
              </Field>
              <Button variant="ghost" size="md" aria-label={`Remove round ${i + 1}`} onClick={() => setRounds((rs) => rs.filter((x) => x.key !== r.key))}>
                <Trash2 aria-hidden />
              </Button>
            </fieldset>
          ))}
          <div>
            <Button size="sm" onClick={() => setRounds((rs) => [...rs, withKey({ label: "", date: "", time: "" })])} disabled={rounds.length >= 20}>
              <Plus aria-hidden />
              Add a round deadline
            </Button>
          </div>
        </div>
      </Section>

      <Section title="Team, fee and prizes">
        <Field label="Team size (min)">
          {(p) => <Input {...p} name="teamMin" type="number" inputMode="numeric" min={1} max={50} defaultValue={initial.teamMin} />}
        </Field>
        <Field label="Team size (max)">
          {(p) => <Input {...p} name="teamMax" type="number" inputMode="numeric" min={1} max={50} defaultValue={initial.teamMax} />}
        </Field>
        <Field label="Registration fee">
          {(p) => (
            <Select {...p} name="fee" value={fee} onChange={(e) => setFee(e.target.value as EventFormValues["fee"])}>
              <option value="unknown">Not stated</option>
              <option value="free">Free</option>
              <option value="paid">Paid</option>
            </Select>
          )}
        </Field>
        {fee === "paid" ? (
          <Field label="Amount (₹)" error={err("feeAmount")}>
            {(p) => <Input {...p} name="feeAmount" type="number" inputMode="numeric" min={1} defaultValue={initial.feeAmount} />}
          </Field>
        ) : (
          <div className="hidden sm:block" />
        )}
        <Field label="Fee details" hint="e.g. per team, early-bird price">
          {(p) => <Input {...p} name="feeNote" defaultValue={initial.feeNote} maxLength={300} />}
        </Field>
        <Field label="Prize pool">{(p) => <Input {...p} name="prizePool" defaultValue={initial.prizePool} maxLength={300} />}</Field>
      </Section>

      <Section title="Eligibility and contact">
        <Field label="Who can take part" className="sm:col-span-2">
          {(p) => <Textarea {...p} name="eligibility" rows={2} defaultValue={initial.eligibility} maxLength={1000} />}
        </Field>
        <Field label="Open to other colleges?">
          {(p) => (
            <Select {...p} name="openToOtherColleges" defaultValue={initial.openToOtherColleges}>
              <option value="unknown">Not stated</option>
              <option value="yes">Yes</option>
              <option value="no">No, own college only</option>
            </Select>
          )}
        </Field>
        <Field label="Registration link" error={err("registrationUrl")}>
          {(p) => <Input {...p} name="registrationUrl" type="url" inputMode="url" defaultValue={initial.registrationUrl} placeholder="https://" />}
        </Field>
        <Field label="Contact" className="sm:col-span-2">
          {(p) => <Textarea {...p} name="contact" rows={2} defaultValue={initial.contact} maxLength={1000} />}
        </Field>
      </Section>

      <TypeSpecificFields type={type} initial={initial} />

      {state && !state.ok && <Alert tone="danger">{state.error}</Alert>}

      <div className="sticky bottom-16 z-10 -mx-4 flex flex-wrap items-center gap-2 border-t border-border bg-bg/95 px-4 py-3 md:static md:mx-0 md:border-0 md:bg-transparent md:px-0">
        <Button type="submit" variant="primary" pending={pending} pendingLabel="Saving…">
          {submitLabel}
        </Button>
        <Link href={cancelHref} className={buttonClass("ghost")}>
          Cancel
        </Link>
      </div>
    </form>
  );
}

function TypeSpecificFields({ type, initial }: { type: string; initial: EventFormValues }) {
  // Always render the inputs so switching type doesn't lose what was typed;
  // only the relevant one is visible.
  return (
    <>
      <div hidden={type !== "MUN"}>
        <Section title="MUN details">
          <Field label="Committees and portfolios" hint="One per line" className="sm:col-span-2">
            {(p) => <Textarea {...p} name="committees" rows={3} defaultValue={initial.committees} />}
          </Field>
        </Section>
      </div>
      <div hidden={type !== "HACKATHON" && type !== "IDEATHON"}>
        <Section title="Tracks and themes">
          <Field label="Tracks" hint="One per line" className="sm:col-span-2">
            {(p) => <Textarea {...p} name="tracks" rows={3} defaultValue={initial.tracks} />}
          </Field>
        </Section>
      </div>
      <div hidden={type !== "DEBATE"}>
        <Section title="Debate format">
          <Field label="Format or motion style" hint="e.g. Asian Parliamentary, British Parliamentary" className="sm:col-span-2">
            {(p) => <Input {...p} name="debateFormat" defaultValue={initial.debateFormat} maxLength={200} />}
          </Field>
        </Section>
      </div>
    </>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <fieldset className="rounded-lg border border-border bg-surface p-4">
      <legend className="sr-only">{title}</legend>
      <h2 className="text-sm font-semibold" aria-hidden>
        {title}
      </h2>
      {description && <p className="mt-0.5 text-xs text-text-3">{description}</p>}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

function DateTimeFields({
  label,
  names,
  values,
  error,
  className,
}: {
  label: string;
  names: [string, string];
  values: [string, string];
  error?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <div className="grid grid-cols-[1.3fr_1fr] gap-2">
        <Field label={`${label}: date`} error={error}>
          {(p) => <Input {...p} type="date" name={names[0]} defaultValue={values[0]} />}
        </Field>
        <Field label="Time (optional)">{(p) => <Input {...p} type="time" name={names[1]} defaultValue={values[1]} />}</Field>
      </div>
    </div>
  );
}
