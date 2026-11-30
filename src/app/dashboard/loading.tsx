import { Skeleton } from "@/components/ui/misc";

/** Dashboard sections open instantly; their content fills in here. */
export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="space-y-3">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-28" />
      <Skeleton className="h-28" />
    </div>
  );
}
