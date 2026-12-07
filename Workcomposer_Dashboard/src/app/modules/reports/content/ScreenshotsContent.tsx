"use client";

import { useEffect, useState } from "react";
import API from "@/api";
import type { ReportContentProps } from "../types";
import ScreenshotCard from "@/app/dashboard/time-tracking/screenshots/ScreenShotsCard";
import { formatDateForApi } from "@/utils/appTimezone";

import { useTimeTracking } from "@/context/TimeTrackingContext";
import WorkComposerLoader from "@/components/loading/WorkComposerLoader";

export default function ScreenshotsContent({
    reportRange,
    selectedTeams,
    selectedUsers,
    sortBy,
    order,
    refreshKey,
    isRefreshing,
    timezone,
    users: usersProp,
}: ReportContentProps & {
    refreshKey: number;
    isRefreshing: boolean;
    timezone: string;
    users?: any[];
}) {

    let contextUsers: any[] = [];
    try {
        const timeTracking = useTimeTracking();
        if (timeTracking?.users) {
            contextUsers = timeTracking.users;
        }
    } catch {
        // Outside TimeTrackingContext
    }

    const resolvedUsers = usersProp ?? contextUsers;

    const [screenshots, setScreenshots] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);

    const startDate = formatDateForApi(
        reportRange.startDate,
        timezone
    );

    const endDate = formatDateForApi(
        reportRange.endDate,
        timezone
    );

    useEffect(() => {
        const fetchScreenshots = async () => {
            try {
                setLoading(true);

                const { data } = await API.get("/screenshots", {
                    params: {
                        startDate,
                        endDate,
                    },
                });

                setScreenshots(data.screenshots);
            } catch (err) {
                console.error(err);
            } finally {
                setLoading(false);
            }
        };

        fetchScreenshots();
    }, [startDate, endDate, refreshKey, timezone]);

    return (
        <>
            {loading || isRefreshing ? (
                <WorkComposerLoader
                    variant="card"
                    label="Fetching content..."
                    subLabel="Please wait while we update the screenshots"
                    className="min-h-[300px] rounded-lg"
                />
            ) : (
                <ScreenshotCard
                    screenshots={screenshots}
                    selectedUsers={selectedUsers}
                    sortBy={sortBy}
                    order={order}
                    startDate={startDate}
                    endDate={endDate}
                    timezone={timezone}
                    users={resolvedUsers}
                />
            )}
        </>
    );
}