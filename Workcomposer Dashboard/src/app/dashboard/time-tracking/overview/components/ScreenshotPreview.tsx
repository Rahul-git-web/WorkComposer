"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Camera } from "lucide-react";
import API from "@/api";
import { useDashboard } from "@/context/DashboardContext";
import { useAppTimezone } from "@/hooks/useAppTimezone";
import useDesktopNavigation from "@/hooks/useDesktopNavigation";
import {
    formatDateForApi,
    resolveSafeTimezone,
} from "@/utils/appTimezone";
import ScreenshotDetailsModal from "@/app/dashboard/time-tracking/screenshots/ScreenshotDetailsModal";

type Props = {
    userId: string;
    selectedDate: Date;
    initialData?: any[];
    onLoaded?: (hasData: boolean, error?: boolean) => void;
    onError?: (err: any) => void;
    onLoading?: (isLoading: boolean) => void;
};

function getActivityColor(score: number): string {
    if (score < 40) return "#EF4444";
    if (score < 70) return "#F59E0B";
    return "#22C55E";
}

function PreviewThumb({ src, alt }: { src?: string; alt: string }) {
    const [error, setError] = useState(false);

    if (!src || error) {
        return (
            <div className="flex h-24 w-full flex-col items-center justify-center gap-1 rounded-t-md bg-gray-100 dark:bg-slate-900 text-gray-400 dark:text-slate-500">
                <Camera className="h-5 w-5 opacity-60" />
                <span className="text-[10px]">Unavailable</span>
            </div>
        );
    }

    return (
        <Image
            src={src}
            alt={alt}
            width={500}
            height={300}
            unoptimized
            onError={() => setError(true)}
            className="w-full h-24 object-cover rounded-t-md"
        />
    );
}

