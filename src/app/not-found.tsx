import { LinkButton } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-start justify-center px-4">
      <p className="text-sm font-medium text-text-3">404</p>
      <h1 className="mt-1 text-xl font-semibold">We can&apos;t find that page</h1>
      <p className="mt-1 text-sm text-text-2">
        It may have been deleted, or it belongs to a team you&apos;re not part of.
      </p>
      <LinkButton href="/" className="mt-5">
        Back to Coming up
      </LinkButton>
    </div>
  );
}
