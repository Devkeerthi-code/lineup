"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Field, Input, Select } from "@/components/ui/field";
import { EVENT_MODES, EVENT_STATUSES, EVENT_TYPES } from "@/lib/event-meta";
import { cn } from "@/lib/cn";

const FILTER_KEYS = ["type", "mode", "city", "fee", "status", "from", "to"] as const;

export function FilterBar({ cities, activeCount }: { cities: string[]; activeCount: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [open, setOpen] = useState(activeCount > 0);
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [pending, startTransition] = useTransition();
  const firstRender = useRef(true);

  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    startTransition(() => router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false }));
  }

  // Debounce typing so we don't hit the server on every keystroke.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const id = setTimeout(() => update({ q: query.trim() || null }), 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only re-run when the text changes
  }, [query]);

  const value = (key: string) => params.get(key) ?? "";

  return (
    <div className="mb-4" aria-busy={pending}>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-3" aria-hidden />
          <Input
            type="search"
            aria-label="Search events"
            placeholder="Search by name, college or city"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls="filters"
          className={cn(
            "inline-flex h-10 items-center gap-2 rounded-md border border-border-strong bg-surface px-3 text-sm hover:bg-surface-2",
            activeCount > 0 && "border-accent text-accent",
          )}
        >
          <SlidersHorizontal className="size-4" aria-hidden />
          <span className="hidden sm:inline">Filters</span>
          {activeCount > 0 && <span className="rounded-sm bg-accent-soft px-1 text-xs font-medium">{activeCount}</span>}
        </button>
      </div>

      {open && (
        <div id="filters" className="mt-3 grid grid-cols-2 gap-3 rounded-lg border border-border bg-surface p-3 sm:grid-cols-4 lg:grid-cols-7">
          <Field label="Type">
            {(p) => (
              <Select {...p} value={value("type")} onChange={(e) => update({ type: e.target.value })}>
                <option value="">Any</option>
                {EVENT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Status">
            {(p) => (
              <Select {...p} value={value("status")} onChange={(e) => update({ status: e.target.value })}>
                <option value="">Any</option>
                {EVENT_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Mode">
            {(p) => (
              <Select {...p} value={value("mode")} onChange={(e) => update({ mode: e.target.value })}>
                <option value="">Any</option>
                {EVENT_MODES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="City">
            {(p) => (
              <Select {...p} value={value("city")} onChange={(e) => update({ city: e.target.value })}>
                <option value="">Any</option>
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Fee">
            {(p) => (
              <Select {...p} value={value("fee")} onChange={(e) => update({ fee: e.target.value })}>
                <option value="">Any</option>
                <option value="free">Free</option>
                <option value="paid">Paid</option>
              </Select>
            )}
          </Field>
          <Field label="From">
            {(p) => <Input {...p} type="date" value={value("from")} onChange={(e) => update({ from: e.target.value })} />}
          </Field>
          <Field label="To">
            {(p) => <Input {...p} type="date" value={value("to")} onChange={(e) => update({ to: e.target.value })} />}
          </Field>
          {activeCount > 0 && (
            <button
              type="button"
              onClick={() => update(Object.fromEntries(FILTER_KEYS.map((k) => [k, null])))}
              className="col-span-full inline-flex items-center gap-1 justify-self-start text-sm text-text-2 hover:text-text"
            >
              <X className="size-3.5" aria-hidden />
              Clear filters
            </button>
          )}
        </div>
      )}
    </div>
  );
}
