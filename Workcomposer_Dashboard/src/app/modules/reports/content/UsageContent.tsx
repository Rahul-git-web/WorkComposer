"use client";

import { useCallback, useEffect, useState } from "react";
import API from "@/api";
import type { ReportContentProps } from "../types";
import WebAppUsageCard from "@/app/dashboard/time-tracking/usage/WebAppUsageCard";
import { formatDateForApi } from "@/utils/appTimezone";
import WorkComposerLoader from "@/components/loading/WorkComposerLoader";

export default function UsageContent({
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

    const [usageData, setUsageData] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [allUsers, setAllUsers] = useState<any[]>([]);

    const fetchAllUsers = async () => {
        try {
            const { data } = await API.get("/users/all-users", {
                params: {
                    page: 1,
                    limit: 1000,
                },
            });

            const users = Array.isArray(data?.users)
                ? data.users
                : Array.isArray(data)
                    ? data
                    : [];

            setAllUsers(users);
        } catch (err) {
            console.error("FAILED TO FETCH USERS:", err);
            setAllUsers([]);
        }
    };

    useEffect(() => {
        fetchAllUsers();
    }, []);

    const fetchUsage = useCallback(async (showSpinner = true) => {
        try {
            if (showSpinner) {
                setLoading(true);
            }

            const startDate = formatDateForApi(
                reportRange.startDate,
                timezone
            );

            const endDate = formatDateForApi(
                reportRange.endDate,
                timezone
            );

            const { data } = await API.get("/usage", {
                params: {
                    startDate,
                    endDate,
                    users: selectedUsers
                        .map((u: any) => u?._id || u?.id)
                        .filter(Boolean)
                        .join(","),
                    teams: selectedTeams
                        .map((team: any) =>
                            typeof team === "object" ? team?._id || team?.id : team
                        )
                        .filter(Boolean)
                        .join(","),
                    sortBy,
                    order,
                },
            });

            setUsageData(data);
        } catch (err) {
            console.error(err);
        } finally {
            if (showSpinner) {
                setLoading(false);
            }
        }
    }, [reportRange, selectedUsers, selectedTeams, sortBy, order, timezone]);

    useEffect(() => {
        fetchUsage(true);
    }, [fetchUsage, refreshKey]);

    useEffect(() => {
        const selectedDate = formatDateForApi(
            reportRange.startDate,
            timezone
        );

        const today = formatDateForApi(
            new Date(),
            timezone
        );

        if (selectedDate !== today) {
            return;
        }

        const interval = setInterval(() => {
            fetchUsage(false);
        }, 30000);

        return () => clearInterval(interval);

    }, [reportRange, timezone, fetchUsage]);

    return (
        <>
            {loading || isRefreshing ? (
                <WorkComposerLoader
                    variant="card"
                    label="Fetching content..."
                    subLabel="Please wait while we update the usage"
                    className="min-h-[300px] rounded-lg"
                />
            ) : (
                <WebAppUsageCard
                    usageData={usageData}
                    allUsers={allUsers}
                    reportRange={reportRange}
                    selectedUsers={selectedUsers}
                    selectedTeams={selectedTeams}
                    timezone={timezone}
                />
            )}
        </>
    );
}