export default function ScreenshotPreview({
    userId,
    selectedDate,
    initialData,
    onLoaded,
    onError,
    onLoading,
}: Props) {
    const { user } = useDashboard();
    const { navigateToReport } = useDesktopNavigation();

    const timezone = useAppTimezone();
    const safeTimezone = resolveSafeTimezone(timezone);

    const [screenshots, setScreenshots] = useState<any[]>(initialData || []);

    const canViewScreenshots = user?.screenshotAccess !== "none";

    const date = formatDateForApi(selectedDate, safeTimezone);
    const scopeKey = `${userId}::${date}`;

    const [selectedSelection, setSelectedSelection] = useState<{
        scopeKey: string;
        index: number;
    } | null>(null);
    const selectedShotIndex =
        selectedSelection?.scopeKey === scopeKey
            ? selectedSelection.index
            : null;

    useEffect(() => {
        if (initialData !== undefined) {
            setScreenshots(initialData);
            onLoaded?.(initialData.length > 0, false);
            onLoading?.(false);
            return;
        }

        if (!canViewScreenshots) {
            setScreenshots([]);
            onLoaded?.(false, false);
            onLoading?.(false);
            return;
        }

        const fetchScreenshots = async () => {
            onLoading?.(true);
            try {
                const res = await API.get(
                    `/screenshots/${userId}?date=${date}`
                );

                const list = Array.isArray(res.data?.screenshots)
                    ? res.data.screenshots
                    : [];
                setScreenshots(list);
                onLoaded?.(list.length > 0, false);
            } catch (err) {
                console.error(err);
                onLoaded?.(false, true);
                onError?.(err);
            } finally {
                onLoading?.(false);
            }
        };

        fetchScreenshots();
    }, [userId, date, canViewScreenshots, initialData]);

    if (!canViewScreenshots) {
        return null;
    }

    const formatTime = (capturedAt: unknown) => {
        const d = new Date(capturedAt as string | number | Date);
        if (isNaN(d.getTime())) return "--";
        try {
            return d.toLocaleTimeString([], {
                hour: "numeric",
                minute: "2-digit",
                timeZone: safeTimezone,
            });
        } catch {
            return d.toLocaleTimeString([], {
                hour: "numeric",
                minute: "2-digit",
            });
        }
    };

    const selectedShot =
        selectedShotIndex !== null
            ? (screenshots[selectedShotIndex] ?? null)
            : null;

    return (
        <div className="w-full min-w-0">
            <div className="flex items-center justify-between mb-2">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white whitespace-nowrap">
                    Screenshots
                </h3>

                <button
                    type="button"
                    title="View all"
                    onClick={() => {
                        navigateToReport(
                            "screenshots",
                            "/dashboard/time-tracking/screenshots"
                        );
                    }}
                    className="text-xs font-semibold cursor-pointer text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/70 border border-indigo-200/80 dark:border-indigo-800/50 rounded px-2.5 py-1 shadow-2xs transition-colors"
                >
                    View all
                </button>
            </div>

            <div className="rounded-lg">
                <div className="grid grid-cols-3 gap-3">
                    {screenshots.length === 0 ? (
                        <div className="col-span-3 flex items-center justify-center h-32 border border-dashed border-gray-300 dark:border-[#22324D] rounded-lg bg-white dark:bg-[#0F172A]">
                            <p className="text-sm text-gray-500 dark:text-slate-400">
                                No screenshots captured for this day
                            </p>
                        </div>
                    ) : (
                        screenshots.map((shot, index) => {
                            const score = Math.min(
                                100,
                                Math.max(0, Number(shot?.activityScore) || 0)
                            );
                            const color = getActivityColor(score);
                            const shotKey = String(
                                shot?._id || shot?.id || `${shot?.capturedAt || "shot"}-${index}`
                            );

                            return (
                                <button
                                    key={shotKey}
                                    type="button"
                                    onClick={() =>
                                        setSelectedSelection({
                                            scopeKey,
                                            index,
                                        })
                                    }
                                    className="relative block w-full text-left overflow-hidden rounded-md border border-gray-200 dark:border-[#22324D] shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer hover:scale-[1.01] hover:border-indigo-300 dark:hover:border-indigo-500/60 bg-white dark:bg-[#0F172A]"
                                >
                                    <PreviewThumb
                                        key={shot?.imageUrl || shotKey}
                                        src={shot?.imageUrl}
                                        alt={
                                            shot?.windowTitle ||
                                            shot?.appName ||
                                            "Screenshot"
                                        }
                                    />

                                    <div className="p-2.5 bg-white dark:bg-[#1E293B]/60 border-t border-gray-100 dark:border-[#22324D]">
                                        <div className="flex flex-wrap justify-between items-start mb-1">
                                            <div className="text-xs font-medium text-gray-700 dark:text-slate-200 mb-0.5 tabular-nums">
                                                {formatTime(shot?.capturedAt)}
                                            </div>

                                            <div
                                                className="text-xs font-semibold flex items-center gap-1 tabular-nums"
                                                style={{ color }}
                                            >
                                                <span
                                                    className="h-1.5 w-1.5 rounded-full"
                                                    style={{ backgroundColor: color }}
                                                />
                                                {score}%
                                            </div>
                                        </div>

                                        <div className="h-1 bg-gray-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                            <div
                                                className="h-full rounded-full"
                                                style={{
                                                    width: `${score}%`,
                                                    backgroundColor: color,
                                                }}
                                            />
                                        </div>
                                    </div>
                                </button>
                            );
                        })
                    )}
                </div>
            </div>

            {selectedShot && selectedShotIndex !== null && (
                <ScreenshotDetailsModal
                    screenshot={selectedShot}
                    currentIndex={selectedShotIndex}
                    total={screenshots.length}
                    timezone={safeTimezone}
                    onPrevious={() =>
                        setSelectedSelection((prev) => {
                            if (
                                prev?.scopeKey !== scopeKey ||
                                prev.index <= 0
                            ) {
                                return prev;
                            }
                            return { scopeKey, index: prev.index - 1 };
                        })
                    }
                    onNext={() =>
                        setSelectedSelection((prev) => {
                            if (
                                prev?.scopeKey !== scopeKey ||
                                prev.index >= screenshots.length - 1
                            ) {
                                return prev;
                            }
                            return { scopeKey, index: prev.index + 1 };
                        })
                    }
                    onClose={() => setSelectedSelection(null)}
                />
            )}
        </div>
    );
}
