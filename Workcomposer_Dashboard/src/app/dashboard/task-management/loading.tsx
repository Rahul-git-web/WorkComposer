import WorkComposerLoader from "@/components/loading/WorkComposerLoader";

export default function TaskManagementLoading() {
  return (
    <div className="p-4 sm:p-6">
      <WorkComposerLoader
        variant="card"
        label="Loading tasks..."
        subLabel="Syncing projects and boards"
        className="min-h-[340px]"
      />
    </div>
  );
}
