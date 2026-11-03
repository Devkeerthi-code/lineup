import { Skeleton } from "@/components/ui/panel";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading draft">
      <Skeleton className="mb-6 h-4 w-24" />
      <Skeleton className="mb-2 h-5 w-20" />
      <Skeleton className="mb-6 h-8 w-2/3" />
      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <div className="flex flex-col gap-4">
          <Skeleton className="h-40" />
          <Skeleton className="h-56" />
        </div>
        <div className="flex flex-col gap-4">
          <Skeleton className="h-32" />
          <Skeleton className="h-40" />
        </div>
      </div>
    </div>
  );
}
