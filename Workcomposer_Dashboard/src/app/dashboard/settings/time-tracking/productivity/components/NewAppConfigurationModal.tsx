"use client";

import API from "@/api";
import toast from "react-hot-toast";
import { AppWindow, Users, User, CheckCircle2, Check, Search, X } from "lucide-react";
import { LuCircleCheck } from "react-icons/lu";
import { BsInfoCircle } from "react-icons/bs";
import { TiWarningOutline } from "react-icons/ti";
import { PiUmbrellaDuotone } from "react-icons/pi";
import { useEffect, useState } from "react";
import { SkeletonTableRows } from "@/components/loading/SectionSkeleton";

type Props = {
    open: boolean;
    editingApp?: any;
    onClose: () => void;
    onSuccess: () => void;
};
const getEntityId = (item: any): string => {
    if (!item) return "";
    if (typeof item === "string") return item;
    return String(item._id ?? item.id ?? "");
};

export default function NewAppConfigurationModal({
    open,
    editingApp,
    onClose,
    onSuccess,
}: Props) {

    const [appName, setAppName] = useState("");
    const [classification, setClassification] = useState("productive");
    const [preventBreakMode, setPreventBreakMode] = useState(false);
    const [disableIdleCalculation, setDisableIdleCalculation] = useState(false);
    const [activeTab, setActiveTab] = useState<"details" | "exclusions">("details");
    const [exclusionTab, setExclusionTab] = useState<"teams" | "users">("teams");
    const [teams, setTeams] = useState<any[]>([]);
    const [selectedTeams, setSelectedTeams] = useState<string[]>([]);
    const [teamSearch, setTeamSearch] = useState("");
    const [loadingTeams, setLoadingTeams] = useState(false);
    const [users, setUsers] = useState<any[]>([]);
    const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
    const [userSearch, setUserSearch] = useState("");
    const [selectedTeamFilter, setSelectedTeamFilter] = useState("all");
    const [loadingUsers, setLoadingUsers] = useState(false);
    const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});
    const [saving, setSaving] = useState(false);

    const resetModalFilters = () => {
        setTeamSearch("");
        setUserSearch("");
        setSelectedTeamFilter("all");
        setActiveTab("details");
        setExclusionTab("teams");
        setFailedAvatars({});
    };

    const resetForm = () => {
        setAppName("");
        setClassification("productive");
        setPreventBreakMode(false);
        setDisableIdleCalculation(false);
        setSelectedTeams([]);
        setSelectedUsers([]);
        resetModalFilters();
    };

    useEffect(() => {
        if (!open) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape" && !saving) {
                onClose();
            }
        };

        window.addEventListener("keydown", handleKeyDown);

        return () => {
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [open, saving, onClose]);

    useEffect(() => {
        if (!open) return;

        if (!editingApp) {
            resetForm();
            return;
        }

        resetModalFilters();
        setAppName(editingApp.appName || "");
        setClassification(editingApp.productivity || "productive");
        setPreventBreakMode(Boolean(editingApp.preventBreakMode));
        setDisableIdleCalculation(Boolean(editingApp.disableIdleCalculation));

        setSelectedTeams(
            Array.from(
                new Set(
                    (editingApp.excludedTeams || []).map(getEntityId).filter(Boolean)
                )
            )
        );

        setSelectedUsers(
            Array.from(
                new Set(
                    (editingApp.excludedUsers || []).map(getEntityId).filter(Boolean)
                )
            )
        );
    }, [open, editingApp]);

    const fetchTeams = async () => {
        try {
            setLoadingTeams(true);
            const { data } = await API.get("/teams");
            setTeams(Array.isArray(data) ? data : data?.teams || []);
        } catch (error) {
            console.error(error);
            toast.error("Failed to load teams.");
        } finally {
            setLoadingTeams(false);
        }
    };

    const handleCreate = async () => {
        if (saving) return;

        if (!appName.trim()) {
            toast.error("Application name is required.");
            return;
        }

        try {
            setSaving(true);
            const isProductive = classification === "productive";
            const payload = {
                appName: appName.trim(),
                productivity: classification,
                preventBreakMode: isProductive ? preventBreakMode : false,
                disableIdleCalculation: isProductive ? disableIdleCalculation : false,
                excludedTeams: selectedTeams,
                excludedUsers: selectedUsers,
            };

            const editId = getEntityId(editingApp);
            if (editingApp && editId) {
                await API.put(
                    `/app-classifications/${editId}`,
                    payload
                );

                toast.success("App configuration updated successfully.");
            } else {
                await API.post(
                    "/app-classifications",
                    payload
                );

                toast.success("App configuration created successfully.");
            }

            await onSuccess();

            resetForm();

            onClose();
        } catch (error: any) {
            toast.error(
                error?.response?.data?.message ||
                `Failed to ${editingApp ? "update" : "create"} app configuration.`
            );
        } finally {
            setSaving(false);
        }
    };

    const filteredTeams = teams.filter((team) =>
        (team.name || "").toLowerCase().includes(teamSearch.toLowerCase())
    );

    const selectedFilteredTeamsCount = filteredTeams.filter((team: any) =>
        selectedTeams.includes(getEntityId(team))
    ).length;

    const allTeamsSelected =
        filteredTeams.length > 0 &&
        selectedFilteredTeamsCount === filteredTeams.length;

    const someTeamsSelected =
        selectedFilteredTeamsCount > 0 && !allTeamsSelected;

    const toggleSelectAllTeams = (checked: boolean) => {
        if (checked) {
            const ids = filteredTeams.map(getEntityId).filter(Boolean);

            setSelectedTeams([
                ...new Set([...selectedTeams, ...ids]),
            ]);
        } else {
            const filteredIdSet = new Set(filteredTeams.map(getEntityId).filter(Boolean));
            setSelectedTeams(
                selectedTeams.filter((id) => !filteredIdSet.has(id))
            );
        }
    };


    const fetchUsers = async () => {
        try {
            setLoadingUsers(true);

            const { data } = await API.get("/users");

            setUsers(
                Array.isArray(data)
                    ? data
                    : data.users || data.data || []
            );
        } catch (error: any) {
            console.error("USERS FETCH ERROR:", error);

            toast.error(
                error?.response?.data?.message ||
                "Failed to load users."
            );
        } finally {
            setLoadingUsers(false);
        }
    };

    useEffect(() => {
        if (!open) return;
        if (activeTab !== "exclusions") return;

        if (exclusionTab === "teams") {
            fetchTeams();
        }

        if (exclusionTab === "users") {
            fetchUsers();
            fetchTeams();
        }
    }, [open, activeTab, exclusionTab]);

    const filteredUsers = users.filter((user: any) => {
        const searchQuery = userSearch.trim().toLowerCase();
        const matchesSearch =
            !searchQuery ||
            user.firstName?.toLowerCase().includes(searchQuery) ||
            user.lastName?.toLowerCase().includes(searchQuery) ||
            user.email?.toLowerCase().includes(searchQuery);

        const userTeamId = getEntityId(user.team);
        const matchesTeam =
            selectedTeamFilter === "all" ||
            userTeamId === selectedTeamFilter;

        return matchesSearch && matchesTeam;
    });

    const selectedFilteredUsersCount = filteredUsers.filter((user: any) =>
        selectedUsers.includes(getEntityId(user))
    ).length;

    const allUsersSelected =
        filteredUsers.length > 0 &&
        selectedFilteredUsersCount === filteredUsers.length;

    const someUsersSelected =
        selectedFilteredUsersCount > 0 && !allUsersSelected;

    const toggleSelectAllUsers = (checked: boolean) => {
        if (checked) {
            const ids = filteredUsers.map(getEntityId).filter(Boolean);

            setSelectedUsers([
                ...new Set([...selectedUsers, ...ids]),
            ]);
        } else {
            const filteredIdSet = new Set(filteredUsers.map(getEntityId).filter(Boolean));
            setSelectedUsers(
                selectedUsers.filter((id) => !filteredIdSet.has(id))
            );
        }
    };

    if (!open) return null;

    return (
        <div
            className="fixed inset-0 z-[99999] bg-black/40 backdrop-blur-sm flex items-center justify-center p-6"
            onClick={() => {
                if (!saving) onClose();
            }}
        >
            <div
                className="bg-white dark:bg-[#0F172A] border border-gray-200 dark:border-[#22324D] w-full max-w-4xl h-[91vh] rounded-lg shadow-2xl overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex flex-col h-full">

                    {/* Header */}
                    <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-5">
                        <div>
                            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                                {editingApp ? "Edit App Configuration" : "New App Configuration"}
                            </h1>

                            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                                Define app tracking rules and manage exclusion permissions
                            </p>
                        </div>

                        <button
                            type="button"
                            aria-label="Close modal"
                            disabled={saving}
                            onClick={onClose}
                            className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        >
                            <X className="h-5 w-5" />
                        </button>
                    </div>

                    {/* Body */}
                    <div className="flex flex-1 overflow-hidden">

                        {/* Left Sidebar */}
                        <div className="w-64 border-r border-gray-300 dark:border-gray-800 bg-gray-50 dark:bg-[#1E293B] p-4">

                            <button
                                onClick={() => setActiveTab("details")}
                                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition ${activeTab === "details"
                                    ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800"
                                    : "text-gray-700 dark:text-gray-300 hover:bg-white dark:hover:bg-[#0F172A]"
                                    }`}
                            >

                                <AppWindow className="w-5 h-5" />

                                <div className="text-left">
                                    <p className="text-sm font-semibold">
                                        App Details
                                    </p>

                                    <p className="text-xs text-indigo-600 dark:text-indigo-400">
                                        Configure tracking
                                    </p>
                                </div>

                            </button>

                            <button
                                onClick={() => setActiveTab("exclusions")}
                                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg mt-2 transition ${activeTab === "exclusions"
                                    ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800"
                                    : "text-gray-700 dark:text-gray-300 hover:bg-white dark:hover:bg-[#0F172A]"
                                    }`}
                            >

                                <Users className="w-5 h-5" />

                                <div className="text-left">
                                    <p className="text-sm font-semibold">
                                        Exclusions
                                    </p>

                                    <p className="text-xs text-gray-500 dark:text-slate-400">
                                        Teams & Users
                                    </p>
                                </div>

                            </button>

                        </div>

                        {/* Main Content */}
                        <div className="flex-1 overflow-y-auto px-6 sm:px-8 py-2">

                            <div className="w-full max-w-3xl">

                                {activeTab === "details" && (
                                    <>
                                        {/* Application Name */}

                                        <div>
                                            <label className="block text-sm font-medium text-gray-900 dark:text-white mb-2">
                                                Application or Website Name{" "}
                                                <span className="text-red-700">*</span>
                                            </label>

                                            <input
                                                type="text"
                                                value={appName}
                                                onChange={(e) => setAppName(e.target.value)}
                                                placeholder="Enter app or website name (e.g., Chrome, firefox.com, Slack)"
                                                className="w-full h-9 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-white px-4 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:[color-scheme:dark]"
                                            />

                                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                                Provide the exact name of the application or website domain to track
                                            </p>
                                        </div>

                                        {/* Classification */}

                                        <div className="mt-4">
                                            <label className="block text-sm font-medium text-gray-900 dark:text-white mb-2">
                                                Classification
                                            </label>

                                            <select
                                                value={classification}
                                                onChange={(e) => setClassification(e.target.value)}
                                                className="w-full h-9 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-white px-4 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:[color-scheme:dark]"
                                            >
                                                <option value="productive">
                                                    Productive
                                                </option>

                                                <option value="neutral">
                                                    Neutral
                                                </option>

                                                <option value="unproductive">
                                                    Unproductive
                                                </option>

                                                <option value="blacklisted">
                                                    Blacklisted
                                                </option>
                                            </select>

                                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                                Choose how this application should be classified in productivity reports
                                            </p>
                                        </div>

                                        {classification === "productive" && (
                                            <>
                                                <div className="mt-6 rounded-md bg-gray-100 dark:bg-slate-800 px-4 py-2.5">
                                                    <div className="inline-flex justify-center items-center">
                                                        <LuCircleCheck className="w-3.5 h-3.5 mr-2 text-green-700 dark:text-green-400" />
                                                        <p className="text-sm text-gray-700 dark:text-gray-200">
                                                            Keep tracking work time even with low activity.
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="mt-4 rounded-lg border border-gray-200 dark:border-green-900/40 bg-green-50 dark:bg-green-950/30 px-4 py-2.5">
                                                    <div className="inline-flex">
                                                        <BsInfoCircle className="w-3 h-3 text-green-700 dark:text-green-400 mt-0.5 mr-2" />
                                                        <p className="text-xs text-green-700 dark:text-green-400">
                                                            This app will be categorized as{" "}
                                                            <span className="font-semibold capitalize">
                                                                {classification}
                                                            </span>{" "}
                                                            in reports, even if you don&apos;t enable the options below.
                                                        </p>
                                                    </div>
                                                </div>

                                                <div
                                                    onClick={() => setPreventBreakMode(!preventBreakMode)}
                                                    className={`mt-6 cursor-pointer rounded-xl border p-3 transition-all ${preventBreakMode
                                                        ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40"
                                                        : "border-gray-200 dark:border-gray-700 hover:border-indigo-300 dark:hover:border-indigo-500"
                                                        }`}
                                                >
                                                    <div className="flex items-start gap-4">
                                                        <div className="mt-1">
                                                            {preventBreakMode ? (
                                                                <CheckCircle2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                                                            ) : (
                                                                <div className="w-3 h-3 rounded border border-gray-300 dark:border-gray-600" />
                                                            )}
                                                        </div>

                                                        <div>
                                                            <h3 className="font-semibold text-gray-900 dark:text-white">
                                                                Prevent break mode
                                                            </h3>

                                                            <p className="text-xs text-gray-500 dark:text-gray-400">
                                                                Keep tracking when the user is idle with this app in the
                                                                foreground (e.g. video conferencing, training videos,
                                                                webinars).
                                                            </p>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div
                                                    onClick={() => setDisableIdleCalculation(!disableIdleCalculation)}
                                                    className={`mt-4 cursor-pointer rounded-xl border p-3 transition-all ${disableIdleCalculation
                                                        ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40"
                                                        : "border-gray-200 dark:border-gray-700 hover:border-indigo-300 dark:hover:border-indigo-500"
                                                        }`}
                                                >
                                                    <div className="flex items-start gap-4">
                                                        <div className="mt-1">
                                                            {disableIdleCalculation ? (
                                                                <CheckCircle2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                                                            ) : (
                                                                <div className="w-3 h-3 rounded border border-gray-300 dark:border-gray-600" />
                                                            )}
                                                        </div>

                                                        <div>
                                                            <h3 className="font-semibold text-gray-900 dark:text-white">
                                                                Disable idle time calculation
                                                            </h3>

                                                            <p className="text-xs text-gray-500 dark:text-gray-400">
                                                                Show higher activity percentage even during idle periods
                                                                (e.g. reading documents, reviewing reports).
                                                            </p>
                                                        </div>
                                                    </div>
                                                </div>

                                            </>
                                        )}

                                        {classification === "neutral" && (
                                            <div className="mt-6 rounded-md bg-gray-100 dark:bg-slate-800 px-4 py-3">
                                                <div className="inline-flex items-start">
                                                    <BsInfoCircle className="w-3.5 h-3.5 mt-0.5 mr-2 text-gray-500 dark:text-gray-400" />

                                                    <p className="text-sm text-gray-700 dark:text-gray-200">
                                                        Tracked but excluded from productivity score — neither productive nor unproductive.
                                                    </p>
                                                </div>
                                            </div>
                                        )}

                                        {classification === "unproductive" && (
                                            <div className="mt-6 rounded-md bg-gray-100 dark:bg-slate-800 px-4 py-2.5">
                                                <div className="inline-flex items-center">
                                                    <TiWarningOutline className="w-3.5 h-3.5 mr-2 text-orange-800 dark:text-orange-400" />

                                                    <p className="text-sm text-gray-700 dark:text-gray-200">
                                                        Log under unproductive time in the Productivity report
                                                    </p>
                                                </div>
                                            </div>
                                        )}

                                        {classification === "blacklisted" && (
                                            <div className="mt-6 rounded-md bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 px-4 py-3">
                                                <div className="inline-flex items-center">
                                                    <PiUmbrellaDuotone className="w-4 h-4 mr-2 text-red-800 dark:text-red-400" />

                                                    <p className="text-sm text-gray-700 dark:text-gray-200">
                                                        Stop tracking when using this application
                                                    </p>
                                                </div>
                                            </div>
                                        )}
                                    </>
                                )}

                                {activeTab === "exclusions" && (
                                    <div className="w-full">

                                        <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
                                            Exclusions <span className="font-semibold text-gray-900 dark:text-gray-300">(Optional)</span>
                                        </h2>

                                        <div className="mt-6 border-b border-gray-200 dark:border-gray-800 flex">

                                            <button
                                                onClick={() => setExclusionTab("teams")}
                                                className={`flex items-center text-sm gap-2 px-2 pb-3 mr-8 border-b-2 transition ${exclusionTab === "teams"
                                                    ? "border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-400"
                                                    : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                                                    }`}
                                            >
                                                <Users className="w-5 h-5" />

                                                <span className="font-medium">
                                                    Team-Based Exclusions
                                                </span>
                                            </button>

                                            <button
                                                onClick={() => setExclusionTab("users")}
                                                className={`flex items-center text-sm gap-2 px-2 pb-3 border-b-2 transition ${exclusionTab === "users"
                                                    ? "border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-400"
                                                    : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                                                    }`}
                                            >
                                                <User className="w-5 h-5" />

                                                <span className="font-medium">
                                                    Individual User Exclusions
                                                </span>
                                            </button>

                                        </div>

                                        {exclusionTab === "teams" && (
                                            <>
                                                <div className="mt-3">

                                                    <div className="flex items-start gap-3">
                                                        <BsInfoCircle className="w-4 h-4 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" />

                                                        <p className="text-xs text-gray-600 dark:text-slate-400">
                                                            Exclude entire teams from this tracking rule. Members of
                                                            selected teams will not be affected by this configuration.
                                                        </p>
                                                    </div>

                                                </div>

                                                <div className="mt-6">

                                                    <label className="block text-sm font-semibold text-gray-600 dark:text-gray-300 mb-1">
                                                        Search Teams
                                                    </label>

                                                    <div className="relative">

                                                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-gray-600 dark:text-gray-400" />

                                                        <input
                                                            type="text"
                                                            value={teamSearch}
                                                            onChange={(e) => setTeamSearch(e.target.value)}
                                                            placeholder="Search teams..."
                                                            className="w-full h-10 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-white pl-12 pr-2 text-base focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                        />

                                                    </div>

                                                </div>

                                                <div className="mt-5 mb-3 flex items-center justify-between text-sm text-gray-500 dark:text-gray-400">
                                                    <span>
                                                        {selectedTeams.length} selected
                                                    </span>

                                                    <span>
                                                        {teamSearch.trim()
                                                            ? `Showing ${filteredTeams.length} of ${teams.length} teams`
                                                            : `Total: ${teams.length} teams`}
                                                    </span>
                                                </div>

                                                <div className="max-h-80 overflow-y-auto rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#0F172A]">

                                                    {/* Header */}
                                                    <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-[#1E293B] px-5 py-3">

                                                        <input
                                                            type="checkbox"
                                                            aria-label="Select all filtered teams"
                                                            ref={(el) => {
                                                                if (el) el.indeterminate = someTeamsSelected;
                                                            }}
                                                            checked={allTeamsSelected}
                                                            onChange={(e) => toggleSelectAllTeams(e.target.checked)}
                                                            className="h-4 w-4 shrink-0 rounded border-gray-300 dark:border-gray-600 dark:bg-slate-800 accent-indigo-600 cursor-pointer"
                                                        />

                                                        <span className="text-sm font-medium text-gray-800 dark:text-gray-200">
                                                            Select all {filteredTeams.length} {filteredTeams.length === 1 ? "team" : "teams"}
                                                        </span>

                                                    </div>

                                                    {/* Team rows */}
                                                    {loadingTeams ? (
                                                        <SkeletonTableRows rows={4} columns={2} />
                                                    ) : filteredTeams.length === 0 ? (
                                                        <div className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
                                                            No teams found.
                                                        </div>
                                                    ) : (
                                                        filteredTeams.map((team: any) => {
                                                            const teamId = getEntityId(team);
                                                            const isSelected = selectedTeams.includes(teamId);
                                                            return (
                                                                <div
                                                                    key={teamId}
                                                                    onClick={() => {
                                                                        setSelectedTeams((prev) =>
                                                                            prev.includes(teamId)
                                                                                ? prev.filter((id) => id !== teamId)
                                                                                : [...prev, teamId]
                                                                        );
                                                                    }}
                                                                    className="flex cursor-pointer items-center gap-3 border-b border-gray-100 dark:border-gray-800 px-5 py-3.5 last:border-b-0 hover:bg-gray-50 dark:hover:bg-slate-800/50 transition-colors"
                                                                >
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={isSelected}
                                                                        onClick={(e) => e.stopPropagation()}
                                                                        onChange={(e) => {
                                                                            if (e.target.checked) {
                                                                                setSelectedTeams((prev) =>
                                                                                    prev.includes(teamId)
                                                                                        ? prev
                                                                                        : [...prev, teamId]
                                                                                );
                                                                            } else {
                                                                                setSelectedTeams((prev) =>
                                                                                    prev.filter((id) => id !== teamId)
                                                                                );
                                                                            }
                                                                        }}
                                                                        className="h-4 w-4 shrink-0 rounded border-gray-300 dark:border-gray-600 dark:bg-slate-800 accent-indigo-600 cursor-pointer"
                                                                    />

                                                                    <div className="min-w-0 flex-1">
                                                                        <span className="block truncate text-sm font-medium text-gray-900 dark:text-white">
                                                                            {team.name}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            );
                                                        })
                                                    )}

                                                </div>
                                            </>
                                        )}

                                        {exclusionTab === "users" && (
                                            <>
                                                <div className="mt-3 flex items-start gap-3">
                                                    <BsInfoCircle className="mt-1 h-3.5 w-3.5 flex-shrink-0 text-blue-600 dark:text-blue-400" />

                                                    <p className="text-xs text-gray-600 dark:text-slate-400">
                                                        Exclude individual users from this tracking rule. These users will
                                                        not be affected even if they belong to included teams.
                                                    </p>
                                                </div>

                                                <div className="mt-5 grid grid-cols-2 gap-4">

                                                    <div>
                                                        <label className="mb-1 block text-sm font-semibold text-gray-600 dark:text-gray-300">
                                                            Search Users
                                                        </label>

                                                        <div className="relative">

                                                            <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />

                                                            <input
                                                                value={userSearch}
                                                                onChange={(e) => setUserSearch(e.target.value)}
                                                                placeholder="Search by name or email..."
                                                                className="h-10 w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-white pl-12 pr-2 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                                            />

                                                        </div>
                                                    </div>

                                                    <div>

                                                        <label className="mb-1 block text-sm font-semibold text-gray-600 dark:text-gray-300">
                                                            Filter by Team
                                                        </label>

                                                        <select
                                                            value={selectedTeamFilter}
                                                            onChange={(e) => setSelectedTeamFilter(e.target.value)}
                                                            className="h-10 w-full rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-slate-800 text-gray-900 dark:text-white px-4 focus:ring-2 focus:ring-blue-500 focus:outline-none dark:[color-scheme:dark]"
                                                        >
                                                            <option value="all">All Teams</option>

                                                            {teams.map((team: any) => {
                                                                const teamId = getEntityId(team);
                                                                return (
                                                                    <option key={teamId} value={teamId}>
                                                                        {team.name}
                                                                    </option>
                                                                );
                                                            })}
                                                        </select>



                                                    </div>

                                                </div>

                                                <div className="mt-6 mb-3 flex items-center justify-between text-sm text-gray-500 dark:text-gray-400">
                                                    <span>
                                                        {selectedUsers.length} selected
                                                    </span>

                                                    <span>
                                                        {filteredUsers.length !== users.length
                                                            ? `Showing ${filteredUsers.length} of ${users.length} users`
                                                            : `Total: ${users.length} users`}
                                                    </span>
                                                </div>
                                                <div className="max-h-80 overflow-y-auto rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#0F172A]">


                                                    {/* Header */}
                                                    <div className="sticky top-0 z-10 grid grid-cols-[44px_minmax(0,1fr)_180px] items-center gap-4 border-b border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-[#1E293B] px-5 py-3">

                                                        <div className="flex items-center justify-center shrink-0">
                                                            <input
                                                                type="checkbox"
                                                                aria-label="Select all filtered users"
                                                                ref={(el) => {
                                                                    if (el) el.indeterminate = someUsersSelected;
                                                                }}
                                                                checked={allUsersSelected}
                                                                onChange={(e) => toggleSelectAllUsers(e.target.checked)}
                                                                className="h-4 w-4 shrink-0 rounded border-gray-300 dark:border-gray-600 dark:bg-slate-800 accent-indigo-600 cursor-pointer"
                                                            />
                                                        </div>

                                                        <div className="min-w-0 text-sm font-semibold text-gray-700 dark:text-gray-200">
                                                            User
                                                        </div>

                                                        <div className="min-w-0 text-sm font-semibold text-gray-700 dark:text-gray-200">
                                                            Team
                                                        </div>

                                                    </div>

                                                    {/* Rows */}
                                                    {loadingUsers ? (
                                                        <SkeletonTableRows rows={4} columns={3} />
                                                    ) : filteredUsers.length === 0 ? (
                                                        <div className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
                                                            No users found.
                                                        </div>
                                                    ) : (
                                                        filteredUsers.map((user: any) => {
                                                            const userId = getEntityId(user);
                                                            const isSelected = selectedUsers.includes(userId);
                                                            const showAvatar = Boolean(user.avatar) && !failedAvatars[userId];
                                                            return (
                                                                <div
                                                                    key={userId}
                                                                    onClick={() => {
                                                                        setSelectedUsers((prev) =>
                                                                            prev.includes(userId)
                                                                                ? prev.filter((id) => id !== userId)
                                                                                : [...prev, userId]
                                                                        );
                                                                    }}
                                                                    className="grid cursor-pointer grid-cols-[44px_minmax(0,1fr)_180px] items-center gap-4 border-b border-gray-100 dark:border-gray-800 px-5 py-3.5 transition hover:bg-gray-50 dark:hover:bg-slate-800/50 last:border-b-0"
                                                                >
                                                                    <div className="flex items-center justify-center shrink-0">
                                                                        <input
                                                                            type="checkbox"
                                                                            checked={isSelected}
                                                                            onClick={(e) => e.stopPropagation()}
                                                                            onChange={(e) => {
                                                                                if (e.target.checked) {
                                                                                    setSelectedUsers((prev) =>
                                                                                        prev.includes(userId)
                                                                                            ? prev
                                                                                            : [...prev, userId]
                                                                                    );
                                                                                } else {
                                                                                    setSelectedUsers((prev) =>
                                                                                        prev.filter((id) => id !== userId)
                                                                                    );
                                                                                }
                                                                            }}
                                                                            className="h-4 w-4 shrink-0 rounded border-gray-300 dark:border-gray-600 dark:bg-slate-800 accent-indigo-600 cursor-pointer"
                                                                        />
                                                                    </div>

                                                                    <div className="flex min-w-0 items-center gap-3">
                                                                        {showAvatar ? (
                                                                            <img
                                                                                src={user.avatar}
                                                                                alt={`${user.firstName || ""} ${user.lastName || ""}`.trim() || "User avatar"}
                                                                                onError={() =>
                                                                                    setFailedAvatars((prev) => ({
                                                                                        ...prev,
                                                                                        [userId]: true,
                                                                                    }))
                                                                                }
                                                                                className="h-10 w-10 shrink-0 rounded-full object-cover"
                                                                            />
                                                                        ) : (
                                                                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-950/60 text-sm font-semibold text-blue-700 dark:text-blue-300">
                                                                                {`${user.firstName?.[0] || ""}${user.lastName?.[0] || ""}` || "?"}
                                                                            </div>
                                                                        )}
                                                                        <div className="min-w-0 flex-1">
                                                                            <p className="truncate font-medium text-gray-900 dark:text-white">
                                                                                {user.firstName} {user.lastName}
                                                                            </p>

                                                                            <p className="truncate text-sm text-gray-500 dark:text-gray-400">
                                                                                {user.email}
                                                                            </p>
                                                                        </div>

                                                                    </div>

                                                                    <div className="min-w-0 truncate text-sm text-gray-600 dark:text-gray-400">
                                                                        {user.team?.name || "-"}
                                                                    </div>
                                                                </div>
                                                            );
                                                        })
                                                    )}
                                                </div>
                                            </>
                                        )}

                                    </div>
                                )}
                            </div>

                        </div>

                    </div>

                    {/* Footer */}
                    <div className="border-t border-gray-200 dark:border-gray-800 px-8 py-5 flex items-center justify-end gap-3 bg-white dark:bg-[#0F172A]">
                        <button
                            type="button"
                            disabled={saving}
                            onClick={onClose}
                            className="rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-5 py-2.5 text-sm font-medium text-gray-700 dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={handleCreate}
                            disabled={!appName.trim() || saving}
                            className="flex items-center gap-2 rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:bg-indigo-400/60 dark:disabled:bg-indigo-500/30 disabled:text-white/75 disabled:cursor-not-allowed transition-all cursor-pointer"
                        >
                            <Check className="w-4 h-4" />
                            {saving
                                ? "Saving..."
                                : editingApp
                                ? "Update App Configuration"
                                : "Create App Configuration"}
                        </button>
                    </div>

                </div>
            </div>
        </div>

    );
}