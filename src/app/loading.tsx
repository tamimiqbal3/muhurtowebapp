import { Skeleton } from "@/components/ui/misc";

/** Shown the instant a page is tapped while it finishes loading — so navigation never feels stuck. */
export default function Loading() {
  return (
    <div role="status" aria-label="Loading">
      <div className="h-[46vh] min-h-[320px] w-full bg-[linear-gradient(120deg,#0a1633,#0d2a6b)]" />
      <div className="container-x space-y-4 pt-12">
        <Skeleton className="h-9 w-2/3 max-w-md" />
        <Skeleton className="h-4 w-full max-w-2xl" />
        <Skeleton className="h-4 w-5/6 max-w-xl" />
        <div className="grid gap-4 pt-6 sm:grid-cols-3"><Skeleton className="h-44" /><Skeleton className="h-44" /><Skeleton className="h-44" /></div>
      </div>
    </div>
  );
}
