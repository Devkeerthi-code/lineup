import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { AddEventForm } from "./add-event-form";

export const metadata: Metadata = { title: "Add event" };

export default function NewEventPage() {
  return (
    <div className="max-w-2xl">
      <PageHeader
        title="Add an event"
        description="Paste the notice or upload the poster. You'll check everything before it's saved."
      />
      <AddEventForm />
    </div>
  );
}
