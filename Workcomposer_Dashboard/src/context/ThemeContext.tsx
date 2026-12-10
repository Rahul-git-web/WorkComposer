"use client";

import React, {
    createContext,
    useContext,
    useEffect,
    useState,
    useCallback,
    useMemo,
    useId,
} from "react";
import API from "@/api";
import socket, { isPublicNonRedirectRoute } from "@/socket/socket";

export type ThemeMode = "system" | "light" | "dark";
export type EffectiveTheme = "light" | "dark";
export type TimerBarTheme = "default" | "fire" | "air" | "water";

export interface ThemeContextValue {
    themeMode: ThemeMode;
    effectiveTheme: EffectiveTheme;
    setThemeMode: (mode: ThemeMode) => void;
    timerBarTheme: TimerBarTheme;
    setTimerBarTheme: (theme: TimerBarTheme) => void;
}

const SHARED_STORAGE_KEY = "workcomposer_theme";
const LEGACY_STORAGE_KEY = "workcomposer_desktop_theme";
const TIMER_BAR_STORAGE_KEY = "workcomposer_timer_theme";

export function isValidTimerBarTheme(val: unknown): val is TimerBarTheme {
    return val === "default" || val === "fire" || val === "air" || val === "water";
}

export interface TimerBarThemeMeta {
    id: TimerBarTheme;
    label: string;
    subtitle: string;
}

export const TIMER_BAR_THEME_OPTIONS: TimerBarThemeMeta[] = [
    { id: "default", label: "Default", subtitle: "Follows app light/dark theme" },
    { id: "fire", label: "Fire", subtitle: "Warm ember & crimson glow" },
    { id: "air", label: "Air", subtitle: "Crisp sky mist & breeze" },
    { id: "water", label: "Water", subtitle: "Deep ocean & aqua flow" },
];

export interface TimerBarThemeVisuals {
    cardClass: string;
    topAccentClass: string;
    orbClasses: [string, string, string, string];
    shimmerClass: string;
    timerTextClass: string;
    workingIconBoxClass: string;
    workingIconClass: string;
    breakIconBoxClass: string;
    breakIconClass: string;
    stoppedIconBoxClass: string;
    stoppedIconClass: string;
    workingBadgeClass: string;
    workingDotClass: string;
    breakBadgeClass: string;
    stoppedBadgeClass: string;
    actionsBoxClass: string;
    dividerClass: string;
    actionIconClass: string;
    stopHoverClass: string;
    expandHoverClass: string;
}

