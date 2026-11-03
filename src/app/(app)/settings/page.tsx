import { Download, LogOut } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { Button, buttonClass } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { isEmailConfigured } from "@/lib/notify/email";
import { requireUser } from "@/lib/session";
import { signOutAction } from "@/server/actions/auth";
import { PushSettings } from "./push-settings";
import { DemoControls, EmailToggle, NameForm } from "./settings-controls";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const settings = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    select: {
      emailReminders: true,
      _count: { select: { pushSubscriptions: true, events: { where: { isDemo: true } } } },
    },
  });

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <PageHeader title="Settings" />

      <Panel title="Phone reminders" description="Sent 3 days, 24 hours and 3 hours before each registration and round deadline.">
        <PushSettings vapidPublicKey={env().VAPID_PUBLIC_KEY ?? null} hasOtherDevices={settings._count.pushSubscriptions > 0} />
        {settings._count.pushSubscriptions > 0 && (
          <p className="mt-3 text-xs text-text-3">
            Reminders are on for {settings._count.pushSubscriptions} device{settings._count.pushSubscriptions === 1 ? "" : "s"}.
          </p>
        )}
      </Panel>

      <Panel>
        <EmailToggle enabled={settings.emailReminders} configured={isEmailConfigured()} />
        <p className="mt-3 text-xs text-text-3">Emails go to {user.email}. Your teammates get reminders too, on their own devices.</p>
      </Panel>

      <Panel title="Account">
        <div className="flex flex-col gap-4">
          <NameForm name={user.name ?? ""} />
          <form action={signOutAction}>
            <Button type="submit" size="sm">
              <LogOut aria-hidden />
              Sign out
            </Button>
          </form>
        </div>
      </Panel>

      <Panel title="Export">
        <div className="flex flex-col items-start gap-2">
          <p className="text-sm text-text-2">Download every event you can see, with deadlines in IST, as a spreadsheet.</p>
          <a href="/api/export/csv" className={buttonClass("secondary", "sm")}>
            <Download aria-hidden />
            Download CSV
          </a>
        </div>
      </Panel>

      <Panel title="Demo data" description="Sample events to try Lineup with. They're labelled DEMO and never send reminders.">
        <DemoControls hasDemo={settings._count.events > 0} />
      </Panel>
    </div>
  );
}
