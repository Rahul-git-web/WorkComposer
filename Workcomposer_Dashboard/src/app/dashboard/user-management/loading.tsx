import {
  SkeletonKpiGrid,
  SkeletonTableRows,
} from "@/components/loading/SectionSkeleton";

export default function UserManagementLoading() {
  return (
    <div className="space-y-5 p-4 sm:p-6">
      <SkeletonKpiGrid count={3} />
      <div className="rounded-2xl border border-[var(--surface-border,#e2e8f0)] bg-[var(--surface-bg,#ffffff)] dark:border-[#22324D] dark:bg-[#0F172A]">
        <SkeletonTableRows rows={6} columns={5} />
      </div>
    </div>
  );
}
