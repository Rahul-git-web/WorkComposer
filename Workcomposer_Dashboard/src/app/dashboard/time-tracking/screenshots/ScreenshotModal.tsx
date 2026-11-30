"use client";

import Image from "next/image";
import {
    X,
    ChevronLeft,
    ChevronRight,
    Camera,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import ScreenshotDetailsModal from "./ScreenshotDetailsModal";
import {
    formatDateForApi,
    getTimePartsInTimezone,
    resolveSafeTimezone,
} from "@/utils/appTimezone";

type Props = {
    user: {
        email: string;
        firstName?: string;
        lastName?: string;
        avatar?: string;
        timezone?: string;
        reportTimezone?: string;
        screenshots: any[];
    };
    timezone?: string;
    onClose: () => void;
};

type HourGroup = {
    key: string;
    dateKey: string;
    dateLabel: string;
    hourLabel: string;
    screenshots: any[];
};

const MAX_DOTS = 12;

function getActivityMeta(score: number): {
    textClass: string;
    hex: string;
} {
    if (score < 40) {
        return {
            textClass: "text-red-700 dark:text-red-400",
            hex: "#EF4444",
        };
    }
    if (score < 70) {
        return {
            textClass: "text-amber-800 dark:text-amber-400",
            hex: "#F59E0B",
        };
    }
    return {
        textClass: "text-emerald-700 dark:text-emerald-400",
        hex: "#22C55E",
    };
}

function getHourLabel(hour24: number): string {
    const normalized = ((hour24 % 24) + 24) % 24;
    if (normalized === 0) return "12 AM";
    if (normalized < 12) return `${normalized} AM`;
    if (normalized === 12) return "12 PM";
    return `${normalized - 12} PM`;
}

function getScreenshotKey(shot: any, fallbackIndex: number): string {
    return String(
        shot?._id ||
        shot?.id ||
        `${shot?.capturedAt || "shot"}-${fallbackIndex}`
    );
}

function formatTimeInSafeTz(dateInput: unknown, tz: string): string {
    const d = new Date(dateInput as string | number | Date);
    if (isNaN(d.getTime())) return "--";
    try {
        return new Intl.DateTimeFormat("en-US", {
            timeZone: tz,
            hour: "numeric",
            minute: "2-digit",
        }).format(d);
    } catch {
        return d.toLocaleTimeString([], {
            hour: "numeric",
            minute: "2-digit",
        });
    }
}

function formatDateInSafeTz(
    dateInput: unknown,
    tz: string,
    includeYear = false
): string {
    const d = new Date(dateInput as string | number | Date);
    if (isNaN(d.getTime())) return "--";
    try {
        return new Intl.DateTimeFormat("en-US", {
            timeZone: tz,
            month: "short",
            day: "numeric",
            ...(includeYear ? { year: "numeric" } : {}),
        }).format(d);
    } catch {
        return d.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            ...(includeYear ? { year: "numeric" } : {}),
        });
    }
}

function ModalThumbnail({ src, alt }: { src?: string; alt: string }) {
    const [error, setError] = useState(false);

    if (!src || error) {
        return (
            <div className="relative flex aspect-video w-full flex-col items-center justify-center gap-1.5 bg-gray-100 dark:bg-slate-900 text-gray-400 dark:text-slate-500">
                <Camera className="h-6 w-6 opacity-50" />
                <span className="text-[11px] font-medium">Preview unavailable</span>
            </div>
        );
    }

    return (
        <div className="relative aspect-video w-full overflow-hidden bg-gray-100 dark:bg-slate-900">
            <Image
                src={src}
                alt={alt}
                fill
                unoptimized
                onError={() => setError(true)}
                className="object-cover transition-transform duration-200 group-hover:scale-[1.02]"
            />
        </div>
    );
}