export function getTimerBarThemeVisuals(
    theme: TimerBarTheme,
    effectiveTheme: EffectiveTheme
): TimerBarThemeVisuals {
    if (theme === "fire") {
        return {
            cardClass:
                "border-amber-400/35 bg-gradient-to-r from-[#160503]/95 via-[#320a05]/95 to-[#1d0608]/95 shadow-[0_8px_24px_-6px_rgba(127,29,29,0.78),0_0_0_1px_rgba(251,146,60,0.18)_inset] text-amber-50",
            topAccentClass: "from-amber-300/80 via-orange-500/90 to-rose-500/80",
            orbClasses: [
                "bg-orange-600/30",
                "bg-rose-600/25",
                "bg-amber-500/25",
                "bg-red-600/30",
            ],
            shimmerClass:
                "wc-bar-shimmer-fire bg-gradient-to-r from-transparent via-amber-400/20 to-transparent",
            timerTextClass: "text-amber-50 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]",
            workingIconBoxClass:
                "bg-orange-500/25 border-orange-400/50 shadow-[0_0_14px_rgba(249,115,22,0.45)]",
            workingIconClass: "text-amber-200",
            breakIconBoxClass:
                "bg-amber-500/25 border-amber-300/45 shadow-[0_0_14px_rgba(245,158,11,0.35)]",
            breakIconClass: "text-amber-200",
            stoppedIconBoxClass: "bg-stone-500/25 border-stone-400/35",
            stoppedIconClass: "text-stone-300",
            workingBadgeClass:
                "bg-gradient-to-r from-orange-500/30 to-rose-500/30 text-amber-100 border border-orange-400/45 shadow-[0_0_10px_rgba(249,115,22,0.28)]",
            workingDotClass: "bg-amber-400",
            breakBadgeClass:
                "bg-amber-500/25 text-amber-100 border border-amber-400/40",
            stoppedBadgeClass:
                "bg-stone-500/25 text-stone-200 border border-stone-400/30",
            actionsBoxClass:
                "border-orange-300/25 bg-black/40 shadow-[inset_0_1px_1px_rgba(255,255,255,0.08)]",
            dividerClass: "bg-orange-200/20",
            actionIconClass: "text-amber-100/95",
            stopHoverClass:
                "enabled:hover:bg-rose-500/30 group-enabled:group-hover:text-rose-200 group-enabled:group-hover:drop-shadow-[0_0_8px_rgba(244,63,94,0.8)]",
            expandHoverClass:
                "hover:bg-amber-500/25 group-hover:text-amber-200",
        };
    }

    if (theme === "air") {
        return {
            cardClass:
                "border-sky-300/80 bg-gradient-to-r from-[#f2faff]/96 via-[#e3f3fe]/96 to-[#edf3ff]/96 shadow-[0_8px_22px_-6px_rgba(14,116,144,0.22),0_0_0_1px_rgba(255,255,255,0.9)_inset] text-slate-900",
            topAccentClass: "from-sky-300/85 via-cyan-300/85 to-indigo-300/85",
            orbClasses: [
                "bg-sky-300/40",
                "bg-cyan-200/40",
                "bg-indigo-200/35",
                "bg-blue-200/40",
            ],
            shimmerClass:
                "wc-bar-shimmer-air bg-gradient-to-r from-transparent via-white/65 to-transparent",
            timerTextClass: "text-slate-900 drop-shadow-[0_1px_2px_rgba(255,255,255,0.9)]",
            workingIconBoxClass:
                "bg-sky-500/15 border-sky-400/50 shadow-[0_0_10px_rgba(56,189,248,0.22)]",
            workingIconClass: "text-sky-700",
            breakIconBoxClass:
                "bg-amber-500/15 border-amber-400/50 shadow-[0_0_10px_rgba(245,158,11,0.2)]",
            breakIconClass: "text-amber-700",
            stoppedIconBoxClass: "bg-slate-200/85 border-slate-300",
            stoppedIconClass: "text-slate-600",
            workingBadgeClass:
                "bg-sky-100/95 text-sky-900 border border-sky-300/80 shadow-[0_1px_2px_rgba(255,255,255,0.6)]",
            workingDotClass: "bg-emerald-500",
            breakBadgeClass:
                "bg-amber-100/95 text-amber-900 border border-amber-300/80",
            stoppedBadgeClass:
                "bg-slate-200/90 text-slate-700 border border-slate-300/80",
            actionsBoxClass:
                "border-sky-300/65 bg-white/80 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9)]",
            dividerClass: "bg-sky-300/70",
            actionIconClass: "text-slate-800",
            stopHoverClass:
                "enabled:hover:bg-rose-500/15 group-enabled:group-hover:text-rose-600",
            expandHoverClass:
                "hover:bg-sky-500/15 group-hover:text-sky-700",
        };
    }

    if (theme === "water") {
        return {
            cardClass:
                "border-cyan-400/35 bg-gradient-to-r from-[#031622]/95 via-[#06293d]/95 to-[#051d33]/95 shadow-[0_8px_24px_-6px_rgba(8,51,68,0.82),0_0_0_1px_rgba(34,211,238,0.18)_inset] text-cyan-50",
            topAccentClass: "from-teal-300/75 via-cyan-400/85 to-sky-400/75",
            orbClasses: [
                "bg-cyan-400/25",
                "bg-teal-400/25",
                "bg-sky-400/20",
                "bg-blue-500/25",
            ],
            shimmerClass:
                "wc-bar-shimmer-water bg-gradient-to-r from-transparent via-cyan-300/20 to-transparent",
            timerTextClass: "text-cyan-50 drop-shadow-[0_2px_8px_rgba(0,0,0,0.88)]",
            workingIconBoxClass:
                "bg-cyan-500/20 border-cyan-400/45 shadow-[0_0_14px_rgba(34,211,238,0.35)]",
            workingIconClass: "text-cyan-200",
            breakIconBoxClass:
                "bg-amber-500/20 border-amber-400/40 shadow-[0_0_14px_rgba(245,158,11,0.35)]",
            breakIconClass: "text-amber-300",
            stoppedIconBoxClass: "bg-slate-500/25 border-slate-400/35",
            stoppedIconClass: "text-slate-300",
            workingBadgeClass:
                "bg-gradient-to-r from-cyan-500/25 to-teal-500/25 text-cyan-100 border border-cyan-400/45 shadow-[0_0_10px_rgba(34,211,238,0.22)]",
            workingDotClass: "bg-teal-300",
            breakBadgeClass:
                "bg-gradient-to-r from-amber-500/20 to-orange-500/20 text-amber-200 border border-amber-400/35",
            stoppedBadgeClass:
                "bg-slate-500/25 text-slate-200 border border-slate-400/30",
            actionsBoxClass:
                "border-cyan-300/25 bg-black/35 shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]",
            dividerClass: "bg-cyan-200/20",
            actionIconClass: "text-cyan-100/95",
            stopHoverClass:
                "enabled:hover:bg-rose-500/25 group-enabled:group-hover:text-rose-300 group-enabled:group-hover:drop-shadow-[0_0_8px_rgba(244,63,94,0.8)]",
            expandHoverClass:
                "hover:bg-cyan-500/25 group-hover:text-cyan-200",
        };
    }

    // "default": Adapts cleanly to app light/dark theme
    if (effectiveTheme === "light") {
        return {
            cardClass:
                "border-slate-200/90 bg-gradient-to-r from-white/95 via-slate-50/95 to-indigo-50/95 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18),0_0_0_1px_rgba(255,255,255,0.85)_inset] text-slate-900",
            topAccentClass: "from-indigo-400/65 via-blue-400/65 to-indigo-500/65",
            orbClasses: [
                "bg-indigo-300/30",
                "bg-blue-200/35",
                "bg-violet-200/30",
                "bg-sky-200/35",
            ],
            shimmerClass: "",
            timerTextClass: "text-slate-900",
            workingIconBoxClass:
                "bg-indigo-50 border-indigo-200 shadow-[0_0_10px_rgba(99,102,241,0.18)]",
            workingIconClass: "text-indigo-600",
            breakIconBoxClass:
                "bg-amber-50 border-amber-200 shadow-[0_0_10px_rgba(245,158,11,0.18)]",
            breakIconClass: "text-amber-600",
            stoppedIconBoxClass: "bg-slate-100 border-slate-200",
            stoppedIconClass: "text-slate-500",
            workingBadgeClass:
                "bg-indigo-50 text-indigo-700 border border-indigo-200",
            workingDotClass: "bg-emerald-500",
            breakBadgeClass:
                "bg-amber-50 text-amber-700 border border-amber-200",
            stoppedBadgeClass:
                "bg-slate-100 text-slate-600 border border-slate-200",
            actionsBoxClass:
                "border-slate-200/90 bg-slate-100/80 shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)]",
            dividerClass: "bg-slate-300/80",
            actionIconClass: "text-slate-600",
            stopHoverClass:
                "enabled:hover:bg-rose-500/15 group-enabled:group-hover:text-rose-600",
            expandHoverClass:
                "hover:bg-indigo-500/15 group-hover:text-indigo-600",
        };
    }

    return {
        cardClass:
            "border-white/15 bg-gradient-to-r from-[#0f172a]/95 via-[#261042]/90 to-[#110f36]/95 shadow-[0_8px_24px_-6px_rgba(0,0,0,0.65),0_0_0_1px_rgba(255,255,255,0.08)_inset] text-white",
        topAccentClass: "from-cyan-400/50 via-fuchsia-400/60 to-indigo-400/60",
        orbClasses: [
            "bg-cyan-500/30",
            "bg-fuchsia-500/30",
            "bg-violet-500/30",
            "bg-indigo-500/30",
        ],
        shimmerClass: "",
        timerTextClass: "text-slate-100 drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]",
        workingIconBoxClass:
            "bg-indigo-500/20 border-indigo-400/40 shadow-[0_0_14px_rgba(99,102,241,0.35)]",
        workingIconClass: "text-indigo-300",
        breakIconBoxClass:
            "bg-amber-500/20 border-amber-400/40 shadow-[0_0_14px_rgba(245,158,11,0.35)]",
        breakIconClass: "text-amber-300",
        stoppedIconBoxClass: "bg-slate-500/20 border-slate-400/30",
        stoppedIconClass: "text-slate-300",
        workingBadgeClass:
            "bg-gradient-to-r from-indigo-500/20 to-violet-500/20 text-indigo-300 border border-indigo-400/30 shadow-[0_0_10px_rgba(99,102,241,0.2)]",
        workingDotClass: "bg-emerald-400",
        breakBadgeClass:
            "bg-gradient-to-r from-amber-500/20 to-orange-500/20 text-amber-300 border border-amber-400/30 shadow-[0_0_10px_rgba(245,158,11,0.2)]",
        stoppedBadgeClass:
            "bg-slate-500/20 text-slate-300 border border-slate-400/30",
        actionsBoxClass:
            "border-white/10 bg-black/30 shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]",
        dividerClass: "bg-white/15",
        actionIconClass: "text-slate-300",
        stopHoverClass:
            "enabled:hover:bg-rose-500/25 group-enabled:group-hover:text-rose-300 group-enabled:group-hover:drop-shadow-[0_0_8px_rgba(244,63,94,0.8)]",
        expandHoverClass:
            "hover:bg-indigo-500/25 group-hover:text-indigo-200",
    };
}

