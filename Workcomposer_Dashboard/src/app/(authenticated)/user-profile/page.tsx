"use client";

import { useState } from "react";
import UserProfileModal from "@/components/UserProfilemodal";
import WorkComposerLoader from "@/components/loading/WorkComposerLoader";
import { useDashboard } from "@/context/DashboardContext";
import { mapUserToProfileData } from "@/utils/mapUserToProfileData";

export default function Page() {
    const [open, setOpen] = useState(false);

    const { user } = useDashboard();

    if (!user) {
        return (
            <WorkComposerLoader
                variant="fullscreen"
                label="Loading profile..."
                subLabel="Please wait while we prepare your profile."
            />
        );
    }

    const profileUser = mapUserToProfileData(user);

    return (
        <main className="flex min-h-screen items-center justify-center bg-gray-100 dark:bg-slate-900">
            <button
                onClick={() => setOpen(true)}
                className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
            >
                View Profile
            </button>

            <UserProfileModal
                open={open}
                onClose={() => setOpen(false)}
                user={profileUser}
            />
        </main>
    );
}