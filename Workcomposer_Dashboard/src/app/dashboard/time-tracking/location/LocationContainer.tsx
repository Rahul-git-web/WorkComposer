"use client";

import { useEffect, useState } from "react";
import API from "@/api";
import LiveMap from "./LiveMap";
import { formatDateForApi } from "@/utils/appTimezone";
import { useTimeTracking } from "@/context/TimeTrackingContext";
import WorkComposerLoader from "@/components/loading/WorkComposerLoader";

function buildLocationsSignature(list: any[]): string {
    if (!Array.isArray(list) || list.length === 0) return "";
    return list
        .map((loc) =>
            [
                loc?._id || "",
                loc?.user?._id || loc?.user?.id || "",
                loc?.latitude ?? "",
                loc?.longitude ?? "",
                loc?.accuracy ?? "",
                loc?.trackedAt ?? "",
                loc?.address ?? "",
                loc?.city ?? "",
                loc?.state ?? "",
                loc?.country ?? "",
                loc?.postalCode ?? "",
                loc?.ipAddress ?? "",
                loc?.serviceProvider ?? "",
                loc?.user?.avatar ?? "",
            ].join("|")
        )
        .join(";");
}

type Props = {
    reportRange?: {
        startDate: Date;
        endDate: Date;
    };
    selectedTeams?: any[];
    selectedUsers?: any[];
    sortBy?: string;
    order?: string;
    refreshKey?: number | undefined;
    isRefreshing?: boolean | undefined;
};

export default function LocationContainer({
    reportRange,
    selectedTeams = [],
    selectedUsers = [],
    sortBy = "name",
    order = "asc",
    refreshKey = 0,
    isRefreshing = false,
}: Props) {

    const { timezone } = useTimeTracking();

    const [locations, setLocations] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        let active = true;
        const startDate = formatDateForApi(
            reportRange?.startDate || new Date(),
            timezone
        );
        const endDate = formatDateForApi(
            reportRange?.endDate || new Date(),
            timezone
        );
        const todayStr = formatDateForApi(new Date(), timezone);
        const isLiveRange = endDate >= todayStr;

        const teamIdsParam = (selectedTeams || [])
            .map((t: any) => (typeof t === "string" ? t : t?._id || t?.id))
            .filter(Boolean)
            .join(",");
        const userIdsParam = (selectedUsers || [])
            .map((u: any) => (typeof u === "string" ? u : u?._id || u?.id))
            .filter(Boolean)
            .join(",");

        const fetchLocations = async (showSpinner: boolean) => {
            try {
                if (showSpinner) {
                    setLoading(true);
                }

                const { data } = await API.get("/locations", {
                    params: {
                        startDate,
                        endDate,
                        timezone,
                        teams: teamIdsParam,
                        users: userIdsParam,
                        sortBy,
                        order,
                    },
                });

                if (!active) return;

                const nextList = Array.isArray(data) ? data : [];
                const nextSig = buildLocationsSignature(nextList);

                setLocations((prev) =>
                    buildLocationsSignature(prev) === nextSig ? prev : nextList
                );
            } catch (err) {
                console.error(err);
            } finally {
                if (active && showSpinner) {
                    setLoading(false);
                }
            }
        };

        fetchLocations(true);

        const interval = isLiveRange
            ? setInterval(() => {
                  fetchLocations(false);
              }, 5000)
            : null;

        return () => {
            active = false;
            if (interval) clearInterval(interval);
        };
    }, [
        reportRange,
        selectedTeams,
        selectedUsers,
        sortBy,
        order,
        refreshKey,
        timezone,
    ]);

    return (
        <div className="relative z-0 h-full">
            <LiveMap
                locations={locations}
                reportRange={reportRange}
                timezone={timezone}
            />

            {(loading || isRefreshing) && (
                <WorkComposerLoader
                    variant="overlay"
                    label="Fetching locations..."
                    subLabel="Please wait while we update the locations"
                    className="rounded-lg"
                />
            )}
        </div>
    );
}