const FIRE_EMBERS = [
    { left: "6%", width: 2.2, height: 3.8, duration: "1.9s", delay: "-0.3s", swayA: "4px", swayB: "-3px", glow: "rgba(249,115,22,0.85)" },
    { left: "13%", width: 2.8, height: 4.6, duration: "2.3s", delay: "-1.4s", swayA: "-5px", swayB: "4px", glow: "rgba(251,191,36,0.9)" },
    { left: "21%", width: 1.8, height: 3.2, duration: "1.7s", delay: "-0.8s", swayA: "3px", swayB: "-4px", glow: "rgba(245,158,11,0.85)" },
    { left: "29%", width: 3.0, height: 5.0, duration: "2.9s", delay: "-2.1s", swayA: "-4px", swayB: "5px", glow: "rgba(239,68,68,0.8)" },
    { left: "37%", width: 2.0, height: 3.6, duration: "2.1s", delay: "-0.5s", swayA: "5px", swayB: "-3px", glow: "rgba(251,146,60,0.9)" },
    { left: "45%", width: 2.6, height: 4.4, duration: "1.8s", delay: "-1.1s", swayA: "-3px", swayB: "4px", glow: "rgba(253,224,71,0.9)" },
    { left: "53%", width: 2.2, height: 3.8, duration: "2.7s", delay: "-1.9s", swayA: "4px", swayB: "-5px", glow: "rgba(249,115,22,0.85)" },
    { left: "62%", width: 3.1, height: 5.2, duration: "2.2s", delay: "-0.7s", swayA: "-5px", swayB: "3px", glow: "rgba(251,191,36,0.88)" },
    { left: "70%", width: 1.9, height: 3.3, duration: "1.6s", delay: "-1.2s", swayA: "3px", swayB: "-4px", glow: "rgba(249,115,22,0.85)" },
    { left: "78%", width: 2.7, height: 4.5, duration: "2.5s", delay: "-1.8s", swayA: "-4px", swayB: "5px", glow: "rgba(239,68,68,0.82)" },
    { left: "86%", width: 2.1, height: 3.7, duration: "2.0s", delay: "-0.4s", swayA: "4px", swayB: "-3px", glow: "rgba(253,224,71,0.88)" },
    { left: "93%", width: 2.5, height: 4.2, duration: "2.6s", delay: "-2.3s", swayA: "-3px", swayB: "4px", glow: "rgba(251,146,60,0.85)" },
];

const AIR_MOTES = [
    { top: "18%", size: 2.5, duration: "4.1s", delay: "-0.6s", y1: "-4px", y2: "2px", blur: 0, opacity: 0.9 },
    { top: "34%", size: 4.0, duration: "6.7s", delay: "-2.3s", y1: "3px", y2: "-3px", blur: 1.2, opacity: 0.55 },
    { top: "52%", size: 2.2, duration: "3.7s", delay: "-1.4s", y1: "-3px", y2: "4px", blur: 0, opacity: 0.92 },
    { top: "68%", size: 3.5, duration: "5.9s", delay: "-3.8s", y1: "4px", y2: "-2px", blur: 1.0, opacity: 0.5 },
    { top: "26%", size: 2.0, duration: "4.7s", delay: "-2.9s", y1: "2px", y2: "-4px", blur: 0, opacity: 0.85 },
    { top: "78%", size: 2.8, duration: "4.3s", delay: "-0.9s", y1: "-3px", y2: "2px", blur: 0, opacity: 0.88 },
    { top: "44%", size: 4.2, duration: "7.1s", delay: "-4.5s", y1: "-2px", y2: "3px", blur: 1.4, opacity: 0.45 },
    { top: "60%", size: 2.3, duration: "3.9s", delay: "-2.0s", y1: "3px", y2: "-3px", blur: 0, opacity: 0.9 },
    { top: "14%", size: 3.2, duration: "5.3s", delay: "-3.1s", y1: "2px", y2: "-2px", blur: 0.8, opacity: 0.6 },
    { top: "82%", size: 2.0, duration: "4.9s", delay: "-1.7s", y1: "-4px", y2: "2px", blur: 0, opacity: 0.82 },
];

const WATER_BUBBLES = [
    { left: "7%", size: 3.2, duration: "2.3s", delay: "-0.5s", wobble: "3.5px" },
    { left: "16%", size: 4.6, duration: "3.1s", delay: "-1.8s", wobble: "-4px" },
    { left: "26%", size: 2.6, duration: "1.9s", delay: "-1.1s", wobble: "3px" },
    { left: "36%", size: 4.0, duration: "2.9s", delay: "-2.2s", wobble: "-3.5px" },
    { left: "47%", size: 3.0, duration: "2.1s", delay: "-0.7s", wobble: "3px" },
    { left: "57%", size: 4.8, duration: "3.4s", delay: "-2.6s", wobble: "-4.5px" },
    { left: "67%", size: 2.8, duration: "2.4s", delay: "-1.3s", wobble: "3px" },
    { left: "77%", size: 3.8, duration: "2.7s", delay: "-0.9s", wobble: "-3.5px" },
    { left: "86%", size: 2.5, duration: "2.0s", delay: "-1.6s", wobble: "2.5px" },
    { left: "94%", size: 3.4, duration: "2.8s", delay: "-0.4s", wobble: "-3px" },
];

/**
 * Shared live elemental backdrop effects (multi-layered Fire flames & convection embers,
 * atmospheric Air mist, tapered gusts & motes, and liquid Water waves, meniscus, sunbeams & bubbles)
 * rendered inside both /tracking-bar and Settings > Profile preview bar.
 */
