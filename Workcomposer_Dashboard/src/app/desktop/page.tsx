"use client";

import dynamic from "next/dynamic";
import WorkComposerLoader from "@/components/loading/WorkComposerLoader";

const DesktopClient = dynamic(
    () => import("./DesktopClient"),
    {
        ssr: false,
        loading: () => (
            <WorkComposerLoader
                variant="fullscreen"
                label="Loading WorkComposer Desktop..."
                subLabel="Initializing your workspace"
            />
        ),
    }
);

export default function DesktopPage() {
    return <DesktopClient />;
}