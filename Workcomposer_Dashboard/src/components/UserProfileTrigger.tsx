"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import API from "@/api";
import socket from "@/socket/socket";
import UserProfileModal from "@/components/UserProfilemodal";
import { mapUserToProfileData } from "@/utils/mapUserToProfileData";
import toast from "react-hot-toast";

type Props = {
    user: any;
    children: React.ReactNode;
    className?: string;
    trackingStatus?: string;
};

export default function UserProfileTrigger({
    user,
    children,
    className = "",
    trackingStatus,
}: Props) {
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [profileUser, setProfileUser] = useState<any>(null);
    const activeRequestIdRef = useRef<number>(0);

    const userId = user?._id || user?.id;
    const normalizedUserId = userId ? String(userId) : "";

    const loadProfile = useCallback(
        async (silent = false) => {
            if (!normalizedUserId) return;
            if (!silent && loading) return;

            const requestId = ++activeRequestIdRef.current;

            if (!silent) {
                setOpen(true);
                setLoading(true);
            }

            try {
                const { data } = await API.get(`/users/profile/${normalizedUserId}`);

                if (requestId === activeRequestIdRef.current) {
                    const stripOwnerManagers = (list: unknown) =>
                        Array.isArray(list)
                            ? list.filter(
                                (m: any) =>
                                    !(
                                        typeof m === "object" &&
                                        m !== null &&
                                        String(m.role || "").toLowerCase() === "owner"
                                    )
                            )
                            : [];

                    const resolvedManagers = data
                        ? Array.isArray(data.managers)
                            ? stripOwnerManagers(data.managers)
                            : data.manager
                              ? stripOwnerManagers([data.manager])
                              : Array.isArray(user?.managers) && user.managers.length > 0
                                ? stripOwnerManagers(user.managers)
                                : []
                        : [];

                    const resolvedProfile = data
                        ? {
                            ...data,
                            managers: resolvedManagers,
                            manager: resolvedManagers[0] || null,
                        }
                        : data;
                    setProfileUser(resolvedProfile);
                }
            } catch (error: any) {
                if (requestId === activeRequestIdRef.current && !silent) {
                    setOpen(false);
                    setProfileUser(null);

                    if (error?.response?.status === 403) {
                        const message =
                            error?.response?.data?.message ||
                            "You do not have permission to view this profile.";
                        toast.error(message);
                    } else if (error?.response?.status === 404) {
                        toast.error("User profile not found.");
                    } else {
                        console.error(
                            "FAILED TO FETCH USER PROFILE:",
                            error?.response?.data || error
                        );
                        toast.error("Failed to load user profile.");
                    }
                }
            } finally {
                if (requestId === activeRequestIdRef.current && !silent) {
                    setLoading(false);
                }
            }
        },
        [normalizedUserId, loading, user]
    );

    useEffect(() => {
        if (!open || !normalizedUserId) return;

        let debounceTimer: ReturnType<typeof setTimeout> | null = null;
        const scheduleSilentRefresh = () => {
            if (debounceTimer) clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                loadProfile(true);
            }, 300);
        };

        const handleTargetEvent = (payload?: any) => {
            const eventUserId = payload?.userId ? String(payload.userId) : "";
            if (eventUserId && eventUserId !== normalizedUserId) {
                return;
            }
            scheduleSilentRefresh();
        };

        const handleFocusOrReconnect = () => {
            scheduleSilentRefresh();
        };

        const handleVisibility = () => {
            if (document.visibilityState === "visible") {
                scheduleSilentRefresh();
            }
        };

        socket.on("tracking:started", handleTargetEvent);
        socket.on("tracking:stopped", handleTargetEvent);
        socket.on("tracking:status", handleTargetEvent);
        socket.on("session:updated", handleTargetEvent);
        socket.on("profile-updated", handleTargetEvent);
        socket.on("user:updated", handleTargetEvent);
        socket.on("roles-updated", handleFocusOrReconnect);
        socket.on("connect", handleFocusOrReconnect);
        window.addEventListener("focus", handleFocusOrReconnect);
        document.addEventListener("visibilitychange", handleVisibility);

        return () => {
            if (debounceTimer) clearTimeout(debounceTimer);
            socket.off("tracking:started", handleTargetEvent);
            socket.off("tracking:stopped", handleTargetEvent);
            socket.off("tracking:status", handleTargetEvent);
            socket.off("session:updated", handleTargetEvent);
            socket.off("profile-updated", handleTargetEvent);
            socket.off("user:updated", handleTargetEvent);
            socket.off("roles-updated", handleFocusOrReconnect);
            socket.off("connect", handleFocusOrReconnect);
            window.removeEventListener("focus", handleFocusOrReconnect);
            document.removeEventListener("visibilitychange", handleVisibility);
        };
    }, [open, normalizedUserId, loadProfile]);

    if (!user) {
        return <>{children}</>;
    }

    const handleOpenProfile = () => {
        void loadProfile(false);
    };

    const handleClose = () => {
        // Increment requestId to cancel any in-flight response from applying
        activeRequestIdRef.current++;
        setOpen(false);
        setProfileUser(null);
        setLoading(false);
    };

    return (
        <>
            <button
                type="button"
                onClick={handleOpenProfile}
                disabled={loading}
                className={`${className} ${loading ? "cursor-wait" : ""}`}
                title="View profile"
            >
                {children}
            </button>

            <UserProfileModal
                open={open}
                onClose={handleClose}
                loading={loading}
                user={
                    profileUser
                        ? mapUserToProfileData(profileUser, trackingStatus)
                        : undefined
                }
            />
        </>
    );
}
