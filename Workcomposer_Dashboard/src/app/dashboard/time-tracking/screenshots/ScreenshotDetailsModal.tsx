"use client";

import Image from "next/image";
import { PiImage } from "react-icons/pi";
import { LiaExternalLinkAltSolid } from "react-icons/lia";
import { HiArrowUturnRight } from "react-icons/hi2";
import { HiOutlineCalendar, HiOutlineLightningBolt } from "react-icons/hi";
import { GoCpu } from "react-icons/go";
import { MdOutlineSubtitles } from "react-icons/md";
import { X, ChevronLeft, Clock, ChevronRight, Layers } from "lucide-react";
import { useEffect, useState } from "react";
import { resolveSafeTimezone } from "@/utils/appTimezone";

export type ScreenshotOtherApp = {
    appName: string;
    durationSeconds?: number;
    windowTitle?: string;
};

type ScreenshotItem = {
    _id?: string;
    id?: string;
    imageUrl?: string;
    capturedAt?: string | Date;
    activityScore?: number;
    appName?: string;
    windowTitle?: string;
    otherApps?: ScreenshotOtherApp[];
    [key: string]: any;
};

type Props = {
    screenshot: ScreenshotItem;
    currentIndex: number;
    total: number;
    onPrevious?: () => void;
    onNext?: () => void;
    onClose: () => void;
    timezone?: string | undefined;
};

function formatOtherAppDuration(seconds?: number): string {
    const total = Math.round(Number(seconds) || 0);
    if (total <= 0) return "";
    const hours = Math.floor(total / 3600);
    const mins = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    if (hours > 0) return `${hours}h ${mins}m`;
    if (mins > 0) return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
    return `${secs}s`;
}

function getActivityColor(score: number): string {
    if (score < 40) return "#EF4444";
    if (score < 70) return "#F59E0B";
    return "#22C55E";
}

