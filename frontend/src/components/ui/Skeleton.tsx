interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className = '' }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`skeleton-shimmer rounded-input ${className}`}
    />
  );
}

export function ProductCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="bg-surface border border-border rounded-card shadow-card overflow-hidden flex flex-col"
    >
      <Skeleton className="w-full aspect-[4/3] rounded-none" />
      <div className="p-3 flex flex-col gap-3">
        <Skeleton className="h-6 w-3/4" />
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-7 w-24" />
          <Skeleton className="h-11 w-11 rounded-pill" />
        </div>
      </div>
    </div>
  );
}
