import type { EventMode, EventStatus, EventType } from "@/generated/prisma/enums";
import { isEventMode, isEventStatus, isEventType } from "@/lib/event-meta";
import { isValidDateString, isValidMonthKey, monthKeyOf, todayIst } from "@/lib/time";

export type DashboardView = "timeline" | "list" | "calendar";

export type DashboardQuery = {
  view: DashboardView;
  month: string;
  filters: {
    q?: string;
    type?: EventType;
    mode?: EventMode;
    city?: string;
    fee?: "free" | "paid";
    status?: EventStatus;
    from?: string;
    to?: string;
  };
};

type Params = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;

/** Reads dashboard state from the URL, ignoring anything invalid. */
export function parseDashboardQuery(params: Params, now = new Date()): DashboardQuery {
  const view = first(params.view);
  const month = first(params.month);
  const type = first(params.type);
  const mode = first(params.mode);
  const status = first(params.status);
  const fee = first(params.fee);
  const from = first(params.from);
  const to = first(params.to);

  return {
    view: view === "list" || view === "calendar" ? view : "timeline",
    month: month && isValidMonthKey(month) ? month : monthKeyOf(todayIst(now)),
    filters: {
      q: first(params.q)?.slice(0, 100),
      type: type && isEventType(type) ? type : undefined,
      mode: mode && isEventMode(mode) ? mode : undefined,
      status: status && isEventStatus(status) ? status : undefined,
      city: first(params.city)?.slice(0, 100),
      fee: fee === "free" || fee === "paid" ? fee : undefined,
      from: from && isValidDateString(from) ? from : undefined,
      to: to && isValidDateString(to) ? to : undefined,
    },
  };
}

export function activeFilterCount(filters: DashboardQuery["filters"]): number {
  return Object.entries(filters).filter(([key, value]) => key !== "q" && value !== undefined).length;
}
