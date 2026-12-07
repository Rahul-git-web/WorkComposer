import WorkComposerLoader from "@/components/loading/WorkComposerLoader";

type SettingsLoadingProps = {
  label?: string | undefined;
  subLabel?: string | undefined;
};

export default function SettingsLoading({
  label = "Fetching settings...",
  subLabel = "Please wait while we load your settings.",
}: SettingsLoadingProps) {
  return (
    <WorkComposerLoader
      variant="card"
      label={label}
      subLabel={subLabel}
      className="min-h-[300px] rounded-lg"
    />
  );
}
