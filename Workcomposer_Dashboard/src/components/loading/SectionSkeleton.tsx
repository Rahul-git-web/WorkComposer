import React from "react";

export function SkeletonBlock({
  className = "",
}: {
  className?: string | undefined;
}) {
  return (
    <div
      aria-hidden="true"
      className={`wc-shimmer rounded-lg bg-slate-200 dark:bg-[#1E293B] ${className}`.trim()}
    />
  );
}

export function SkeletonKpiGrid({
  count = 4,
  className = "",
}: {
  count?: number | undefined;
  className?: string | undefined;
}) {
  return (
    <div
      aria-hidden="true"
      className={`grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 ${className}`.trim()}
    >
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="rounded-2xl border border-[var(--surface-border,#e2e8f0)] bg-[var(--surface-bg,#ffffff)] p-5 shadow-xs dark:border-[#22324D] dark:bg-[#0F172A]"
        >
          <div className="flex items-center justify-between">
            <SkeletonBlock className="h-3.5 w-24" />
            <SkeletonBlock className="h-8 w-8 rounded-xl" />
          </div>
          <SkeletonBlock className="mt-4 h-7 w-28" />
          <SkeletonBlock className="mt-2.5 h-3 w-36" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonTableRows({
  rows = 5,
  columns = 4,
  className = "",
}: {
  rows?: number | undefined;
  columns?: number | undefined;
  className?: string | undefined;
}) {
  return (
    <div
      role="status"
      aria-label="Loading records"
      className={`w-full space-y-3 p-4 ${className}`.trim()}
    >
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <div
          key={rowIdx}
          className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 bg-slate-50/60 px-4 py-3 dark:border-[#22324D]/70 dark:bg-[#1E293B]/40"
        >
          {Array.from({ length: columns }).map((__, colIdx) => (
            <SkeletonBlock
              key={colIdx}
              className={`h-4 ${
                colIdx === 0
                  ? "w-40"
                  : colIdx === columns - 1
                  ? "w-20"
                  : "w-28 flex-1 max-w-[160px]"
              }`}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function SkeletonChartCard({
  className = "",
  heightClass = "h-64",
}: {
  className?: string | undefined;
  heightClass?: string | undefined;
}) {
  return (
    <div
      role="status"
      aria-label="Loading chart"
      className={`rounded-2xl border border-[var(--surface-border,#e2e8f0)] bg-[var(--surface-bg,#ffffff)] p-5 shadow-xs dark:border-[#22324D] dark:bg-[#0F172A] ${className}`.trim()}
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="space-y-2">
          <SkeletonBlock className="h-4 w-36" />
          <SkeletonBlock className="h-3 w-52" />
        </div>
        <SkeletonBlock className="h-8 w-20 rounded-lg" />
      </div>
      <SkeletonBlock className={`w-full rounded-xl ${heightClass}`} />
    </div>
  );
}
