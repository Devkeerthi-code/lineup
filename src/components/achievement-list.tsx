import { Medal } from "lucide-react";
import { DemoBadge, StatusBadge, TypeBadge } from "@/components/badges";
import { formatDateWithYear } from "@/lib/time";
import type { Achievement } from "@/server/achievements";

export function AchievementStats({ won, shortlisted, participated }: { won: number; shortlisted: number; participated: number }) {
  const stats = [
    { label: "Won", value: won },
    { label: "Shortlisted", value: shortlisted },
    { label: "Took part", value: participated },
  ];
  return (
    <dl className="grid grid-cols-3 divide-x divide-border rounded-lg border border-border bg-surface">
      {stats.map((s) => (
        <div key={s.label} className="px-4 py-3">
          <dt className="text-xs text-text-3">{s.label}</dt>
          <dd className="text-xl font-semibold tabular-nums">{s.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function AchievementList({ items, showDemo }: { items: Achievement[]; showDemo: boolean }) {
  return (
    <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
      {items.map((a) => (
        <li key={a.id} className="flex items-start gap-3 px-4 py-3">
          {a.status === "WON" ? (
            <Medal className="mt-0.5 size-4 shrink-0 text-success" aria-label="Won" />
          ) : (
            <span className="mt-0.5 size-4 shrink-0" aria-hidden />
          )}
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 font-medium">
              {a.name}
              {showDemo && a.isDemo && <DemoBadge />}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-2">
              <TypeBadge type={a.type} />
              {a.college}
              {a.startsAt && <span>{formatDateWithYear(a.startsAt)}</span>}
            </div>
          </div>
          <StatusBadge status={a.status} />
        </li>
      ))}
    </ul>
  );
}
