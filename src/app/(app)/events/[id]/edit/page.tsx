import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EventForm } from "@/components/event-form";
import { PageHeader } from "@/components/page-header";
import { can } from "@/lib/access";
import { eventToForm } from "@/lib/events/form";
import { requireUser } from "@/lib/session";
import { updateEventAction } from "@/server/actions/events";
import { getEventForUser } from "@/server/events";

export const metadata: Metadata = { title: "Edit event" };

export default async function EditEventPage(props: PageProps<"/events/[id]/edit">) {
  const user = await requireUser();
  const { id } = await props.params;
  const found = await getEventForUser(user.id, id);
  if (!found || !can(found.role, "editDetails")) notFound();

  return (
    <div className="max-w-3xl">
      <PageHeader title="Edit event" description={found.event.name} />
      <EventForm
        initial={eventToForm(found.event)}
        action={updateEventAction.bind(null, found.event.id)}
        submitLabel="Save changes"
        cancelHref={`/events/${found.event.id}`}
      />
    </div>
  );
}
