"use client";

import { useCallback, useEffect, useState } from "react";
import API from "@/api";
import socket from "@/socket/socket";
import AttendanceCard from "@/app/dashboard/time-tracking/attendance/AttendanceCard";
import type { ReportContentProps } from "../types";
import { formatDateForApi } from "@/utils/appTimezone";
import { useAppTimezone } from "@/hooks/useAppTimezone";
import WorkComposerLoader from "@/components/loading/WorkComposerLoader";

export default function AttendanceContent({
    reportRange,
    selectedTeams,
    selectedUsers,
    sortBy,
    order,
    refreshKey,
    isRefreshing,
    timezone: propTimezone,
}: ReportContentProps & {
    refreshKey?: number;
    isRefreshing?: boolean;
    timezone?: string;
}) {
    const defaultTimezone = useAppTimezone();
    const timezone = propTimezone || defaultTimezone;

    const [users, setUsers] = useState<any[]>([]);
    const [allUsers, setAllUsers] = useState<any[]>([]);
    const [loading, setLoading] = useState<boolean>(true);

    const fetchAllUsers = useCallback(async () => {
        try {
            const res = await API.get("/users/all-users", {
                params: {
                    page: 1,
                    limit: 1000,
                },
            });
            setAllUsers(
                Array.isArray(res.data.users)
                    ? res.data.users
                    : Array.isArray(res.data)
                    ? res.data
                    : []
            );
        } catch (error) {
            console.error("ERROR FETCHING USERS:", error);
            setAllUsers([]);
        }
    }, []);

    useEffect(() => {
        let mounted = true;
        API.get("/users/all-users", {
            params: {
                page: 1,
                limit: 1000,
            },
        })
            .then((res) => {
                if (!mounted) return;
                setAllUsers(
                    Array.isArray(res.data.users)
                        ? res.data.users
                        : Array.isArray(res.data)
                        ? res.data
                        : []
                );
            })
            .catch((error) => {
                console.error("ERROR FETCHING USERS:", error);
                if (mounted) setAllUsers([]);
            });
        return () => {
            mounted = false;
        };
    }, []);

    const fetchAttendance = useCallback(async (isBackground = false) => {
        try {
            if (!isBackground) {
                setLoading(true);
            }
            const startDate = formatDateForApi(reportRange.startDate, timezone);
            const endDate = formatDateForApi(reportRange.endDate, timezone);

            const userIds = (selectedUsers || [])
                .map((u: any) => u?._id || u?.id)
                .filter(Boolean)
                .join(",");

            const teamIds = (selectedTeams || [])
                .map((team: any) =>
                    typeof team === "object" ? team?._id || team?.id : team
                )
                .filter(Boolean)
                .join(",");

            const { data } = await API.get("/attendance", {
                params: {
                    startDate,
                    endDate,
                    users: userIds,
                    teams: teamIds,
                    sortBy,
                    order,
                },
            });

            setUsers(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error("ATTENDANCE ERROR:", error);
            if (!isBackground) {
                setUsers([]);
            }
        } finally {
            if (!isBackground) {
                setLoading(false);
            }
        }
    }, [reportRange, selectedUsers, selectedTeams, sortBy, order, timezone]);

    useEffect(() => {
        fetchAttendance(false);
    }, [fetchAttendance, refreshKey]);

    useEffect(() => {
        let debounceTimer: ReturnType<typeof setTimeout> | null = null;
        const scheduleRefresh = () => {
            if (debounceTimer) clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                fetchAttendance(true);
            }, 400);
        };

        const handleUserRefresh = () => {
            scheduleRefresh();
            fetchAllUsers();
        };

        const handleVisibility = () => {
            if (document.visibilityState === "visible") {
                scheduleRefresh();
            }
        };

        socket.on("timerStarted", scheduleRefresh);
        socket.on("timerStopped", scheduleRefresh);
        socket.on("tracking:started", scheduleRefresh);
        socket.on("tracking:stopped", scheduleRefresh);
        socket.on("tracking:status", scheduleRefresh);
        socket.on("session:updated", scheduleRefresh);
        socket.on("profile-updated", handleUserRefresh);
        socket.on("user:updated", handleUserRefresh);
        socket.on("roles-updated", handleUserRefresh);
        socket.on("connect", scheduleRefresh);
        window.addEventListener("focus", scheduleRefresh);
        document.addEventListener("visibilitychange", handleVisibility);

        return () => {
            if (debounceTimer) clearTimeout(debounceTimer);
            socket.off("timerStarted", scheduleRefresh);
            socket.off("timerStopped", scheduleRefresh);
            socket.off("tracking:started", scheduleRefresh);
            socket.off("tracking:stopped", scheduleRefresh);
            socket.off("tracking:status", scheduleRefresh);
            socket.off("session:updated", scheduleRefresh);
            socket.off("profile-updated", handleUserRefresh);
            socket.off("user:updated", handleUserRefresh);
            socket.off("roles-updated", handleUserRefresh);
            socket.off("connect", scheduleRefresh);
            window.removeEventListener("focus", scheduleRefresh);
            document.removeEventListener("visibilitychange", handleVisibility);
        };
    }, [fetchAttendance, fetchAllUsers]);

    if (loading || isRefreshing) {
        return (
            <WorkComposerLoader
                variant="card"
                label="Fetching content..."
                subLabel="Please wait while we update the attendance"
                className="min-h-[300px] rounded-lg"
            />
        );
    }

    return (
        <AttendanceCard
            users={users}
            allUsers={allUsers}
            reportRange={reportRange}
            selectedUsers={selectedUsers}
            selectedTeams={selectedTeams}
        />
    );
}