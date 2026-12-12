"use client";

import { io, Socket } from "socket.io-client";

const PUBLIC_NON_REDIRECT_PREFIXES = [
    "/docs",
    "/developer-api",
    "/authenticate",
    "/accept-invite",
    "/verify-email-change",
];

/**
 * Returns true for public routes that should not trigger session-invalidation redirects,
 * background authenticated theme fetches, or anonymous socket connections.
 */
export const isPublicNonRedirectRoute = (pathname?: string): boolean => {
    if (!pathname) {
        return false;
    }

    const normalized =
        pathname.length > 1 && pathname.endsWith("/")
            ? pathname.slice(0, -1)
            : pathname;

    if (normalized === "/") {
        return true;
    }

    return PUBLIC_NON_REDIRECT_PREFIXES.some(
        (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`)
    );
};

const CONNECT_ERROR_LOG_COOLDOWN_MS = 60_000;

let lastConnectErrorKey = "";
let lastConnectErrorLogAt = 0;

function resolveSocketUrl(): string {
    const rawCandidate =
        process.env.NEXT_PUBLIC_SOCKET_URL ||
        process.env.NEXT_PUBLIC_API_ORIGIN ||
        process.env.NEXT_PUBLIC_BACKEND_URL ||
        process.env.NEXT_PUBLIC_API_URL ||
        "";

    const trimmed = rawCandidate.trim().replace(/\/+$/, "");
    if (trimmed) {
        return trimmed.endsWith("/api") ? trimmed.slice(0, -4) : trimmed;
    }

    if (
        typeof window !== "undefined" &&
        window.location?.origin &&
        !window.location.hostname.includes("localhost") &&
        window.location.hostname !== "127.0.0.1"
    ) {
        return window.location.origin;
    }

    return "http://localhost:5000";
}

function isAuthSocketError(message?: string): boolean {
    if (!message) {
        return false;
    }
    return (
        message === "TOKEN_EXPIRED" ||
        message === "Unauthorized" ||
        message.startsWith("Unauthorized") ||
        message === "Invalid token" ||
        message === "User not found" ||
        message === "User organization missing"
    );
}

function isTransientSocketError(message?: string): boolean {
    if (!message) {
        return false;
    }
    const lower = message.toLowerCase();
    return (
        lower === "timeout" ||
        lower.includes("poll error") ||
        lower.includes("websocket error") ||
        lower.includes("transport") ||
        lower.includes("xhr") ||
        lower.includes("network")
    );
}

const socket: Socket = io(resolveSocketUrl(), {
    withCredentials: true,
    autoConnect: false,
    transports: ["polling", "websocket"],
    timeout: 15000,
    reconnection: true,
    reconnectionDelay: 2000,
    reconnectionDelayMax: 30000,
});

/**
 * Disconnect socket and clear authentication payload.
 */
export const disconnectSocket = () => {
    if (typeof window === "undefined") {
        return;
    }

    try {
        socket.auth = {};
        if (socket.connected) {
            socket.disconnect();
        }
    } catch (err) {
        console.error("SOCKET DISCONNECT ERROR:", err);
    }
};

/**
 * Reconnect Socket.IO with a specific access token or resolve from Electron / localStorage.
 */
export const reconnectSocketWithToken = async (explicitToken?: string) => {
    if (typeof window === "undefined") {
        return;
    }

    let token: string | null = explicitToken || null;

    /*
     * Electron resolution if explicit token not provided
     */
    if (!token && window.electronAPI?.getToken) {
        try {
            token = await window.electronAPI.getToken();
        } catch (error) {
            console.error(
                "FAILED TO GET ELECTRON TOKEN:",
                error
            );
        }
    }

    /*
     * Web fallback resolution if explicit token not provided
     */
    if (!token && !window.electronAPI && typeof localStorage !== "undefined") {
        token =
            localStorage.getItem("accessToken") ||
            localStorage.getItem("token");
    }

    if (socket.connected) {
        socket.disconnect();
    }

    if (!token && window.electronAPI) {
        socket.auth = {};
        console.warn(
            "SOCKET: NO AUTH TOKEN AVAILABLE"
        );
        return;
    }

    socket.auth = token ? { token } : {};

    socket.connect();
};

export const initializeSocket = async () => {
    if (typeof window === "undefined") {
        return;
    }

    if (isPublicNonRedirectRoute(window.location?.pathname)) {
        const hasStoredToken =
            typeof localStorage !== "undefined" &&
            Boolean(
                localStorage.getItem("accessToken") ||
                    localStorage.getItem("token")
            );
        if (!hasStoredToken) {
            return;
        }
    }

    await reconnectSocketWithToken();
};

let activeOrganizationId: string | null = null;

export const joinOrganizationRoom = (organizationId?: string | null) => {
    const normalized = organizationId ? String(organizationId) : null;
    activeOrganizationId = normalized;
    if (normalized && socket.connected) {
        socket.emit("joinOrganization", normalized);
    }
};

/*
 * Socket connected
 */
socket.on("connect", () => {
    lastConnectErrorKey = "";
    lastConnectErrorLogAt = 0;
    if (activeOrganizationId) {
        socket.emit("joinOrganization", activeOrganizationId);
    }
    console.info(
        "FRONTEND SOCKET CONNECTED:",
        socket.id
    );
});

/*
 * Socket disconnected
 */
socket.on("disconnect", (reason) => {
    console.info(
        "FRONTEND SOCKET DISCONNECTED:",
        reason
    );
});

/*
 * Socket connection error
 */
socket.on("connect_error", (error) => {
    const message = error?.message || "unknown";

    if (isAuthSocketError(message)) {
        console.warn("SOCKET AUTH FAILED:", message);

        /*
         * Stop Socket.IO from repeatedly
         * reconnecting with an invalid or expired token.
         */
        socket.disconnect();

        return;
    }

    const now = Date.now();
    if (
        message === lastConnectErrorKey &&
        now - lastConnectErrorLogAt < CONNECT_ERROR_LOG_COOLDOWN_MS
    ) {
        return;
    }
    lastConnectErrorKey = message;
    lastConnectErrorLogAt = now;

    if (isTransientSocketError(message)) {
        console.warn("SOCKET CONNECT RETRYING:", message);
        return;
    }

    console.error("SOCKET CONNECT ERROR:", message);
});

/*
 * Electron token refresh listener
 */
if (
    typeof window !== "undefined" &&
    window.electronAPI?.onTokenRefreshed
) {
    window.electronAPI.onTokenRefreshed((newToken) => {
        if (!newToken) {
            console.warn(
                "SOCKET: TOKEN REFRESH FAILED"
            );
            disconnectSocket();
            return;
        }

        console.info(
            "SOCKET: TOKEN REFRESHED"
        );

        void reconnectSocketWithToken(newToken);
    });
}

/*
 * Electron logout listener
 */
if (
    typeof window !== "undefined" &&
    window.electronAPI?.onElectronLoggedOut
) {
    window.electronAPI.onElectronLoggedOut(() => {
        disconnectSocket();
    });
}

/*
 * Electron device remote sign-out listener
 */
if (
    typeof window !== "undefined" &&
    window.electronAPI?.onDeviceSignedOut
) {
    window.electronAPI.onDeviceSignedOut(() => {
        disconnectSocket();
    });
}

/*
 * Initialize after the browser/Electron window exists.
 */
if (typeof window !== "undefined") {
    void initializeSocket();
}

export default socket;
