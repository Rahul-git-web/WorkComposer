"use client";

import { Play, Pause, Square, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
    useTheme,
    getTimerBarThemeVisuals,
    TimerBarLiveEffects,
} from "@/context/ThemeContext";

type BarStatus = "working" | "break" | "idle" | "stopped";

export default function TrackingBar() {
    const [seconds, setSeconds] = useState(0);
    const [status, setStatus] = useState<BarStatus>("stopped");
    const [isStopping, setIsStopping] = useState(false);
    const stopResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const { effectiveTheme, timerBarTheme } = useTheme();
    const visuals = getTimerBarThemeVisuals(timerBarTheme, effectiveTheme);

    useEffect(() => {
        let baseSeconds = 0;
        let lastWorkSeconds = 0;
        let lastBreakSeconds = 0;
        let lastReceivedAt = 0;
        let currentStatus: BarStatus = "stopped";
        let mounted = true;

        const updateTimer = (forceExact = false) => {
            if (currentStatus === "stopped" || currentStatus === "idle") {
                setSeconds(baseSeconds);
                return;
            }

            if (forceExact || !lastReceivedAt) {
                setSeconds(baseSeconds);
                return;
            }

            const elapsedMs = Date.now() - lastReceivedAt;
            // Stay locked to incoming 1s tracking-update payloads unless updates pause (> 1.5s)
            if (elapsedMs < 1500) {
                return;
            }

            const elapsedSinceUpdate = Math.max(0, Math.floor(elapsedMs / 1000));
            setSeconds(baseSeconds + elapsedSinceUpdate);
        };

        const applyTrackingData = (data: any) => {
            if (!data || !mounted) return;
            const rawStatus = String(data?.status || "").toLowerCase();
            const isIdle = rawStatus === "idle" || Boolean(data?.isIdle);
            const isBreak =
                !isIdle &&
                (Boolean(data?.isOnBreak) ||
                    rawStatus === "break" ||
                    rawStatus === "paused");
            const isWorking =
                !isIdle &&
                !isBreak &&
                (Boolean(data?.isTracking) || rawStatus === "working");

            currentStatus = isIdle
                ? "idle"
                : isBreak
                ? "break"
                : isWorking
                ? "working"
                : "stopped";

            const incomingWork =
                data?.displayedWorkSeconds ?? data?.todayWorkSeconds;
            if (incomingWork !== undefined && incomingWork !== null) {
                lastWorkSeconds = Number(incomingWork) || 0;
            }

            const incomingBreak =
                data?.displayedBreakSeconds ?? data?.todayBreakSeconds;
            if (incomingBreak !== undefined && incomingBreak !== null) {
                lastBreakSeconds = Number(incomingBreak) || 0;
            }

            baseSeconds = isBreak ? lastBreakSeconds : lastWorkSeconds;
            lastReceivedAt = Date.now();

            setStatus(currentStatus);
            if (currentStatus === "stopped") {
                if (stopResetTimerRef.current) {
                    clearTimeout(stopResetTimerRef.current);
                    stopResetTimerRef.current = null;
                }
                setIsStopping(false);
            }
            updateTimer(true);
        };

        const electronAPI = window.electronAPI as any;
        electronAPI?.getTrackingBarState?.()
            ?.then((initialState: any) => {
                if (initialState) {
                    applyTrackingData(initialState);
                }
            })
            ?.catch(() => {});

        const removeListener = window.electronAPI?.onTrackingUpdate?.(applyTrackingData);

        const interval = setInterval(() => updateTimer(false), 1000);

        return () => {
            mounted = false;
            clearInterval(interval);
            if (stopResetTimerRef.current) {
                clearTimeout(stopResetTimerRef.current);
                stopResetTimerRef.current = null;
            }
            removeListener?.();
        };
    }, []);

    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;

    const time = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;

    const handleStopClick = () => {
        if (status === "stopped" || isStopping) return;
        setIsStopping(true);
        if (stopResetTimerRef.current) {
            clearTimeout(stopResetTimerRef.current);
        }
        stopResetTimerRef.current = setTimeout(() => {
            setIsStopping(false);
            stopResetTimerRef.current = null;
        }, 1500);
        window.electronAPI?.stopTrackingFromBar?.();
    };

    return (
        <div
            className="wc-tracking-bar-shell fixed inset-0 w-full h-full overflow-hidden bg-transparent select-none flex items-center justify-center"
            style={
                {
                    WebkitAppRegion: "drag",
                } as any
            }
        >
            <style jsx>{`
                :global(nextjs-portal),
                :global([data-nextjs-toast]),
                :global([data-next-badge-root]) {
                    display: none !important;
                }
                @keyframes wcBarFloat {
                    0%, 100% {
                        transform: translateY(0px) scale(1);
                    }
                    50% {
                        transform: translateY(-1.5px) scale(1.06);
                    }
                }
                @keyframes wcBarSway {
                    0%, 100% {
                        transform: rotate(-5deg) translateY(0px);
                    }
                    50% {
                        transform: rotate(5deg) translateY(-1px);
                    }
                }
                @keyframes wcBarBreathe {
                    0%, 100% {
                        opacity: 0.72;
                        transform: scale(0.95);
                    }
                    50% {
                        opacity: 1;
                        transform: scale(1.03);
                    }
                }
                .wc-emoji-working {
                    animation: wcBarFloat 2s ease-in-out infinite;
                }
                .wc-emoji-break {
                    animation: wcBarSway 2.4s ease-in-out infinite;
                }
                .wc-emoji-idle {
                    animation: wcBarBreathe 2.8s ease-in-out infinite;
                }
                @media (prefers-reduced-motion: reduce) {
                    .wc-emoji-working,
                    .wc-emoji-break,
                    .wc-emoji-idle {
                        animation: none;
                    }
                }
            `}</style>

            <div
                data-timer-theme={timerBarTheme}
                className={`relative w-full h-[36px] rounded-xl border backdrop-blur-2xl flex items-center justify-between gap-2 px-2.5 overflow-hidden transition-colors duration-300 ${visuals.cardClass}`}
            >
                {/* Ambient Glow Spheres */}
                <div className={`pointer-events-none absolute -left-6 -top-8 h-20 w-20 rounded-full blur-xl ${visuals.orbClasses[0]}`} />
                <div className={`pointer-events-none absolute left-1/3 -bottom-8 h-20 w-24 rounded-full blur-xl ${visuals.orbClasses[1]}`} />
                <div className={`pointer-events-none absolute right-12 -top-6 h-16 w-16 rounded-full blur-lg ${visuals.orbClasses[2]}`} />
                <div className={`pointer-events-none absolute -right-6 -bottom-6 h-20 w-20 rounded-full blur-xl ${visuals.orbClasses[3]}`} />

                {/* Live Elemental Theme Animation Layer */}
                <TimerBarLiveEffects theme={timerBarTheme} />

                {/* Top Theme Border Accent */}
                <div className={`pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r ${visuals.topAccentClass}`} />

                {/* Left: Indicator, Timer, and Status */}
                <div className="relative z-10 flex items-center gap-2 min-w-0 overflow-hidden">
                    {/* Glowing status pill */}
                    <div
                        className={`relative flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
                            status === "break"
                                ? visuals.breakIconBoxClass
                                : status === "idle" || status === "stopped"
                                ? visuals.stoppedIconBoxClass
                                : visuals.workingIconBoxClass
                        }`}
                    >
                        {status === "break" ? (
                            <Pause
                                size={10}
                                fill="currentColor"
                                className={visuals.breakIconClass}
                            />
                        ) : status === "idle" || status === "stopped" ? (
                            <Square
                                size={9}
                                fill="currentColor"
                                className={visuals.stoppedIconClass}
                            />
                        ) : (
                            <Play
                                size={10}
                                fill="currentColor"
                                className={`${visuals.workingIconClass} translate-x-[0.5px]`}
                            />
                        )}
                    </div>

                    {/* Timer */}
                    <span className={`font-mono text-[14px] leading-none font-bold tracking-wide tabular-nums ${visuals.timerTextClass}`}>
                        {time}
                    </span>

                    {/* Status Badge with Subtle Animated State Emoji */}
                    {status === "break" ? (
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider whitespace-nowrap ${visuals.breakBadgeClass}`}>
                            <span className="relative flex h-1.5 w-1.5 shrink-0">
                                <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-amber-400" />
                            </span>
                            <span
                                aria-hidden="true"
                                className="wc-emoji-break motion-reduce:animate-none inline-flex w-3 items-center justify-center text-xs leading-none"
                            >
                                ☕
                            </span>
                            <span>Break</span>
                        </span>
                    ) : status === "idle" ? (
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider whitespace-nowrap ${visuals.stoppedBadgeClass}`}>
                            <span
                                aria-hidden="true"
                                className="wc-emoji-idle motion-reduce:animate-none inline-flex w-3 items-center justify-center text-xs leading-none"
                            >
                                🌙
                            </span>
                            <span>Idle</span>
                        </span>
                    ) : status === "stopped" ? (
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider whitespace-nowrap ${visuals.stoppedBadgeClass}`}>
                            <span
                                aria-hidden="true"
                                className="wc-emoji-idle motion-reduce:animate-none inline-flex w-3 items-center justify-center text-xs leading-none"
                            >
                                ⏸️
                            </span>
                            <span>Stopped</span>
                        </span>
                    ) : (
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider whitespace-nowrap ${visuals.workingBadgeClass}`}>
                            <span className="relative flex h-1.5 w-1.5 shrink-0">
                                <span className={`animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full opacity-75 ${visuals.workingDotClass}`} />
                                <span className={`relative inline-flex rounded-full h-1.5 w-1.5 ${visuals.workingDotClass}`} />
                            </span>
                            <span
                                aria-hidden="true"
                                className="wc-emoji-working motion-reduce:animate-none inline-flex w-3 items-center justify-center text-xs leading-none"
                            >
                                💻
                            </span>
                            <span>Working</span>
                        </span>
                    )}
                </div>

                {/* Right: Actions Container */}
                <div
                    className={`relative z-10 flex items-center gap-0.5 shrink-0 rounded-lg border p-0.5 backdrop-blur-md ${visuals.actionsBoxClass}`}
                    style={
                        {
                            WebkitAppRegion: "no-drag",
                        } as any
                    }
                >
                    {/* Stop Button */}
                    <button
                        type="button"
                        aria-label="Stop tracking"
                        disabled={status === "stopped" || isStopping}
                        onClick={handleStopClick}
                        title={
                            status === "stopped"
                                ? "Tracking stopped"
                                : isStopping
                                ? "Stopping..."
                                : "Stop tracking"
                        }
                        style={{ WebkitAppRegion: "no-drag" } as any}
                        className={`group h-6 w-6 flex items-center justify-center rounded-md bg-transparent enabled:active:scale-90 transition-all duration-150 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${visuals.stopHoverClass}`}
                    >
                        <Square
                            size={9}
                            fill="currentColor"
                            className={`transition-colors duration-150 ${visuals.actionIconClass}`}
                        />
                    </button>

                    {/* Divider */}
                    <div className={`h-3 w-px ${visuals.dividerClass}`} />

                    {/* Expand Button */}
                    <button
                        type="button"
                        aria-label="Open dashboard"
                        onClick={() => {
                            window.electronAPI?.openMainWindow?.();
                        }}
                        title="Open dashboard"
                        style={{ WebkitAppRegion: "no-drag" } as any}
                        className={`group h-6 w-6 flex items-center justify-center rounded-md bg-transparent active:scale-90 transition-all duration-150 cursor-pointer ${visuals.expandHoverClass}`}
                    >
                        <ChevronRight
                            size={12}
                            className={`transition-transform duration-150 group-hover:translate-x-0.5 ${visuals.actionIconClass}`}
                        />
                    </button>
                </div>
            </div>
        </div>
    );
}