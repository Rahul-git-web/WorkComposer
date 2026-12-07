"use client";

import { useEffect, useState } from "react";
import API from "@/api";
import AttendanceCard from "./AttendanceCard";
import { useTimeTracking } from "@/context/TimeTrackingContext";
import { formatDateForApi } from "@/utils/appTimezone";
import WorkComposerLoader from "@/components/loading/WorkComposerLoader";

export default function Page() {
    const {
        reportRange,
        setReportRange,
        selectedTeams,
        selectedUsers,
        sortBy,
        order,
        refreshKey,
        isRefreshing,
        timezone,
    } = useTimeTracking();

    const [users, setUsers] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [allUsers, setAllUsers] = useState<any[]>([]);

    useEffect(() => {
        const fetchAllUsers = async () => {
            try {
                const { data } = await API.get("/users/all-users");
                setAllUsers(data);
            } catch (error) {
                console.error("FAILED TO FETCH USERS:", error);
            }
        };

        fetchAllUsers();
    }, []);

    useEffect(() => {
        const fetchAttendance = async () => {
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

                // Convert team objects OR string IDs into IDs
                const teamIds = selectedTeams
                    .map((team: any) =>
                        typeof team === "string"
                            ? team
                            : team?._id
                    )
                    .filter(Boolean);

                // Convert selected users into IDs
                const userIds = selectedUsers
                    .map((user: any) =>
                        typeof user === "string"
                            ? user
                            : user?._id
                    )
                    .filter(Boolean);

                const params = {
                    startDate,
                    endDate,
                    users: userIds.join(","),
                    teams: teamIds.join(","),
                    sortBy,
                    order,
                };

                const { data } = await API.get(
                    "/attendance",
                    {
                        params,
                    }
                );

                setUsers(Array.isArray(data) ? data : []);
            } catch (error: any) {
                setUsers([]);
            } finally {
                setLoading(false);
            }
        };

        fetchAttendance();
    }, [
        reportRange.startDate,
        reportRange.endDate,
        reportRange.type,
        selectedUsers,
        selectedTeams,
        sortBy,
        order,
        refreshKey,
        timezone
    ]);

    return (
        <>
            {loading || isRefreshing ? (
                <WorkComposerLoader
                    variant="card"
                    label="Fetching content..."
                    subLabel="Please wait while we update the attendance"
                    className="min-h-[300px] rounded-lg"
                />
            ) : (
                <AttendanceCard
                    users={users}
                    allUsers={allUsers}
                    reportRange={reportRange}
                    selectedUsers={selectedUsers}
                    selectedTeams={selectedTeams}
                />
            )}
        </>
    );
}