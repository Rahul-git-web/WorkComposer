"use client";

import { useEffect, useState } from "react";
import type { ReportContentProps } from "../types";
import API from "@/api";
import ProjectTrackingCard from "@/app/dashboard/time-tracking/project-tracking/ProjectTrackingCard";
import { useProject } from "@/context/ProjectContext";
import { formatDateForApi } from "@/utils/appTimezone";
import WorkComposerLoader from "@/components/loading/WorkComposerLoader";

export default function ProjectTrackingContent({
    reportRange,
    selectedTeams,
    selectedUsers,
    sortBy,
    order,
    refreshKey,
    isRefreshing,
    timezone,
}: ReportContentProps & {
    refreshKey: number;
    isRefreshing: boolean;
    timezone: string;
}) {

    const [trackingData, setTrackingData] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);

    const { selectedProject } = useProject();


    useEffect(() => {
        const fetchProjectTracking = async () => {
            try {
                setLoading(true);

                const startDate = formatDateForApi(
                    reportRange.startDate,
                    timezone
                );

                const endDate = formatDateForApi(
                    reportRange.endDate,
                    timezone
                );

                const { data } = await API.get("/project-tracking", {
                    params: {
                        startDate,
                        endDate,
                        teams: selectedTeams
                            .map((team: any) =>
                                typeof team === "object" ? team?._id || team?.id : team
                            )
                            .filter(Boolean)
                            .join(","),
                        users: selectedUsers
                            .map((u: any) => u?._id || u?.id)
                            .filter(Boolean)
                            .join(","),
                        sortBy,
                        order,
                    },
                });

                setTrackingData(data);
            } catch (err) {
                console.error(err);
            } finally {
                setLoading(false);
            }
        };
        fetchProjectTracking();
    }, [
        reportRange,
        selectedTeams,
        selectedUsers,
        sortBy,
        order,
        refreshKey,
        timezone,
    ]);;

    return (
        <>
            {loading || isRefreshing ? (
                <WorkComposerLoader
                    variant="card"
                    label="Fetching content..."
                    subLabel="Please wait while we update the project tracking"
                    className="min-h-[300px] rounded-lg"
                />
            ) : (
                <ProjectTrackingCard
                    trackingData={trackingData}
                    reportRange={reportRange}
                    selectedUsers={selectedUsers}
                    selectedTeams={selectedTeams}
                    timezone={timezone}
                />
            )}
        </>
    );
}