export default function ScreenshotDetailsModal({
    screenshot,
    currentIndex = 0,
    total = 1,
    onPrevious = () => { },
    onNext = () => { },
    onClose,
    timezone,
}: Props) {
    const shotKey = String(
        screenshot?._id ||
        screenshot?.id ||
        screenshot?.imageUrl ||
        screenshot?.capturedAt ||
        ""
    );
    const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
    const [zoomState, setZoomState] = useState<{
        shotKey: string;
        active: boolean;
        x: number;
        y: number;
    }>({
        shotKey: "",
        active: false,
        x: 50,
        y: 50,
    });

    const effectiveTimezone = resolveSafeTimezone(timezone);
    const otherApps: ScreenshotOtherApp[] = Array.isArray(screenshot?.otherApps)
        ? screenshot.otherApps.filter(
            (app): app is ScreenshotOtherApp =>
                Boolean(app && typeof app.appName === "string" && app.appName.trim())
        )
        : [];
    const activityScore = Math.min(
        100,
        Math.max(0, Number(screenshot?.activityScore) || 0)
    );
    const imageUrl = typeof screenshot?.imageUrl === "string" ? screenshot.imageUrl : "";
    const hasImageUrl = Boolean(imageUrl);
    const imageError = Boolean(
        hasImageUrl && failedImageUrl === imageUrl
    );
    const zoomed = zoomState.shotKey === shotKey && zoomState.active;
    const position =
        zoomState.shotKey === shotKey
            ? { x: zoomState.x, y: zoomState.y }
            : { x: 50, y: 50 };

    const handleMouseMove = (
        e: React.MouseEvent<HTMLDivElement>
    ) => {
        const { left, top, width, height } =
            e.currentTarget.getBoundingClientRect();

        if (!width || !height) return;

        const x = ((e.clientX - left) / width) * 100;
        const y = ((e.clientY - top) / height) * 100;

        setZoomState({
            shotKey,
            active: hasImageUrl && !imageError,
            x,
            y,
        });
    };

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "ArrowLeft" && currentIndex > 0) {
                e.preventDefault();
                onPrevious();
            } else if (e.key === "ArrowRight" && currentIndex < total - 1) {
                e.preventDefault();
                onNext();
            } else if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
                onClose();
            }
        };

        window.addEventListener("keydown", handleKeyDown, true);
        return () => {
            window.removeEventListener("keydown", handleKeyDown, true);
        };
    }, [currentIndex, total, onPrevious, onNext, onClose]);

    useEffect(() => {
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, []);

    const formatScreenshotDate = () => {
        if (!screenshot?.capturedAt) return "--";
        const d = new Date(screenshot.capturedAt);
        if (isNaN(d.getTime())) return "--";
        try {
            return d.toLocaleDateString("en-US", {
                year: "numeric",
                month: "long",
                day: "numeric",
                timeZone: effectiveTimezone,
            });
        } catch {
            return d.toLocaleDateString("en-US", {
                year: "numeric",
                month: "long",
                day: "numeric",
            });
        }
    };

    const formatScreenshotTime = () => {
        if (!screenshot?.capturedAt) return "--";
        const d = new Date(screenshot.capturedAt);
        if (isNaN(d.getTime())) return "--";
        try {
            return d.toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
                timeZone: effectiveTimezone,
            });
        } catch {
            return d.toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
            });
        }
    };

    const handleOpenInNewTab = () => {
        if (!screenshot?.imageUrl) return;
        window.open(screenshot.imageUrl, "_blank", "noopener,noreferrer");
    };

    return (
        <div role="dialog" aria-modal="true" aria-label="Screenshot Details" className="relative z-50">
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity" />
            <div
                onClick={onClose}
                className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto overscroll-contain"
            >
                <div
                    onClick={(e) => e.stopPropagation()}
                    className="wc-details-shell my-auto w-full max-w-5xl max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] flex flex-col transform overflow-hidden rounded-xl bg-white dark:bg-[#0F172A] border border-gray-200 dark:border-[#22324D] shadow-2xl transition-all"
                >
                    {/* Header */}
                    <div className="shrink-0 bg-gray-50 dark:bg-[#1E293B] border-b border-gray-200 dark:border-[#22324D] px-4 py-2.5 flex justify-between items-center">
                        <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center">
                            <PiImage className="h-5 w-5 mr-2 text-indigo-600 dark:text-indigo-400" />
                            Screenshot Details
                        </h2>
                        <div className="flex items-center space-x-2">
                            <button
                                type="button"
                                disabled={!hasImageUrl}
                                onClick={handleOpenInNewTab}
                                className={`inline-flex items-center px-2.5 py-1 border border-gray-300 dark:border-[#22324D] text-sm font-medium rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 ${hasImageUrl
                                    ? "cursor-pointer text-gray-700 dark:text-slate-100 bg-white dark:bg-[#0F172A] hover:bg-gray-100 dark:hover:bg-slate-800"
                                    : "cursor-not-allowed opacity-50 text-gray-400 dark:text-slate-500 bg-gray-100 dark:bg-slate-800"
                                    }`}
                                title="Open in new tab"
                            >
                                <LiaExternalLinkAltSolid className="w-4 h-4 mr-1.5" />
                                Open in new tab
                            </button>

                            <button
                                type="button"
                                onClick={onClose}
                                className="cursor-pointer inline-flex items-center px-2.5 py-1 border border-transparent text-sm font-medium rounded-md text-gray-700 dark:text-slate-200 hover:bg-gray-200 dark:hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors"
                                title="Close"
                            >
                                <X className="w-4 h-4 mr-1.5" />
                                Close
                            </button>
                        </div>
                    </div>

                    {/* Split Content */}
                    <div className="wc-details-split flex flex-col md:flex-row md:items-stretch min-h-0 flex-1 overflow-y-auto md:overflow-hidden overscroll-contain [scrollbar-width:thin] [scrollbar-color:rgba(148,163,184,0.45)_transparent] dark:[scrollbar-color:rgba(71,85,105,0.65)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-gray-300/80 dark:[&::-webkit-scrollbar-thumb]:bg-slate-700/80">
                        {/* Image & Navigation Column */}
                        <div className="wc-details-media-pane shrink-0 md:shrink md:w-2/3 flex flex-col min-h-0 bg-gray-100 dark:bg-slate-900">
                            <div className="relative flex-1 min-h-0 overflow-hidden flex items-center justify-center bg-gray-100 dark:bg-slate-900">
                                <div
                                    className="wc-details-zoom-viewport w-full h-full flex items-center justify-center overflow-hidden cursor-zoom-in"
                                    onMouseEnter={() => {
                                        if (hasImageUrl && !imageError) {
                                            setZoomState((prev) => ({
                                                shotKey,
                                                active: true,
                                                x: prev.shotKey === shotKey ? prev.x : 50,
                                                y: prev.shotKey === shotKey ? prev.y : 50,
                                            }));
                                        }
                                    }}
                                    onMouseLeave={() =>
                                        setZoomState({
                                            shotKey,
                                            active: false,
                                            x: 50,
                                            y: 50,
                                        })
                                    }
                                    onMouseMove={handleMouseMove}
                                >
                                    {imageError || !hasImageUrl ? (
                                        <div className="w-full h-64 flex flex-col items-center justify-center bg-gray-100 dark:bg-slate-900 text-gray-400 dark:text-slate-500">
                                            <PiImage className="w-16 h-16 mb-2 opacity-50" />
                                            <span className="text-sm">Screenshot preview unavailable</span>
                                        </div>
                                    ) : (
                                        <Image
                                            src={imageUrl}
                                            alt="Screenshot"
                                            width={1200}
                                            height={800}
                                            unoptimized
                                            onError={() =>
                                                setFailedImageUrl(imageUrl)
                                            }
                                            className="wc-details-image w-full h-auto object-contain transition-transform duration-75"
                                            style={{
                                                transformOrigin: `${position.x}% ${position.y}%`,
                                                transform: zoomed ? "scale(2)" : "scale(1)",
                                            }}
                                        />
                                    )}
                                </div>
                            </div>

                            {total > 1 && (
                                <div className="shrink-0 flex justify-center items-center py-2 px-3 bg-gray-50 dark:bg-[#1E293B] border-t border-gray-200 dark:border-[#22324D]">
                                    <div className="flex items-center space-x-4">
                                        {currentIndex > 0 && (
                                            <button
                                                type="button"
                                                onClick={onPrevious}
                                                className="cursor-pointer inline-flex items-center px-3 py-1 border border-gray-300 dark:border-[#22324D] rounded-md shadow-sm text-sm font-medium text-gray-700 dark:text-slate-100 bg-white dark:bg-[#0F172A] hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
                                            >
                                                <ChevronLeft className="w-5 h-5 mr-1.5" />
                                                Previous
                                            </button>
                                        )}

                                        <div className="text-xs font-medium text-gray-700 dark:text-slate-200 flex items-center tabular-nums">
                                            <HiArrowUturnRight className="w-4 h-4 mr-1 text-indigo-500 dark:text-indigo-400" />
                                            {currentIndex + 1} / {total} • Use arrow keys to navigate
                                        </div>

                                        {currentIndex < total - 1 && (
                                            <button
                                                type="button"
                                                onClick={onNext}
                                                className="cursor-pointer inline-flex items-center px-3 py-1 border border-gray-300 dark:border-[#22324D] rounded-md shadow-sm text-sm font-medium text-gray-700 dark:text-slate-100 bg-white dark:bg-[#0F172A] hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
                                            >
                                                Next
                                                <ChevronRight className="w-5 h-5 ml-1.5" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Metadata Sidebar */}
                        <div className="wc-details-sidebar md:w-1/3 md:relative md:min-h-0 bg-white dark:bg-[#0F172A] border-t md:border-t-0 md:border-l border-gray-200 dark:border-[#22324D]">
                            <div className="wc-details-sidebar-scroll md:absolute md:inset-0 p-4 md:overflow-y-auto md:overscroll-contain [scrollbar-width:thin] [scrollbar-color:rgba(148,163,184,0.45)_transparent] dark:[scrollbar-color:rgba(71,85,105,0.65)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-gray-300/80 dark:[&::-webkit-scrollbar-thumb]:bg-slate-700/80">
                            <div className="mb-3 pb-3 border-b border-gray-200 dark:border-[#22324D]">
                                <div className="flex items-center mb-1">
                                    <HiOutlineCalendar className="h-4 w-4 text-gray-500 dark:text-slate-400 mr-1.5 shrink-0" />
                                    <h3 className="text-base font-semibold text-gray-900 dark:text-white">
                                        {formatScreenshotDate()}
                                    </h3>
                                </div>
                                <div className="flex items-center">
                                    <Clock className="h-4 w-4 text-gray-500 dark:text-slate-400 mr-1.5 shrink-0" />
                                    <p className="text-sm text-gray-600 dark:text-slate-300 tabular-nums">
                                        {formatScreenshotTime()}
                                    </p>
                                </div>
                            </div>

                            <div className="mb-3 pb-3 border-b border-gray-200 dark:border-[#22324D]">
                                <div className="flex items-center mb-2">
                                    <HiOutlineLightningBolt
                                        className="h-4 w-4 mr-1.5 shrink-0"
                                        style={{ color: getActivityColor(activityScore) }}
                                    />
                                    <div
                                        className="text-sm font-medium tabular-nums"
                                        style={{ color: getActivityColor(activityScore) }}
                                    >
                                        Activity Level:{" "}
                                        <span className="font-bold">{activityScore}%</span>
                                    </div>
                                </div>

                                <div className="w-full h-3 bg-gray-100 dark:bg-[#1E293B] rounded-full overflow-hidden shadow-inner">
                                    <div
                                        className="h-full rounded-full transition-all duration-500"
                                        style={{
                                            width: `${activityScore}%`,
                                            backgroundColor: getActivityColor(activityScore),
                                        }}
                                    />
                                </div>

                                <div className="text-xs text-gray-500 dark:text-slate-400 mt-1.5">
                                    {activityScore < 40
                                        ? "Low activity level"
                                        : activityScore < 70
                                            ? "Medium activity level"
                                            : "High activity level"}
                                </div>
                            </div>

                            <div className="mb-3 pb-3 border-b border-gray-200 dark:border-[#22324D]">
                                <div className="flex items-center mb-2">
                                    <GoCpu className="h-4 w-4 text-indigo-500 dark:text-indigo-400 mr-1.5 shrink-0" />
                                    <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                                        Application Used
                                    </h3>
                                </div>
                                <div className="flex items-center p-2 bg-gray-50 dark:bg-[#1E293B]/70 border border-gray-200 dark:border-[#22324D] rounded-md shadow-2xs hover:bg-gray-100 dark:hover:bg-[#1E293B] transition-colors">
                                    <div
                                        className="shrink-0 w-6 h-6 rounded-full flex items-center justify-center mr-2"
                                        style={{ backgroundColor: "rgba(79, 70, 229, 0.14)" }}
                                    >
                                        <div
                                            className="w-2 h-2 rounded-full"
                                            style={{ backgroundColor: "rgb(79, 70, 229)" }}
                                        />
                                    </div>

                                    <div className="grow min-w-0">
                                        <span className="text-xs font-medium text-gray-800 dark:text-slate-100 truncate block">
                                            {screenshot?.appName || "Unknown App"}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Window Title */}
                            <div className="pb-1">
                                <div className="flex items-center mb-2">
                                    <MdOutlineSubtitles className="h-4 w-4 text-indigo-500 dark:text-indigo-400 mr-1.5 shrink-0" />
                                    <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                                        Window Title
                                    </h3>
                                </div>
                                <div className="flex items-center p-2 bg-gray-50 dark:bg-[#1E293B]/70 border border-gray-200 dark:border-[#22324D] rounded-md shadow-2xs hover:bg-gray-100 dark:hover:bg-[#1E293B] transition-colors">
                                    <div
                                        className="shrink-0 w-6 h-6 rounded-full flex items-center justify-center mr-2"
                                        style={{ backgroundColor: "rgba(79, 70, 229, 0.14)" }}
                                    >
                                        <div
                                            className="w-2 h-2 rounded-full"
                                            style={{ backgroundColor: "rgb(79, 70, 229)" }}
                                        />
                                    </div>
                                    <p className="text-xs text-gray-700 dark:text-slate-200 break-words">
                                        {screenshot?.windowTitle || "No title"}
                                    </p>
                                </div>
                            </div>

                            {/* Other Used Applications in Interval */}
                            {otherApps.length > 0 && (
                                <div className="mt-3 pt-3 border-t border-gray-200 dark:border-[#22324D]">
                                    <div className="flex items-center justify-between mb-2">
                                        <div className="flex items-center">
                                            <Layers className="h-4 w-4 text-indigo-500 dark:text-indigo-400 mr-1.5 shrink-0" />
                                            <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                                                Other Used Applications
                                            </h3>
                                        </div>
                                        <span className="text-[11px] font-semibold tabular-nums px-1.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/50">
                                            {otherApps.length}
                                        </span>
                                    </div>

                                    <div className="space-y-1.5">
                                        {otherApps.map((app, index) => {
                                            const durationLabel = formatOtherAppDuration(app.durationSeconds);
                                            const scopedTitle =
                                                typeof app.windowTitle === "string" &&
                                                app.windowTitle.trim() &&
                                                app.windowTitle.trim().toLowerCase() !== "unknown"
                                                    ? app.windowTitle.trim()
                                                    : "";

                                            return (
                                                <div
                                                    key={`${app.appName}-${index}`}
                                                    className="p-2 bg-gray-50 dark:bg-[#1E293B]/70 border border-gray-200 dark:border-[#22324D] rounded-md shadow-2xs hover:bg-gray-100 dark:hover:bg-[#1E293B] transition-colors"
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <div className="flex items-center min-w-0">
                                                            <div
                                                                className="shrink-0 w-5 h-5 rounded-full flex items-center justify-center mr-2"
                                                                style={{ backgroundColor: "rgba(99, 102, 241, 0.14)" }}
                                                            >
                                                                <div
                                                                    className="w-1.5 h-1.5 rounded-full"
                                                                    style={{ backgroundColor: "rgb(99, 102, 241)" }}
                                                                />
                                                            </div>
                                                            <span className="text-xs font-medium text-gray-800 dark:text-slate-100 truncate">
                                                                {app.appName}
                                                            </span>
                                                        </div>

                                                        {durationLabel && (
                                                            <span className="shrink-0 text-[11px] font-medium tabular-nums px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/50">
                                                                {durationLabel}
                                                            </span>
                                                        )}
                                                    </div>

                                                    {scopedTitle && (
                                                        <p
                                                            title={scopedTitle}
                                                            className="mt-1 pl-7 text-[11px] text-gray-500 dark:text-slate-400 truncate"
                                                        >
                                                            {scopedTitle}
                                                        </p>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <style jsx global>{`
                .wc-details-zoom-viewport,
                .wc-details-image {
                    max-height: 75vh;
                }

                .wc-details-split {
                    overflow-y: auto;
                    overscroll-behavior: contain;
                    scrollbar-width: thin;
                    scrollbar-color: rgba(148, 163, 184, 0.45) transparent;
                }

                .wc-details-media-pane {
                    flex-shrink: 0;
                }

                .wc-details-sidebar {
                    border-top: 1px solid #e5e7eb;
                }

                [data-theme="dark"] .wc-details-sidebar {
                    border-top-color: #22324d;
                }

                .wc-details-sidebar-scroll {
                    padding: 1rem;
                    scrollbar-width: thin;
                    scrollbar-color: rgba(148, 163, 184, 0.45) transparent;
                }

                [data-theme="dark"] .wc-details-split,
                [data-theme="dark"] .wc-details-sidebar-scroll {
                    scrollbar-color: rgba(71, 85, 105, 0.65) transparent;
                }

                .wc-details-split::-webkit-scrollbar,
                .wc-details-sidebar-scroll::-webkit-scrollbar {
                    width: 6px;
                }

                .wc-details-split::-webkit-scrollbar-track,
                .wc-details-sidebar-scroll::-webkit-scrollbar-track {
                    background: transparent;
                }

                .wc-details-split::-webkit-scrollbar-thumb,
                .wc-details-sidebar-scroll::-webkit-scrollbar-thumb {
                    border-radius: 9999px;
                    background-color: rgba(209, 213, 219, 0.85);
                }

                [data-theme="dark"] .wc-details-split::-webkit-scrollbar-thumb,
                [data-theme="dark"] .wc-details-sidebar-scroll::-webkit-scrollbar-thumb {
                    background-color: rgba(51, 65, 85, 0.85);
                }

                @media (min-width: 768px) {
                    .wc-details-split {
                        align-items: stretch;
                        overflow: hidden;
                    }

                    .wc-details-media-pane {
                        flex-shrink: 1;
                    }

                    .wc-details-zoom-viewport {
                        max-height: 100%;
                    }

                    .wc-details-sidebar {
                        position: relative;
                        min-height: 0;
                        border-top-width: 0;
                        border-left: 1px solid #e5e7eb;
                    }

                    [data-theme="dark"] .wc-details-sidebar {
                        border-left-color: #22324d;
                    }

                    .wc-details-sidebar-scroll {
                        position: absolute;
                        inset: 0;
                        padding: 1rem;
                        overflow-y: auto;
                        overscroll-behavior: contain;
                    }
                }
            `}</style>
        </div>
    );
}
