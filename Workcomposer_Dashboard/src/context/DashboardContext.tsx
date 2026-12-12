"use client";

import {
    createContext,
    useContext,
} from "react";
import socket from "@/socket/socket";

type DashboardUser = {
    _id: string;
    id?: string;
    firstName: string;
    lastName: string;
    email: string;
    screenshotAccess?: "none" | "view" | string;
    reportAccess?: "none" | "own" | "managed" | "all" | string;
    name?: string;
    avatar: string;
    role: string;
    reportTimezone: string;
    breakStartTime?: string | Date | null;
    isTracking?: boolean;
    isOnBreak?: boolean;
    trackingStatus?: string;
    manager?: {
        _id?: string;
        id?: string;
        firstName?: string;
        lastName?: string;
        email?: string;
    } | null;
    managers?: Array<{
        _id?: string;
        id?: string;
        firstName?: string;
        lastName?: string;
        email?: string;
    } | string>;
    permissions?: string[];
    manageUsers?: boolean;
    organization?: {
        name: string;
        timezone: string;
    };
};

type DashboardContextType = {
    user: DashboardUser | null;
    refreshUser: () => Promise<void>;
    loading?: boolean;
};

export const subscribeDashboardUpdates = (
    refreshUser: () => Promise<void>,
    currentUserId?: string | null
) => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const scheduleRefresh = () => {
        if (timer) {
            clearTimeout(timer);
        }
        timer = setTimeout(() => {
            refreshUser();
        }, 250);
    };

    const handleGlobalSync = () => {
        scheduleRefresh();
    };

    const handleScopedUserSync = (payload?: any) => {
        const targetId = payload?.userId ? String(payload.userId) : "";
        if (currentUserId && targetId && targetId !== String(currentUserId)) {
            return;
        }
        scheduleRefresh();
    };

    socket.on("organization-updated", handleGlobalSync);
    socket.on("roles-updated", handleGlobalSync);
    socket.on("profile-updated", handleScopedUserSync);
    socket.on("user:updated", handleScopedUserSync);
    socket.on("tracking:started", handleScopedUserSync);
    socket.on("tracking:stopped", handleScopedUserSync);
    socket.on("tracking:status", handleScopedUserSync);
    socket.on("session:updated", handleScopedUserSync);

    return () => {
        if (timer) {
            clearTimeout(timer);
        }
        socket.off("organization-updated", handleGlobalSync);
        socket.off("roles-updated", handleGlobalSync);
        socket.off("profile-updated", handleScopedUserSync);
        socket.off("user:updated", handleScopedUserSync);
        socket.off("tracking:started", handleScopedUserSync);
        socket.off("tracking:stopped", handleScopedUserSync);
        socket.off("tracking:status", handleScopedUserSync);
        socket.off("session:updated", handleScopedUserSync);
    };
};

const DashboardContext =
    createContext<DashboardContextType | null>(null);

export const useDashboard = () => {
    const context = useContext(DashboardContext);

    if (!context) {
        throw new Error(
            "useDashboard must be used inside DashboardContext.Provider"
        );
    }

    return context;
};

export default DashboardContext;