import { cn } from "@/lib/utils";

export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("animate-pulse rounded-xl bg-white/[0.06]", className)}
      {...props}
    />
  );
}

export function ArtistSkeleton() {
  return (
    <div className="space-y-6 py-4">
      <div className="relative rounded-3xl overflow-hidden p-8">
        <Skeleton className="absolute inset-0 rounded-none" />
        <div className="relative z-10 flex flex-col sm:flex-row gap-6 items-center sm:items-end">
          <Skeleton className="w-40 h-40 rounded-full flex-shrink-0" />
          <div className="space-y-3 text-center sm:text-left">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-3 w-32" />
          </div>
        </div>
      </div>
      <div className="space-y-2 px-1">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 py-2">
            <Skeleton className="w-5 h-3" />
            <Skeleton className="w-10 h-10 rounded-lg flex-shrink-0" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-3/4" />
              <Skeleton className="h-2.5 w-1/3" />
            </div>
            <Skeleton className="w-10 h-3" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function AlbumSkeleton() {
  return (
    <div className="space-y-6 py-4">
      <div className="flex flex-col sm:flex-row gap-6 items-center sm:items-end">
        <Skeleton className="w-48 h-48 rounded-2xl flex-shrink-0" />
        <div className="space-y-3 text-center sm:text-left">
          <Skeleton className="h-3 w-12" />
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-3 w-40" />
          <Skeleton className="h-3 w-28" />
        </div>
      </div>
      <div className="space-y-2 px-1">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 py-2">
            <Skeleton className="w-5 h-3" />
            <Skeleton className="w-10 h-10 rounded-lg flex-shrink-0" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-3/4" />
              <Skeleton className="h-2.5 w-1/3" />
            </div>
            <Skeleton className="w-10 h-3" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function HomeSkeleton() {
  return (
    <div className="space-y-6 py-4">
      <Skeleton className="h-6 w-40" />
      <div className="flex gap-3 overflow-hidden">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="w-36 h-20 rounded-2xl flex-shrink-0" />
        ))}
      </div>
      <Skeleton className="h-5 w-32" />
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="aspect-square rounded-2xl" />
            <Skeleton className="h-3 w-3/4" />
            <Skeleton className="h-2.5 w-1/2" />
          </div>
        ))}
      </div>
    </div>
  );
}
