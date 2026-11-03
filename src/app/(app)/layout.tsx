import { LogOut } from "lucide-react";
import Link from "next/link";
import { BottomNav, SidebarNav } from "@/components/app-nav";
import { LogoMark } from "@/components/logo";
import { displayName, requireUser } from "@/lib/session";
import { signOutAction } from "@/server/actions/auth";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();

  return (
    <div className="md:grid md:min-h-dvh md:grid-cols-[220px_1fr]">
      <aside className="hidden border-r border-border bg-surface md:flex md:flex-col md:gap-6 md:px-3 md:py-4 md:sticky md:top-0 md:h-dvh">
        <Link href="/" className="flex items-center gap-2 px-2.5 font-semibold">
          <LogoMark />
          Lineup
        </Link>
        <SidebarNav />
        <div className="mt-auto border-t border-border px-2.5 pt-3">
          <p className="truncate text-sm font-medium">{displayName(user)}</p>
          <p className="truncate text-xs text-text-3">{user.email}</p>
          <form action={signOutAction}>
            <button type="submit" className="mt-2 inline-flex items-center gap-1.5 text-xs text-text-2 hover:text-text">
              <LogOut className="size-3.5" aria-hidden />
              Sign out
            </button>
          </form>
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex h-12 items-center border-b border-border bg-surface px-4 md:hidden">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <LogoMark className="size-5" />
          Lineup
        </Link>
      </header>

      <main className="min-w-0 px-4 pt-5 pb-24 md:px-8 md:pt-8 md:pb-12">
        <div className="mx-auto max-w-5xl">{children}</div>
      </main>
      <BottomNav />
    </div>
  );
}
