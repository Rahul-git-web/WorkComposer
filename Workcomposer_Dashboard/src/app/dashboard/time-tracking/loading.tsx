import {
  SkeletonChartCard,
  SkeletonKpiGrid,
} from "@/components/loading/SectionSkeleton";

export default function TimeTrackingLoading() {
  return (
    <div className="space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <SkeletonKpiGrid count={4} />
      <SkeletonChartCard heightClass="h-72" />
    </div>
  );
}
