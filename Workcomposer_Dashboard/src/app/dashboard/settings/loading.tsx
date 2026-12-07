import WorkComposerLoader from "@/components/loading/WorkComposerLoader";

export default function SettingsRouteLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      <WorkComposerLoader
        variant="card"
        label="Loading settings..."
        subLabel="Please wait while we load your preferences."
        className="min-h-[300px]"
      />
    </div>
  );
}