export default function ScreenshotModal({
    user,
    timezone,
    onClose,
}: Props) {
    const [navState, setNavState] = useState<{
        userEmail: string;
        currentHourKey: string | null;
        hourIndexes: Record<string, number>;
        detailsOpen: boolean;
    }>(() => ({
        userEmail: user.email,
        currentHourKey: null,
        hourIndexes: {},
        detailsOpen: false,
    }));

    const isSameUser = navState.userEmail === user.email;
    const currentHourKey = isSameUser ? navState.currentHourKey : null;
    const hourIndexes = isSameUser ? navState.hourIndexes : {};
    const detailsOpen = isSameUser ? navState.detailsOpen : false;

    const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});
    const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

    const effectiveTimezone = resolveSafeTimezone(
        timezone || user.reportTimezone || user.timezone
    );

    const { hourGroups, hasMultipleDays } = useMemo(() => {
        const shots = Array.isArray(user.screenshots) ? user.screenshots : [];
        const sorted = [...shots].sort((a, b) => {
            const ta = new Date(a?.capturedAt).getTime();
            const tb = new Date(b?.capturedAt).getTime();
            return (isNaN(tb) ? 0 : tb) - (isNaN(ta) ? 0 : ta);
        });

        const groupMap = new Map<string, HourGroup>();
        const uniqueDates = new Set<string>();

        for (const shot of sorted) {
            const parsed = new Date(shot?.capturedAt);
            const isValid = !isNaN(parsed.getTime());

            const dateKey = isValid
                ? formatDateForApi(parsed, effectiveTimezone)
                : "unknown";
            const hourNum = isValid
                ? getTimePartsInTimezone(parsed, effectiveTimezone).hour
                : -1;
            const groupKey = `${dateKey}__${hourNum}`;

            if (isValid) {
                uniqueDates.add(dateKey);
            }

            const existing = groupMap.get(groupKey);
            if (existing) {
                existing.screenshots.push(shot);
            } else {
                groupMap.set(groupKey, {
                    key: groupKey,
                    dateKey,
                    dateLabel: isValid
                        ? formatDateInSafeTz(parsed, effectiveTimezone)
                        : "--",
                    hourLabel:
                        hourNum >= 0 ? getHourLabel(hourNum) : "Unknown Hour",
                    screenshots: [shot],
                });
            }
        }

        return {
            hourGroups: Array.from(groupMap.values()),
            hasMultipleDays: uniqueDates.size > 1,
        };
    }, [user.screenshots, effectiveTimezone]);

    // Lock background body scroll cleanly while the modal is mounted
    useEffect(() => {
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, []);

    // Support Escape to close when nested ScreenshotDetailsModal is not open
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape" && !detailsOpen) {
                e.preventDefault();
                onClose();
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => {
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [detailsOpen, onClose]);

    const activeGroup =
        hourGroups.find((g) => g.key === currentHourKey) ??
        hourGroups[0] ??
        null;

    const activeGroupKey = activeGroup?.key ?? null;
    const activeHourScreenshots = activeGroup?.screenshots ?? [];
    const totalInHour = activeHourScreenshots.length;
    const rawCurrentIndex = activeGroupKey
        ? (hourIndexes[activeGroupKey] ?? 0)
        : 0;
    const currentIndexInHour = Math.min(
        rawCurrentIndex,
        Math.max(0, totalInHour - 1)
    );
    const activeScreenshot =
        activeHourScreenshots[currentIndexInHour] ?? null;

    const goToGroupScreenshot = (
        groupKey: string,
        targetIndex: number,
        total: number,
        openDetails?: boolean
    ) => {
        if (!groupKey || total <= 0) return;

        const clampedIndex = Math.max(0, Math.min(targetIndex, total - 1));

        setNavState((prev) => {
            const matchesUser = prev.userEmail === user.email;
            return {
                userEmail: user.email,
                currentHourKey: groupKey,
                hourIndexes: {
                    ...(matchesUser ? prev.hourIndexes : {}),
                    [groupKey]: clampedIndex,
                },
                detailsOpen:
                    openDetails !== undefined
                        ? openDetails
                        : (matchesUser ? prev.detailsOpen : false),
            };
        });

        const rowEl = rowRefs.current[groupKey];
        const cardEl = cardRefs.current[`${groupKey}:${clampedIndex}`];
        if (rowEl && cardEl) {
            const targetLeft = Math.max(0, cardEl.offsetLeft - 4);
            rowEl.scrollTo({
                left: targetLeft,
                behavior: "smooth",
            });
        }
    };

    const userFullName =
        `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || user.email;

    return (
        <>
            <div
                role="dialog"
                aria-modal="true"
                aria-label={`${user.email}'s Screenshots`}
                className="relative z-50"
            >
                {/* BACKDROP */}
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity" />

                {/* MODAL POSITIONING */}
                <div
                    onClick={onClose}
                    className="fixed inset-0 z-50 flex items-center justify-center p-4"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        style={{ maxHeight: "78vh" }}
                        className="wc-screenshot-modal-shell w-full max-w-5xl flex flex-col transform overflow-hidden rounded-xl bg-white dark:bg-[#0F172A] border border-gray-200 dark:border-[#22324D] shadow-2xl transition-all"
                    >
                        {/* MODAL HEADER */}
                        <div className="shrink-0 sticky top-0 z-10 flex items-center justify-between border-b border-gray-200 dark:border-[#22324D] bg-gray-50 dark:bg-[#1E293B] px-5 py-3.5">
                            <div className="flex min-w-0 items-center">
                                {user.avatar?.trim() ? (
                                    <Image
                                        src={user.avatar}
                                        alt={userFullName}
                                        width={32}
                                        height={32}
                                        unoptimized
                                        className="mr-3 h-8 w-8 shrink-0 rounded-full object-cover shadow-sm"
                                    />
                                ) : (
                                    <div className="mr-3 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 dark:bg-indigo-950/70 font-semibold text-indigo-700 dark:text-indigo-300">
                                        {user.firstName
                                            ?.charAt(0)
                                            .toUpperCase() || "U"}
                                    </div>
                                )}

                                <div className="min-w-0">
                                    <h3 className="truncate text-base font-semibold text-gray-900 dark:text-white">
                                        {user.email}&apos;s Screenshots
                                    </h3>
                                    <p className="text-xs text-gray-500 dark:text-slate-400">
                                        {(user.screenshots?.length ?? 0)} screenshot
                                        {(user.screenshots?.length ?? 0) !== 1
                                            ? "s"
                                            : ""}{" "}
                                        • {effectiveTimezone}
                                    </p>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={onClose}
                                className="cursor-pointer rounded-full p-1.5 text-gray-500 dark:text-slate-300 transition-colors hover:bg-gray-200 dark:hover:bg-slate-700 hover:text-gray-900 dark:hover:text-white"
                                aria-label="Close dialog"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        {/* MODAL CONTENT */}
                        <div className="wc-screenshot-modal-body flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 bg-white dark:bg-[#0F172A]">
                                {hourGroups.length === 0 ? (
                                    <div className="flex min-h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-gray-300 dark:border-[#22324D] bg-white dark:bg-[#0F172A] p-8 text-center">
                                        <Camera className="mb-2 h-8 w-8 text-gray-300 dark:text-slate-600" />
                                        <p className="text-sm font-medium text-gray-700 dark:text-slate-200">
                                            No screenshots available
                                        </p>
                                    </div>
                                ) : (
                                    <div className="space-y-5">
                                        {hourGroups.map((group) => {
                                            const total = group.screenshots.length;
                                            const rawIndex = hourIndexes[group.key] ?? 0;
                                            const hourIndex = Math.min(
                                                rawIndex,
                                                Math.max(0, total - 1)
                                            );
                                            const hourActiveScreenshot =
                                                group.screenshots[hourIndex] ??
                                                group.screenshots[0];

                                            const isFirst = hourIndex === 0;
                                            const isLast = hourIndex >= total - 1;

                                            // Sliding window of up to 12 dots centered on active index
                                            const halfWindow = Math.floor(MAX_DOTS / 2);
                                            const startDot =
                                                total <= MAX_DOTS
                                                    ? 0
                                                    : Math.max(
                                                        0,
                                                        Math.min(
                                                            hourIndex - halfWindow,
                                                            total - MAX_DOTS
                                                        )
                                                    );
                                            const dotCount = Math.min(MAX_DOTS, total);
                                            const dotIndices = Array.from(
                                                { length: dotCount },
                                                (_, offset) => startDot + offset
                                            );

                                            return (
                                                <div
                                                    key={group.key}
                                                    className="min-w-0 overflow-hidden rounded-xl border border-gray-200 dark:border-[#22324D] bg-white dark:bg-[#0F172A] shadow-sm"
                                                >
                                                    {/* HOUR CONTROL BAR */}
                                                    <div className="wc-screenshot-hour-bar flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 dark:border-[#22324D] bg-gray-50 dark:bg-[#1E293B] px-4 py-2.5">
                                                        {/* HOUR + DATE + ACTIVE TIMESTAMP PILLS */}
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <div className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800/60 bg-indigo-50 dark:bg-indigo-950/70 px-3 py-1.5">
                                                                <span className="text-xs font-bold uppercase tracking-wide text-indigo-900 dark:text-indigo-200">
                                                                    {group.hourLabel}
                                                                </span>
                                                                <span className="text-indigo-400 dark:text-indigo-300">
                                                                    •
                                                                </span>
                                                                <span className="text-xs font-medium text-indigo-800 dark:text-indigo-200">
                                                                    {hasMultipleDays && hourActiveScreenshot
                                                                        ? formatDateInSafeTz(
                                                                            hourActiveScreenshot.capturedAt,
                                                                            effectiveTimezone,
                                                                            true
                                                                        )
                                                                        : group.dateLabel}
                                                                </span>
                                                            </div>

                                                            <div className="inline-flex items-center gap-2 rounded-lg border border-gray-200 dark:border-[#22324D] bg-white dark:bg-[#0F172A] px-2.5 py-1.5 shadow-2xs">
                                                                <span className="text-sm font-semibold text-gray-900 dark:text-white tabular-nums">
                                                                    {hourActiveScreenshot
                                                                        ? formatTimeInSafeTz(
                                                                            hourActiveScreenshot.capturedAt,
                                                                            effectiveTimezone
                                                                        )
                                                                        : "--"}
                                                                </span>
                                                                <span className="text-[11px] font-medium text-gray-600 dark:text-slate-300 tabular-nums">
                                                                    ({total} shot{total !== 1 ? "s" : ""})
                                                                </span>
                                                            </div>
                                                        </div>

                                                        {/* HOUR NAVIGATION */}
                                                        <div className="flex items-center gap-2">
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    goToGroupScreenshot(
                                                                        group.key,
                                                                        hourIndex - 1,
                                                                        total
                                                                    )
                                                                }
                                                                disabled={isFirst}
                                                                className={`flex h-8 w-8 items-center justify-center rounded-full border transition-all duration-200 ${isFirst
                                                                    ? "cursor-not-allowed border-gray-200 dark:border-slate-700 bg-gray-100 dark:bg-slate-800 text-gray-300 dark:text-slate-500"
                                                                    : "cursor-pointer border-gray-200 dark:border-[#22324D] bg-white dark:bg-[#0F172A] text-gray-700 dark:text-slate-100 hover:bg-gray-100 dark:hover:bg-slate-800 hover:text-gray-900 dark:hover:text-white"
                                                                    }`}
                                                                aria-label={`Previous screenshot for ${group.hourLabel} ${group.dateLabel}`}
                                                            >
                                                                <ChevronLeft className="h-4 w-4" />
                                                            </button>

                                                            {/* WINDOWED DOT INDICATORS */}
                                                            <div className="hidden items-center gap-1 sm:flex">
                                                                {dotIndices.map((dotIdx) => {
                                                                    const isActive = dotIdx === hourIndex;
                                                                    return (
                                                                        <button
                                                                            key={dotIdx}
                                                                            type="button"
                                                                            onClick={() =>
                                                                                goToGroupScreenshot(
                                                                                    group.key,
                                                                                    dotIdx,
                                                                                    total
                                                                                )
                                                                            }
                                                                            aria-label={`Screenshot ${dotIdx + 1} of ${total} for ${group.hourLabel}`}
                                                                            className={`h-1.5 cursor-pointer rounded-full transition-all duration-200 ${isActive
                                                                                ? "w-5 bg-indigo-600 dark:bg-indigo-400"
                                                                                : "w-1.5 bg-gray-200 hover:bg-gray-300 dark:bg-slate-700 dark:hover:bg-slate-600"
                                                                                }`}
                                                                        />
                                                                    );
                                                                })}
                                                            </div>

                                                            <span className="wc-screenshot-counter text-center text-xs font-medium text-gray-600 dark:text-slate-300 tabular-nums">
                                                                {hourIndex + 1} / {total}
                                                            </span>

                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    goToGroupScreenshot(
                                                                        group.key,
                                                                        hourIndex + 1,
                                                                        total
                                                                    )
                                                                }
                                                                disabled={isLast}
                                                                className={`flex h-8 w-8 items-center justify-center rounded-full border transition-all duration-200 ${isLast
                                                                    ? "cursor-not-allowed border-gray-200 dark:border-slate-700 bg-gray-100 dark:bg-slate-800 text-gray-300 dark:text-slate-500"
                                                                    : "cursor-pointer border-gray-200 dark:border-[#22324D] bg-white dark:bg-[#0F172A] text-gray-700 dark:text-slate-100 hover:bg-gray-100 dark:hover:bg-slate-800 hover:text-gray-900 dark:hover:text-white"
                                                                    }`}
                                                                aria-label={`Next screenshot for ${group.hourLabel} ${group.dateLabel}`}
                                                            >
                                                                <ChevronRight className="h-4 w-4" />
                                                            </button>
                                                        </div>
                                                    </div>

                                                    {/* HOUR PROGRESS BAR */}
                                                    <div className="h-1 w-full bg-gray-100 dark:bg-[#1E293B]">
                                                        <div
                                                            className="h-full bg-indigo-600 dark:bg-indigo-400 transition-all duration-200"
                                                            style={{
                                                                width:
                                                                    total > 0
                                                                        ? `${((hourIndex + 1) / total) * 100}%`
                                                                        : "0%",
                                                            }}
                                                        />
                                                    </div>

                                                    {/* SCREENSHOT ROW */}
                                                    <div className="bg-white dark:bg-[#0F172A] px-3 py-3.5">
                                                        <div
                                                            ref={(el) => {
                                                                rowRefs.current[group.key] = el;
                                                            }}
                                                            className="wc-screenshot-row relative flex min-w-0 gap-3 overflow-x-auto pb-1 scrollbar-hide"
                                                        >
                                                            {group.screenshots.map(
                                                                (
                                                                    screenshot: any,
                                                                    screenshotIndex: number
                                                                ) => {
                                                                    const isSelected =
                                                                        screenshotIndex === hourIndex;
                                                                    const score = Math.min(
                                                                        100,
                                                                        Math.max(
                                                                            0,
                                                                            Number(screenshot?.activityScore) || 0
                                                                        )
                                                                    );
                                                                    const activity =
                                                                        getActivityMeta(score);
                                                                    const shotKey = getScreenshotKey(
                                                                        screenshot,
                                                                        screenshotIndex
                                                                    );

                                                                    return (
                                                                        <div
                                                                            key={shotKey}
                                                                            ref={(el) => {
                                                                                cardRefs.current[
                                                                                    `${group.key}:${screenshotIndex}`
                                                                                ] = el;
                                                                            }}
                                                                            className="w-64 shrink-0"
                                                                        >
                                                                            <button
                                                                                type="button"
                                                                                onClick={() =>
                                                                                    goToGroupScreenshot(
                                                                                        group.key,
                                                                                        screenshotIndex,
                                                                                        total,
                                                                                        true
                                                                                    )
                                                                                }
                                                                                className={`group block w-full cursor-pointer overflow-hidden rounded-lg border bg-white dark:bg-[#0F172A] text-left shadow-sm transition-all duration-200 ${isSelected
                                                                                    ? "border-indigo-500 dark:border-indigo-400 border-2 shadow-md"
                                                                                    : "border-gray-200 dark:border-[#22324D] hover:border-indigo-300 dark:hover:border-indigo-500 hover:shadow-md"
                                                                                    }`}
                                                                            >
                                                                                <ModalThumbnail
                                                                                    key={screenshot?.imageUrl || shotKey}
                                                                                    src={screenshot?.imageUrl}
                                                                                    alt={
                                                                                        screenshot?.windowTitle ||
                                                                                        screenshot?.appName ||
                                                                                        "Screenshot"
                                                                                    }
                                                                                />

                                                                                {/* SCREENSHOT INFO */}
                                                                                <div className="border-t border-gray-200 dark:border-[#22324D] bg-gray-50 dark:bg-[#1E293B] p-2.5">
                                                                                    <div className="mb-1.5 flex items-center justify-between">
                                                                                        <div className="text-xs font-medium text-gray-800 dark:text-slate-100 tabular-nums">
                                                                                            {formatTimeInSafeTz(
                                                                                                screenshot?.capturedAt,
                                                                                                effectiveTimezone
                                                                                            )}
                                                                                        </div>

                                                                                        <div
                                                                                            className={`flex items-center gap-1 text-xs font-semibold tabular-nums ${activity.textClass}`}
                                                                                        >
                                                                                            <span
                                                                                                className="h-1.5 w-1.5 rounded-full"
                                                                                                style={{
                                                                                                    backgroundColor:
                                                                                                        activity.hex,
                                                                                                }}
                                                                                            />
                                                                                            {score}%
                                                                                        </div>
                                                                                    </div>

                                                                                    <div className="h-1 overflow-hidden rounded-full bg-gray-200 dark:bg-slate-700">
                                                                                        <div
                                                                                            className="h-full rounded-full"
                                                                                            style={{
                                                                                                width: `${score}%`,
                                                                                                backgroundColor:
                                                                                                    activity.hex,
                                                                                            }}
                                                                                        />
                                                                                    </div>
                                                                                </div>
                                                                            </button>
                                                                        </div>
                                                                    );
                                                                }
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                        </div>

                        {/* SCREENSHOT DETAILS MODAL */}
                        {detailsOpen && activeScreenshot && activeGroupKey && (
                            <ScreenshotDetailsModal
                                screenshot={activeScreenshot}
                                currentIndex={currentIndexInHour}
                                total={totalInHour}
                                timezone={effectiveTimezone}
                                onPrevious={() =>
                                    goToGroupScreenshot(
                                        activeGroupKey,
                                        currentIndexInHour - 1,
                                        totalInHour
                                    )
                                }
                                onNext={() =>
                                    goToGroupScreenshot(
                                        activeGroupKey,
                                        currentIndexInHour + 1,
                                        totalInHour
                                    )
                                }
                                onClose={() =>
                                    setNavState((prev) => ({
                                        userEmail: user.email,
                                        currentHourKey:
                                            prev.userEmail === user.email
                                                ? prev.currentHourKey
                                                : null,
                                        hourIndexes:
                                            prev.userEmail === user.email
                                                ? prev.hourIndexes
                                                : {},
                                        detailsOpen: false,
                                    }))
                                }
                            />
                        )}
                    </div>
                </div>
            </div>

            {/* SCOPED MODAL CONSTRAINTS & HIDDEN HORIZONTAL SCROLLBAR */}
            <style jsx global>{`
                .wc-screenshot-modal-shell {
                    max-height: 78vh;
                }

                .wc-screenshot-modal-body {
                    overflow-x: hidden;
                }

                .wc-screenshot-hour-bar {
                    min-height: 56px;
                }

                .wc-screenshot-counter {
                    min-width: 42px;
                }

                .wc-screenshot-row {
                    overflow-y: hidden;
                }

                .scrollbar-hide {
                    -ms-overflow-style: none;
                    scrollbar-width: none;
                }

                .scrollbar-hide::-webkit-scrollbar {
                    display: none;
                }
            `}</style>
        </>
    );
}
