"use client";

import { useCallback, useEffect, useState } from "react";
import API from "@/api";
import socket from "@/socket/socket";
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

    const fetchScreenshots = useCallback(
        async (isBackground = false) => {
            try {
                if (!isBackground) {
                    setLoading(true);
                }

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
                if (!isBackground) {
                    setLoading(false);
                }
            }
        },
        [startDate, endDate]
    );

    useEffect(() => {
        fetchScreenshots(false);
    }, [fetchScreenshots, refreshKey, timezone]);

    useEffect(() => {
        let debounceTimer: ReturnType<typeof setTimeout> | null = null;
        const scheduleRefresh = () => {
            if (debounceTimer) clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                fetchScreenshots(true);
            }, 500);
        };

        const handleVisibility = () => {
            if (document.visibilityState === "visible") {
                scheduleRefresh();
            }
        };

        socket.on("session:updated", scheduleRefresh);
        socket.on("tracking:started", scheduleRefresh);
        socket.on("tracking:stopped", scheduleRefresh);
        socket.on("connect", scheduleRefresh);
        window.addEventListener("focus", scheduleRefresh);
        document.addEventListener("visibilitychange", handleVisibility);

        return () => {
            if (debounceTimer) clearTimeout(debounceTimer);
            socket.off("session:updated", scheduleRefresh);
            socket.off("tracking:started", scheduleRefresh);
            socket.off("tracking:stopped", scheduleRefresh);
            socket.off("connect", scheduleRefresh);
            window.removeEventListener("focus", scheduleRefresh);
            document.removeEventListener("visibilitychange", handleVisibility);
        };
    }, [fetchScreenshots]);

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