export function TimerBarLiveEffects({ theme }: { theme: TimerBarTheme }) {
    const rawId = useId();
    const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");

    if (theme === "default") {
        return null;
    }

    return (
        <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-xl"
        >
            <style jsx>{`
                /* --- FIRE KEYFRAMES (prime durations to avoid repetitive rhythm) --- */
                @keyframes wcFireOuterFlicker {
                    0%, 100% {
                        transform: scaleY(0.94) scaleX(1) skewX(-1.5deg);
                        opacity: 0.78;
                    }
                    33% {
                        transform: scaleY(1.12) scaleX(1.02) skewX(2deg);
                        opacity: 0.94;
                    }
                    66% {
                        transform: scaleY(0.98) scaleX(0.99) skewX(-2.5deg);
                        opacity: 0.86;
                    }
                }
                @keyframes wcFireMidFlicker {
                    0%, 100% {
                        transform: scaleY(0.92) scaleX(1.01) skewX(2deg);
                        opacity: 0.82;
                    }
                    42% {
                        transform: scaleY(1.16) scaleX(0.98) skewX(-2.5deg);
                        opacity: 1;
                    }
                    75% {
                        transform: scaleY(1.02) scaleX(1.02) skewX(1.5deg);
                        opacity: 0.88;
                    }
                }
                @keyframes wcFireCorePulse {
                    0%, 100% {
                        transform: scaleY(0.9) scaleX(1);
                        opacity: 0.76;
                    }
                    50% {
                        transform: scaleY(1.14) scaleX(1.03);
                        opacity: 0.98;
                    }
                }
                @keyframes wcFireHazeRise {
                    0% {
                        transform: translate3d(-40%, 4px, 0) skewX(-14deg);
                        opacity: 0.12;
                    }
                    50% {
                        transform: translate3d(55%, -2px, 0) skewX(-10deg);
                        opacity: 0.34;
                    }
                    100% {
                        transform: translate3d(155%, -6px, 0) skewX(-16deg);
                        opacity: 0.12;
                    }
                }
                @keyframes wcFireEmberConvection {
                    0% {
                        transform: translate3d(0px, 35px, 0) scale(0.7, 0.85);
                        opacity: 0;
                    }
                    15% {
                        opacity: 0.98;
                    }
                    42% {
                        transform: translate3d(var(--ember-sway-a, 4px), 21px, 0) scale(0.92, 1.15);
                        opacity: 0.92;
                    }
                    74% {
                        transform: translate3d(var(--ember-sway-b, -4px), 7px, 0) scale(0.75, 1.25);
                        opacity: 0.65;
                    }
                    100% {
                        transform: translate3d(calc(var(--ember-sway-a, 4px) * 0.6), -7px, 0) scale(0.35, 0.75);
                        opacity: 0;
                    }
                }

                /* --- AIR KEYFRAMES --- */
                @keyframes wcAirMistCloudDrift {
                    0% {
                        transform: translate3d(-45%, 0, 0);
                        opacity: 0.35;
                    }
                    50% {
                        transform: translate3d(35%, -2px, 0);
                        opacity: 0.72;
                    }
                    100% {
                        transform: translate3d(125%, 0, 0);
                        opacity: 0.35;
                    }
                }
                @keyframes wcAirGustRibbon {
                    0% {
                        stroke-dashoffset: 480;
                        opacity: 0;
                    }
                    22% {
                        opacity: 0.92;
                    }
                    65% {
                        opacity: 0.82;
                    }
                    100% {
                        stroke-dashoffset: -480;
                        opacity: 0;
                    }
                }
                @keyframes wcAirMoteCurvedDrift {
                    0% {
                        transform: translate3d(-18px, 0px, 0) scale(0.85);
                        opacity: 0;
                    }
                    18% {
                        opacity: var(--mote-opacity, 0.85);
                    }
                    48% {
                        transform: translate3d(185px, var(--mote-y1, -3px), 0) scale(1);
                        opacity: var(--mote-opacity, 0.9);
                    }
                    78% {
                        transform: translate3d(335px, var(--mote-y2, 2px), 0) scale(0.92);
                        opacity: calc(var(--mote-opacity, 0.85) * 0.7);
                    }
                    100% {
                        transform: translate3d(435px, 0px, 0) scale(0.75);
                        opacity: 0;
                    }
                }

                /* --- WATER KEYFRAMES --- */
                @keyframes wcWaterWaveDriftLeft {
                    0% {
                        transform: translate3d(0, 0, 0);
                    }
                    100% {
                        transform: translate3d(-50%, 0, 0);
                    }
                }
                @keyframes wcWaterWaveDriftRight {
                    0% {
                        transform: translate3d(-50%, 0, 0);
                    }
                    100% {
                        transform: translate3d(0, 0, 0);
                    }
                }
                @keyframes wcWaterSunbeamSway {
                    0%, 100% {
                        transform: translate3d(-10px, 0, 0) skewX(-22deg) scaleX(0.95);
                        opacity: 0.32;
                    }
                    50% {
                        transform: translate3d(16px, 0, 0) skewX(-18deg) scaleX(1.08);
                        opacity: 0.72;
                    }
                }
                @keyframes wcWaterCausticShimmer {
                    0%, 100% {
                        transform: translate3d(-25%, 0, 0) scaleX(0.96);
                        opacity: 0.35;
                    }
                    50% {
                        transform: translate3d(25%, 0, 0) scaleX(1.08);
                        opacity: 0.78;
                    }
                }
                @keyframes wcWaterBubbleWobbleRise {
                    0% {
                        transform: translate3d(0px, 34px, 0) scale(0.72);
                        opacity: 0;
                    }
                    18% {
                        opacity: 0.9;
                    }
                    42% {
                        transform: translate3d(var(--bubble-wobble, 3px), 23px, 0) scale(0.94);
                        opacity: 0.88;
                    }
                    70% {
                        transform: translate3d(calc(var(--bubble-wobble, 3px) * -0.85), 14px, 0) scale(1.02);
                        opacity: 0.74;
                    }
                    90% {
                        transform: translate3d(calc(var(--bubble-wobble, 3px) * 0.45), 9px, 0) scale(1.1);
                        opacity: 0.35;
                    }
                    100% {
                        transform: translate3d(0px, 6px, 0) scale(1.18);
                        opacity: 0;
                    }
                }

                /* --- CLASS BINDINGS --- */
                .wc-fire-outer {
                    transform-origin: bottom center;
                    animation: wcFireOuterFlicker 2.9s ease-in-out infinite;
                }
                .wc-fire-mid {
                    transform-origin: bottom center;
                    animation: wcFireMidFlicker 2.3s ease-in-out infinite;
                }
                .wc-fire-core {
                    transform-origin: bottom center;
                    animation: wcFireCorePulse 1.7s ease-in-out infinite;
                }
                .wc-fire-haze {
                    animation: wcFireHazeRise 3.7s ease-in-out infinite;
                }
                .wc-fire-ember {
                    animation: wcFireEmberConvection var(--ember-dur, 2.1s) ease-in infinite;
                    animation-delay: var(--ember-delay, 0s);
                }

                .wc-air-cloud-slow {
                    animation: wcAirMistCloudDrift 13.7s ease-in-out infinite;
                }
                .wc-air-cloud-mid {
                    animation: wcAirMistCloudDrift 11.3s ease-in-out infinite reverse;
                }
                .wc-air-gust {
                    animation: wcAirGustRibbon var(--gust-dur, 3.1s) cubic-bezier(0.35, 0, 0.25, 1) infinite;
                    animation-delay: var(--gust-delay, 0s);
                }
                .wc-air-mote {
                    animation: wcAirMoteCurvedDrift var(--mote-dur, 4.3s) linear infinite;
                    animation-delay: var(--mote-delay, 0s);
                }

                .wc-water-wave-back {
                    animation: wcWaterWaveDriftLeft 7.9s linear infinite;
                }
                .wc-water-wave-front {
                    animation: wcWaterWaveDriftRight 5.3s linear infinite;
                }
                .wc-water-sunbeam {
                    animation: wcWaterSunbeamSway var(--beam-dur, 5.3s) ease-in-out infinite;
                    animation-delay: var(--beam-delay, 0s);
                }
                .wc-water-caustic {
                    animation: wcWaterCausticShimmer 3.7s ease-in-out infinite;
                }
                .wc-water-bubble {
                    animation: wcWaterBubbleWobbleRise var(--bubble-dur, 2.5s) ease-in-out infinite;
                    animation-delay: var(--bubble-delay, 0s);
                }

                @media (prefers-reduced-motion: reduce) {
                    .wc-fire-outer,
                    .wc-fire-mid,
                    .wc-fire-core,
                    .wc-fire-haze,
                    .wc-air-cloud-slow,
                    .wc-air-cloud-mid,
                    .wc-water-wave-back,
                    .wc-water-wave-front,
                    .wc-water-sunbeam,
                    .wc-water-caustic {
                        animation: none !important;
                    }
                    .wc-air-gust {
                        animation: none !important;
                        stroke-dashoffset: 0 !important;
                        opacity: 0.45 !important;
                    }
                    .wc-fire-ember,
                    .wc-air-mote,
                    .wc-water-bubble {
                        animation: none !important;
                        opacity: 0 !important;
                    }
                }
            `}</style>

            {theme === "fire" && (
                <>
                    {/* Deep Glowing Ember Bed */}
                    <div
                        className="absolute inset-x-0 bottom-0 h-5"
                        style={{
                            background:
                                "radial-gradient(ellipse at 14% 100%, rgba(239,68,68,0.52), transparent 55%), radial-gradient(ellipse at 48% 100%, rgba(249,115,22,0.58), transparent 60%), radial-gradient(ellipse at 85% 100%, rgba(220,38,38,0.5), transparent 55%)",
                        }}
                    />

                    {/* Multi-Layered Organic SVG Flame Tongues */}
                    <svg
                        viewBox="0 0 410 36"
                        preserveAspectRatio="none"
                        className="absolute inset-0 h-full w-full"
                    >
                        <defs>
                            <linearGradient id={`${uid}-fireOuterGrad`} x1="0" y1="1" x2="0" y2="0">
                                <stop offset="0%" stopColor="#dc2626" stopOpacity="0.65" />
                                <stop offset="55%" stopColor="#ea580c" stopOpacity="0.35" />
                                <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
                            </linearGradient>
                            <linearGradient id={`${uid}-fireMidGrad`} x1="0" y1="1" x2="0" y2="0">
                                <stop offset="0%" stopColor="#f97316" stopOpacity="0.72" />
                                <stop offset="50%" stopColor="#f59e0b" stopOpacity="0.42" />
                                <stop offset="100%" stopColor="#fbbf24" stopOpacity="0" />
                            </linearGradient>
                            <linearGradient id={`${uid}-fireCoreGrad`} x1="0" y1="1" x2="0" y2="0">
                                <stop offset="0%" stopColor="#fef08a" stopOpacity="0.78" />
                                <stop offset="55%" stopColor="#fbbf24" stopOpacity="0.38" />
                                <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
                            </linearGradient>
                            <filter id={`${uid}-fireGlowBlur`} x="-10%" y="-20%" width="120%" height="140%">
                                <feGaussianBlur stdDeviation="1.4" />
                            </filter>
                        </defs>

                        {/* Outer Crimson-Orange Flame Layer */}
                        <path
                            d="M0 36 L0 26 Q14 14, 28 24 Q42 8, 56 22 Q70 15, 86 25 Q102 10, 118 23 Q134 14, 150 25 Q168 7, 186 22 Q204 14, 222 25 Q238 9, 256 23 Q272 15, 290 25 Q306 10, 324 23 Q342 14, 360 25 Q376 9, 392 24 Q401 18, 410 26 L410 36 Z"
                            fill={`url(#${uid}-fireOuterGrad)`}
                            filter={`url(#${uid}-fireGlowBlur)`}
                            className="wc-fire-outer"
                        />

                        {/* Mid Incandescent Orange-Amber Flame Tongues */}
                        <path
                            d="M0 36 L0 29 Q18 19, 34 28 Q50 14, 68 27 Q84 18, 102 28 Q122 12, 140 27 Q158 18, 178 28 Q196 13, 214 27 Q232 19, 250 28 Q268 13, 288 27 Q306 19, 326 28 Q346 12, 366 27 Q384 18, 410 28 L410 36 Z"
                            fill={`url(#${uid}-fireMidGrad)`}
                            className="wc-fire-mid"
                        />

                        {/* Hot Gold-Yellow Core */}
                        <path
                            d="M0 36 L0 32 Q22 25, 44 31 Q66 21, 90 31 Q114 24, 138 31 Q162 20, 186 31 Q212 24, 236 31 Q260 21, 284 31 Q308 24, 334 31 Q360 22, 386 31 Q398 27, 410 32 L410 36 Z"
                            fill={`url(#${uid}-fireCoreGrad)`}
                            className="wc-fire-core"
                        />
                    </svg>

                    {/* Rising Heat-Haze Shimmer */}
                    <div
                        className="wc-fire-haze absolute inset-y-0 left-0 w-1/2"
                        style={{
                            background:
                                "linear-gradient(90deg, transparent 0%, rgba(251,146,60,0.18) 42%, rgba(253,224,71,0.14) 55%, transparent 100%)",
                        }}
                    />

                    {/* 12 Staggered Convection Embers with Hot White-Yellow Centers */}
                    {FIRE_EMBERS.map((ember, idx) => (
                        <span
                            key={idx}
                            className="wc-fire-ember absolute top-0 rounded-full"
                            style={
                                {
                                    left: ember.left,
                                    width: `${ember.width}px`,
                                    height: `${ember.height}px`,
                                    background:
                                        "radial-gradient(circle at 50% 45%, #ffffff 0%, #fef08a 42%, #f97316 82%, transparent 100%)",
                                    boxShadow: `0 0 6px 1px ${ember.glow}`,
                                    "--ember-dur": ember.duration,
                                    "--ember-delay": ember.delay,
                                    "--ember-sway-a": ember.swayA,
                                    "--ember-sway-b": ember.swayB,
                                } as React.CSSProperties
                            }
                        />
                    ))}
                </>
            )}

            {theme === "air" && (
                <>
                    {/* Soft Blurred Atmospheric Mist Clouds */}
                    <div
                        className="wc-air-cloud-slow absolute -top-2 left-0 h-10 w-2/3 rounded-full blur-md"
                        style={{
                            background:
                                "radial-gradient(ellipse at center, rgba(255,255,255,0.68) 0%, rgba(224,242,254,0.35) 55%, transparent 100%)",
                        }}
                    />
                    <div
                        className="wc-air-cloud-mid absolute -bottom-2 right-0 h-9 w-3/5 rounded-full blur-md"
                        style={{
                            background:
                                "radial-gradient(ellipse at center, rgba(186,230,253,0.45) 0%, rgba(255,255,255,0.32) 55%, transparent 100%)",
                        }}
                    />

                    {/* Tapered Aerodynamic Wind-Gust Ribbons & Curl Arcs */}
                    <svg
                        viewBox="0 0 410 36"
                        preserveAspectRatio="none"
                        className="absolute inset-0 h-full w-full"
                    >
                        <defs>
                            <linearGradient id={`${uid}-airRibbon1`} x1="0" y1="0" x2="1" y2="0">
                                <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
                                <stop offset="28%" stopColor="#ffffff" stopOpacity="0.92" />
                                <stop offset="72%" stopColor="#bae6fd" stopOpacity="0.85" />
                                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                            </linearGradient>
                            <linearGradient id={`${uid}-airRibbon2`} x1="0" y1="0" x2="1" y2="0">
                                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
                                <stop offset="30%" stopColor="#38bdf8" stopOpacity="0.48" />
                                <stop offset="70%" stopColor="#ffffff" stopOpacity="0.85" />
                                <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
                            </linearGradient>
                            <linearGradient id={`${uid}-airRibbon3`} x1="0" y1="0" x2="1" y2="0">
                                <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0" />
                                <stop offset="35%" stopColor="#0284c7" stopOpacity="0.34" />
                                <stop offset="75%" stopColor="#7dd3fc" stopOpacity="0.42" />
                                <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0" />
                            </linearGradient>
                        </defs>

                        {/* Upper Tapered Gust Stream with Subtle Eddy Curl */}
                        <path
                            d="M-24 12 C 48 5, 118 17, 195 10 C 242 6, 266 15, 294 12 C 308 10, 310 4, 299 4 C 290 4, 290 11, 314 13 C 350 16, 392 9, 434 12"
                            fill="none"
                            stroke={`url(#${uid}-airRibbon1)`}
                            strokeWidth="1.6"
                            strokeLinecap="round"
                            strokeDasharray="115 165"
                            className="wc-air-gust"
                            style={
                                {
                                    "--gust-dur": "3.1s",
                                    "--gust-delay": "-0.5s",
                                } as React.CSSProperties
                            }
                        />
                        {/* Mid Sweep Ribbon */}
                        <path
                            d="M-30 22 C 55 29, 138 14, 224 22 C 296 29, 362 17, 440 23"
                            fill="none"
                            stroke={`url(#${uid}-airRibbon2)`}
                            strokeWidth="1.4"
                            strokeLinecap="round"
                            strokeDasharray="125 180"
                            className="wc-air-gust"
                            style={
                                {
                                    "--gust-dur": "4.3s",
                                    "--gust-delay": "-2.1s",
                                } as React.CSSProperties
                            }
                        />
                        {/* Lower Delicate Breeze Filament with Curl */}
                        <path
                            d="M-18 29 C 72 24, 152 33, 232 27 C 258 25, 272 31, 286 29 C 325 24, 376 31, 435 27"
                            fill="none"
                            stroke={`url(#${uid}-airRibbon3)`}
                            strokeWidth="1.05"
                            strokeLinecap="round"
                            strokeDasharray="85 185"
                            className="wc-air-gust"
                            style={
                                {
                                    "--gust-dur": "5.3s",
                                    "--gust-delay": "-3.4s",
                                } as React.CSSProperties
                            }
                        />
                    </svg>

                    {/* 10 Depth-Layered Air & Pollen Motes */}
                    {AIR_MOTES.map((mote, idx) => (
                        <span
                            key={idx}
                            className="wc-air-mote absolute left-0 rounded-full bg-white"
                            style={
                                {
                                    top: mote.top,
                                    width: `${mote.size}px`,
                                    height: `${mote.size}px`,
                                    filter: mote.blur > 0 ? `blur(${mote.blur}px)` : undefined,
                                    boxShadow:
                                        mote.blur > 0
                                            ? "0 0 6px rgba(186,230,253,0.8)"
                                            : "0 0 5px rgba(255,255,255,0.95), 0 0 8px rgba(125,211,252,0.75)",
                                    "--mote-dur": mote.duration,
                                    "--mote-delay": mote.delay,
                                    "--mote-y1": mote.y1,
                                    "--mote-y2": mote.y2,
                                    "--mote-opacity": mote.opacity,
                                } as React.CSSProperties
                            }
                        />
                    ))}
                </>
            )}

            {theme === "water" && (
                <>
                    {/* Diagonal Underwater Sunbeams */}
                    <div
                        className="wc-water-sunbeam absolute -top-2 left-[12%] h-9 w-12"
                        style={
                            {
                                background:
                                    "linear-gradient(180deg, rgba(165,243,252,0.34) 0%, rgba(34,211,238,0.12) 60%, transparent 100%)",
                                "--beam-dur": "5.3s",
                                "--beam-delay": "-0.6s",
                            } as React.CSSProperties
                        }
                    />
                    <div
                        className="wc-water-sunbeam absolute -top-2 left-[44%] h-9 w-16"
                        style={
                            {
                                background:
                                    "linear-gradient(180deg, rgba(103,232,249,0.28) 0%, rgba(45,212,191,0.1) 65%, transparent 100%)",
                                "--beam-dur": "6.7s",
                                "--beam-delay": "-2.9s",
                            } as React.CSSProperties
                        }
                    />
                    <div
                        className="wc-water-sunbeam absolute -top-2 left-[74%] h-9 w-11"
                        style={
                            {
                                background:
                                    "linear-gradient(180deg, rgba(186,230,253,0.3) 0%, rgba(56,189,248,0.1) 60%, transparent 100%)",
                                "--beam-dur": "5.9s",
                                "--beam-delay": "-4.1s",
                            } as React.CSSProperties
                        }
                    />

                    {/* Shimmering Caustic Ripples Near Top */}
                    <div
                        className="wc-water-caustic absolute inset-x-0 top-0 h-3"
                        style={{
                            background:
                                "radial-gradient(ellipse at 24% 0%, rgba(165,243,252,0.42), transparent 62%), radial-gradient(ellipse at 68% 0%, rgba(45,212,191,0.34), transparent 60%)",
                        }}
                    />

                    {/* Dual Out-of-Phase Translucent Liquid Water Volumes & Specular Meniscus */}
                    <svg
                        viewBox="0 0 820 36"
                        preserveAspectRatio="none"
                        className="wc-water-wave-back absolute bottom-0 left-0 h-7 w-[200%]"
                    >
                        <defs>
                            <linearGradient id={`${uid}-waterBackGrad`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#14b8a6" stopOpacity="0.34" />
                                <stop offset="100%" stopColor="#083344" stopOpacity="0.62" />
                            </linearGradient>
                        </defs>
                        <path
                            d="M0 15 Q 51.25 7, 102.5 15 T 205 15 T 307.5 15 T 410 15 T 512.5 15 T 615 15 T 717.5 15 T 820 15 L 820 36 L 0 36 Z"
                            fill={`url(#${uid}-waterBackGrad)`}
                        />
                    </svg>

                    <svg
                        viewBox="0 0 820 36"
                        preserveAspectRatio="none"
                        className="wc-water-wave-front absolute bottom-0 left-0 h-6 w-[200%]"
                    >
                        <defs>
                            <linearGradient id={`${uid}-waterFrontGrad`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.32" />
                                <stop offset="55%" stopColor="#0891b2" stopOpacity="0.4" />
                                <stop offset="100%" stopColor="#06283d" stopOpacity="0.65" />
                            </linearGradient>
                            <linearGradient id={`${uid}-waterMeniscusGrad`} x1="0" y1="0" x2="1" y2="0">
                                <stop offset="0%" stopColor="#67e8f9" stopOpacity="0.45" />
                                <stop offset="25%" stopColor="#ecfeff" stopOpacity="0.92" />
                                <stop offset="50%" stopColor="#2dd4bf" stopOpacity="0.65" />
                                <stop offset="75%" stopColor="#cffafe" stopOpacity="0.95" />
                                <stop offset="100%" stopColor="#67e8f9" stopOpacity="0.45" />
                            </linearGradient>
                        </defs>
                        <path
                            d="M0 17 Q 68.33 9, 136.66 17 T 273.33 17 T 410 17 T 546.66 17 T 683.33 17 T 820 17 L 820 36 L 0 36 Z"
                            fill={`url(#${uid}-waterFrontGrad)`}
                        />
                        {/* Soft Meniscus Bloom */}
                        <path
                            d="M0 17 Q 68.33 9, 136.66 17 T 273.33 17 T 410 17 T 546.66 17 T 683.33 17 T 820 17"
                            fill="none"
                            stroke="rgba(165,243,252,0.35)"
                            strokeWidth="2.8"
                        />
                        {/* Crisp Specular Surface Meniscus Line */}
                        <path
                            d="M0 17 Q 68.33 9, 136.66 17 T 273.33 17 T 410 17 T 546.66 17 T 683.33 17 T 820 17"
                            fill="none"
                            stroke={`url(#${uid}-waterMeniscusGrad)`}
                            strokeWidth="1.25"
                        />
                    </svg>

                    {/* 10 Buoyant Specular Bubbles with Side-to-Side Wobble */}
                    {WATER_BUBBLES.map((bubble, idx) => (
                        <span
                            key={idx}
                            className="wc-water-bubble absolute top-0 rounded-full border border-cyan-100/75"
                            style={
                                {
                                    left: bubble.left,
                                    width: `${bubble.size}px`,
                                    height: `${bubble.size}px`,
                                    background:
                                        "radial-gradient(circle at 30% 28%, rgba(255,255,255,0.95) 0%, rgba(165,243,252,0.52) 34%, rgba(34,211,238,0.1) 68%, rgba(103,232,249,0.42) 100%)",
                                    boxShadow: "0 0 4px rgba(103,232,249,0.5)",
                                    "--bubble-dur": bubble.duration,
                                    "--bubble-delay": bubble.delay,
                                    "--bubble-wobble": bubble.wobble,
                                } as React.CSSProperties
                            }
                        />
                    ))}
                </>
            )}
        </div>
    );
}

export function getStoredTimerBarTheme(): TimerBarTheme {
    if (typeof window === "undefined") return "default";
    try {
        const stored = localStorage.getItem(TIMER_BAR_STORAGE_KEY);
        if (isValidTimerBarTheme(stored)) {
            return stored;
        }
    } catch {
        // Ignore localStorage read errors
    }
    return "default";
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function resolveEffectiveTheme(mode: ThemeMode): EffectiveTheme {
    if (mode === "light") return "light";
    if (mode === "dark") return "dark";
    if (typeof window !== "undefined" && window.matchMedia) {
        return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    return "dark"; // WorkComposer desktop baseline defaults to dark
}

export function getStoredThemeMode(): ThemeMode {
    if (typeof window === "undefined") return "system";
    try {
        const shared = localStorage.getItem(SHARED_STORAGE_KEY) as ThemeMode | null;
        if (shared === "system" || shared === "light" || shared === "dark") {
            return shared;
        }
        const legacy = localStorage.getItem(LEGACY_STORAGE_KEY) as ThemeMode | null;
        if (legacy === "system" || legacy === "light" || legacy === "dark") {
            return legacy;
        }
    } catch {
        // Ignore localStorage read errors (e.g. security sandboxes)
    }
    return "system";
}

export function applyThemeToDocument(effective: EffectiveTheme) {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    root.setAttribute("data-theme", effective);
    if (effective === "dark") {
        root.classList.add("dark");
    } else {
        root.classList.remove("dark");
    }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
    const [themeMode, setThemeModeState] = useState<ThemeMode>("system");
    const [effectiveTheme, setEffectiveTheme] = useState<EffectiveTheme>("dark");
    const [timerBarTheme, setTimerBarThemeState] = useState<TimerBarTheme>("default");

    // Initialize state on mount from storage / OS
    useEffect(() => {
        let mounted = true;
        const initialMode = getStoredThemeMode();
        const effective = resolveEffectiveTheme(initialMode);
        applyThemeToDocument(effective);
        queueMicrotask(() => {
            if (!mounted) return;
            setThemeModeState(initialMode);
            setEffectiveTheme(effective);
            setTimerBarThemeState(getStoredTimerBarTheme());
        });
        return () => {
            mounted = false;
        };
    }, []);

    // Listen for OS system theme changes while mode === "system"
    useEffect(() => {
        if (typeof window === "undefined" || !window.matchMedia) return;
        if (themeMode !== "system") return;

        const mql = window.matchMedia("(prefers-color-scheme: dark)");
        const handleChange = (e: MediaQueryListEvent | MediaQueryList) => {
            const nextEffective: EffectiveTheme = e.matches ? "dark" : "light";
            setEffectiveTheme(nextEffective);
            applyThemeToDocument(nextEffective);
        };

        if (mql.addEventListener) {
            mql.addEventListener("change", handleChange);
            return () => mql.removeEventListener("change", handleChange);
        } else if ((mql as any).addListener) {
            (mql as any).addListener(handleChange);
            return () => (mql as any).removeListener(handleChange);
        }
    }, [themeMode]);

    // Cross-window / cross-tab storage sync (Electron sub-windows and multi-tab browser)
    useEffect(() => {
        if (typeof window === "undefined") return;

        const handleStorage = (e: StorageEvent) => {
            if (e.key === SHARED_STORAGE_KEY || e.key === LEGACY_STORAGE_KEY) {
                const newMode = (e.newValue as ThemeMode) || "system";
                if (newMode === "system" || newMode === "light" || newMode === "dark") {
                    setThemeModeState(newMode);
                    const effective = resolveEffectiveTheme(newMode);
                    setEffectiveTheme(effective);
                    applyThemeToDocument(effective);
                }
            } else if (e.key === TIMER_BAR_STORAGE_KEY) {
                const nextBarTheme = e.newValue || "default";
                if (isValidTimerBarTheme(nextBarTheme)) {
                    setTimerBarThemeState(nextBarTheme);
                }
            }
        };

        window.addEventListener("storage", handleStorage);
        return () => window.removeEventListener("storage", handleStorage);
    }, []);

    // Reconcile backend theme preference if user is authenticated
    useEffect(() => {
        if (typeof window === "undefined") return;
        const pathname = window.location?.pathname || "";
        if (
            pathname.startsWith("/tracking-bar") ||
            pathname.startsWith("/idle") ||
            isPublicNonRedirectRoute(pathname)
        ) {
            return;
        }

        let active = true;
        (async () => {
            if (window.electronAPI?.getToken) {
                const token = await window.electronAPI.getToken().catch(() => null);
                if (!active || !token) return;
            }

            try {
                const res = await API.get("/settings/theme");
                if (!active || !res?.data) return;
                const remoteMode = res.data.themeMode as ThemeMode;
                if (
                    remoteMode === "system" ||
                    remoteMode === "light" ||
                    remoteMode === "dark"
                ) {
                    const localMode = getStoredThemeMode();
                    if (localMode !== remoteMode) {
                        setThemeModeState(remoteMode);
                        const effective = resolveEffectiveTheme(remoteMode);
                        setEffectiveTheme(effective);
                        applyThemeToDocument(effective);
                        try {
                            localStorage.setItem(SHARED_STORAGE_KEY, remoteMode);
                            localStorage.setItem(LEGACY_STORAGE_KEY, remoteMode);
                        } catch {}
                    }
                }
                const remoteBarTheme = res.data.timerBarTheme;
                if (isValidTimerBarTheme(remoteBarTheme)) {
                    const localBarTheme = getStoredTimerBarTheme();
                    if (localBarTheme !== remoteBarTheme) {
                        setTimerBarThemeState(remoteBarTheme);
                        try {
                            localStorage.setItem(TIMER_BAR_STORAGE_KEY, remoteBarTheme);
                        } catch {}
                    }
                }
            } catch {
                // Silently ignore if unauthenticated or offline
            }
        })();

        return () => {
            active = false;
        };
    }, []);

    // Real-time synchronization across Web and Desktop via socket
    useEffect(() => {
        if (typeof window === "undefined" || !socket) return;

        const handleRemoteTheme = (data: {
            themeMode?: ThemeMode;
            timerBarTheme?: TimerBarTheme;
        }) => {
            const nextMode = data?.themeMode;
            if (
                nextMode === "system" ||
                nextMode === "light" ||
                nextMode === "dark"
            ) {
                setThemeModeState((prev) => {
                    if (prev === nextMode) return prev;
                    const effective = resolveEffectiveTheme(nextMode);
                    setEffectiveTheme(effective);
                    applyThemeToDocument(effective);
                    try {
                        localStorage.setItem(SHARED_STORAGE_KEY, nextMode);
                        localStorage.setItem(LEGACY_STORAGE_KEY, nextMode);
                    } catch {}
                    return nextMode;
                });
            }

            const nextBarTheme = data?.timerBarTheme;
            if (isValidTimerBarTheme(nextBarTheme)) {
                setTimerBarThemeState((prev) => {
                    if (prev === nextBarTheme) return prev;
                    try {
                        localStorage.setItem(TIMER_BAR_STORAGE_KEY, nextBarTheme);
                    } catch {}
                    return nextBarTheme;
                });
            }
        };

        socket.on("themePreferenceUpdated", handleRemoteTheme);
        return () => {
            socket.off("themePreferenceUpdated", handleRemoteTheme);
        };
    }, []);

    const persistPreferenceToBackend = useCallback(
        (payload: { themeMode?: ThemeMode; timerBarTheme?: TimerBarTheme }) => {
            if (typeof window === "undefined") return;
            const pathname = window.location?.pathname || "";
            if (
                pathname.startsWith("/tracking-bar") ||
                pathname.startsWith("/idle") ||
                isPublicNonRedirectRoute(pathname)
            ) {
                return;
            }
            if (window.electronAPI?.getToken) {
                void window.electronAPI
                    .getToken()
                    .then((token) => {
                        if (token) {
                            return API.put("/settings/theme", payload);
                        }
                    })
                    .catch(() => {});
            } else {
                API.put("/settings/theme", payload).catch(() => {
                    // Silently ignore if unauthenticated or offline
                });
            }
        },
        []
    );

    const setThemeMode = useCallback(
        (mode: ThemeMode) => {
            setThemeModeState(mode);
            const effective = resolveEffectiveTheme(mode);
            setEffectiveTheme(effective);
            applyThemeToDocument(effective);

            try {
                localStorage.setItem(SHARED_STORAGE_KEY, mode);
                localStorage.setItem(LEGACY_STORAGE_KEY, mode);
            } catch (err) {
                console.error("Failed to persist theme preference:", err);
            }

            try {
                if (socket) {
                    socket.emit("updateThemePreference", { themeMode: mode });
                }
            } catch {}

            persistPreferenceToBackend({ themeMode: mode });
        },
        [persistPreferenceToBackend]
    );

    const setTimerBarTheme = useCallback(
        (theme: TimerBarTheme) => {
            setTimerBarThemeState(theme);

            try {
                localStorage.setItem(TIMER_BAR_STORAGE_KEY, theme);
            } catch (err) {
                console.error("Failed to persist timer bar theme preference:", err);
            }

            try {
                if (socket) {
                    socket.emit("updateThemePreference", { timerBarTheme: theme });
                }
            } catch {}

            persistPreferenceToBackend({ timerBarTheme: theme });
        },
        [persistPreferenceToBackend]
    );

    const contextValue = useMemo<ThemeContextValue>(() => ({
        themeMode,
        effectiveTheme,
        setThemeMode,
        timerBarTheme,
        setTimerBarTheme,
    }), [themeMode, effectiveTheme, setThemeMode, timerBarTheme, setTimerBarTheme]);

    return (
        <ThemeContext.Provider value={contextValue}>
            {children}
        </ThemeContext.Provider>
    );
}

const fallbackContext: ThemeContextValue = {
    themeMode: "system",
    effectiveTheme: "dark",
    setThemeMode: () => { },
    timerBarTheme: "default",
    setTimerBarTheme: () => { },
};

export function useTheme(): ThemeContextValue {
    const context = useContext(ThemeContext);
    if (!context) {
        return fallbackContext;
    }
    return context;
}

export default ThemeContext;

