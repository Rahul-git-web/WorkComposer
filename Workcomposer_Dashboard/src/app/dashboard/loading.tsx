import WorkComposerLoader from "@/components/loading/WorkComposerLoader";

export default function DashboardLoading() {
  return (
    <WorkComposerLoader
      variant="fullscreen"
      label="Loading workspace..."
      subLabel="Preparing your dashboard"
    />
  );
}
