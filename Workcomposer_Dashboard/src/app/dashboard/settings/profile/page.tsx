"use client"

import {
    ChevronsUpDown,
    Check,
    Sparkles,
    Flame,
    Wind,
    Droplets,
    Play,
    Square,
    ChevronRight,
    Pencil,
    Upload,
    Trash2,
} from 'lucide-react';
import { MdRemoveRedEye } from "react-icons/md";
import { MdCheckBoxOutlineBlank } from "react-icons/md";
import { useEffect, useMemo, useRef, useState } from "react";
import API from "@/api";
import toast from "react-hot-toast";
import { useDashboard } from "@/context/DashboardContext";
import {
    useTheme,
    TIMER_BAR_THEME_OPTIONS,
    getTimerBarThemeVisuals,
    TimerBarLiveEffects,
    type TimerBarTheme,
} from "@/context/ThemeContext";
import SettingsLoading from '@/components/settings/SettingsLoading';
import { useUnsavedChangesWarning } from "@/hooks/useUnsavedChangesWarning";

function getAvatarInitials(firstName?: string, lastName?: string, email?: string): string {
    const first = (firstName || "").trim();
    const last = (lastName || "").trim();
    if (first && last) {
        return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
    }
    if (first) return first.charAt(0).toUpperCase();
    if (last) return last.charAt(0).toUpperCase();
    const localPart = (email || "").trim().split("@")[0] || "";
    return localPart ? localPart.charAt(0).toUpperCase() : "U";
}

export default function ProfilePage() {

    const [profile, setProfile] = useState({
        firstName: "",
        lastName: "",
        email: "",
        avatar: "",
    });

    const [initialProfile, setInitialProfile] = useState({
        firstName: "",
        lastName: "",
    });

    const [passwordData, setPasswordData] = useState({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
        signOutAllDevices: false,
    });

    const [showCurrentPassword, setShowCurrentPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    type Team = {
        _id: string;
        name: string;
    };

    const [teams, setTeams] = useState<Team[]>([]);

    const [loading, setLoading] = useState(true);

    const [preferences, setPreferences] = useState({
        weeklyReport: true,
        dailyReport: false,
        reportTeam: null as string | null,
        reportTimezone: "Browser timezone",
    });

    const [teamDropdownOpen, setTeamDropdownOpen] = useState(false);
    const teamDropdownRef = useRef<HTMLDivElement>(null);

    const [timezoneDropdownOpen, setTimezoneDropdownOpen] = useState(false);
    const timezoneDropdownRef = useRef<HTMLDivElement>(null);
    const [timezoneSearch, setTimezoneSearch] = useState("");

    const fileInputRef = useRef<HTMLInputElement>(null);
    const avatarMenuRef = useRef<HTMLDivElement>(null);
    const [avatarMenuOpen, setAvatarMenuOpen] = useState(false);
    const [avatarBusy, setAvatarBusy] = useState<"uploading" | "deleting" | null>(null);
    const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);

    const { user, refreshUser } = useDashboard();
    const { effectiveTheme, timerBarTheme, setTimerBarTheme } = useTheme();
    const previewVisuals = useMemo(
        () => getTimerBarThemeVisuals(timerBarTheme, effectiveTheme),
        [timerBarTheme, effectiveTheme]
    );

    const handleSelectTimerBarTheme = (nextTheme: TimerBarTheme) => {
        setTimerBarTheme(nextTheme);
        const label =
            TIMER_BAR_THEME_OPTIONS.find((item) => item.id === nextTheme)?.label || nextTheme;
        toast.success(`Draggable timer theme set to ${label}`);
    };

    const isProfileDirty =
        profile.firstName !== initialProfile.firstName ||
        profile.lastName !== initialProfile.lastName;

    const isPasswordDirty = Boolean(
        passwordData.currentPassword ||
        passwordData.newPassword ||
        passwordData.confirmPassword
    );

    const isFormDirty = isProfileDirty || isPasswordDirty;

    useUnsavedChangesWarning(isFormDirty);

    const browserTimezone = useMemo(
        () => Intl.DateTimeFormat().resolvedOptions().timeZone,
        []
    );

    const timezones = useMemo(
        () =>
            Intl.supportedValuesOf("timeZone").filter(
                (tz) => tz !== "Asia/Calcutta"
            ),
        []
    );

    const filteredTimezones = useMemo(() => {
        return timezones.filter((timezone) =>
            timezone
                .toLowerCase()
                .replaceAll("_", " ")
                .includes(
                    timezoneSearch
                        .toLowerCase()
                        .replaceAll("_", " ")
                )
        );
    }, [timezoneSearch, timezones]);

    const effectiveWorkingTimezone =
        preferences.reportTimezone === "Browser timezone"
            ? browserTimezone
            : preferences.reportTimezone;

    const timezoneDisplay =
        preferences.reportTimezone === "Browser timezone"
            ? `Browser timezone (${browserTimezone})`
            : preferences.reportTimezone;

    const fetchProfile = async () => {
        try {
            const { data } = await API.get("/auth/me");

            setProfile({
                firstName: data.firstName || "",
                lastName: data.lastName || "",
                email: data.email || "",
                avatar: data.avatar || "",
            });

            setInitialProfile({
                firstName: data.firstName || "",
                lastName: data.lastName || "",
            });

            setPreferences({
                weeklyReport: data.weeklyReport ?? true,
                dailyReport: data.dailyReport ?? false,
                reportTeam: data.reportTeam?._id || null,
                reportTimezone: data.reportTimezone || "Browser timezone",
            });

        } catch (err: any) {
            console.error("PROFILE FETCH ERROR:", err);

            toast.error(
                err.response?.data?.message ||
                "Failed to load your profile."
            );
        }
    };

    const fetchTeams = async () => {
        try {
            const { data } = await API.get("/teams");

            setTeams(data);

        } catch (err: any) {
            console.error("TEAMS FETCH ERROR:", err);

            toast.error(
                err.response?.data?.message ||
                "Failed to load teams."
            );
        }
    };

    useEffect(() => {
        (async () => {
            setLoading(true);

            await Promise.all([fetchProfile(), fetchTeams()]);

            setLoading(false);
        })();
    }, []);

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();

        try {
            await API.put("/settings/profile", {
                firstName: profile.firstName,
                lastName: profile.lastName,
            });

            setInitialProfile({
                firstName: profile.firstName,
                lastName: profile.lastName,
            });

            await Promise.all([
                fetchProfile(),
                refreshUser(),
            ]);

            toast.success("Profile updated successfully");
        } catch (err: any) {
            console.error("PROFILE UPDATE ERROR:", err);

            toast.error(
                err.response?.data?.message ||
                "Failed to update profile."
            );
        }
    };

    const handlePasswordChange = async (
        e: React.FormEvent
    ) => {
        e.preventDefault();

        try {
            await API.put("/settings/change-password", passwordData);

            toast.success("Password changed successfully");

            setPasswordData({
                currentPassword: "",
                newPassword: "",
                confirmPassword: "",
                signOutAllDevices: false,
            });

        } catch (err: any) {
            toast.error(
                err.response?.data?.message ||
                "Failed to change password"
            );
        }
    };

    const handleSavePreferences = async () => {
        try {
            const { data } = await API.put("/settings/preferences", {
                weeklyReport: preferences.weeklyReport,
                dailyReport: preferences.dailyReport,
                reportTeam: preferences.reportTeam,
                reportTimezone: preferences.reportTimezone,
            });

            setPreferences({
                weeklyReport: data.weeklyReport,
                dailyReport: data.dailyReport,
                reportTeam: data.reportTeam?._id || null,
                reportTimezone: data.reportTimezone,
            });

            await refreshUser();

            toast.success("Preferences updated successfully");
        } catch (err: any) {
            toast.error(
                err.response?.data?.message ||
                "Failed to update preferences"
            );
        }
    };

    const handleAvatarChange = async (
        e: React.ChangeEvent<HTMLInputElement>
    ) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            toast.error("Please select an image file.");
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            toast.error("Profile picture must be 5 MB or smaller.");
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
            return;
        }

        setAvatarMenuOpen(false);
        setAvatarBusy("uploading");

        try {
            const formData = new FormData();
            formData.append("avatar", file);

            const { data: avatarData } = await API.post(
                "/settings/avatar",
                formData,
                {
                    headers: {
                        "Content-Type": "multipart/form-data",
                    },
                }
            );

            const nextAvatarUrl = typeof avatarData?.avatar === "string" ? avatarData.avatar : "";
            setFailedAvatarUrl(null);
            setProfile((prev) => ({
                ...prev,
                avatar: nextAvatarUrl,
            }));

            await refreshUser();
            toast.success("Profile picture updated");
        } catch (err: any) {
            console.error("AVATAR UPLOAD ERROR:", err);
            toast.error(
                err.response?.data?.message ||
                "Failed to update profile picture."
            );
        } finally {
            setAvatarBusy(null);
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
        }
    };

    const handleDeleteAvatar = async () => {
        if (avatarBusy || !profile.avatar) return;

        setAvatarMenuOpen(false);
        setAvatarBusy("deleting");

        try {
            await API.delete("/settings/avatar");
            setFailedAvatarUrl(null);
            setProfile((prev) => ({
                ...prev,
                avatar: "",
            }));

            await refreshUser();
            toast.success("Profile picture removed");
        } catch (err: any) {
            console.error("AVATAR DELETE ERROR:", err);
            toast.error(
                err.response?.data?.message ||
                "Failed to remove profile picture."
            );
        } finally {
            setAvatarBusy(null);
        }
    };

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (
                teamDropdownRef.current &&
                !teamDropdownRef.current.contains(e.target as Node)
            ) {
                setTeamDropdownOpen(false);
            }

            if (
                timezoneDropdownRef.current &&
                !timezoneDropdownRef.current.contains(e.target as Node)
            ) {
                setTimezoneDropdownOpen(false);
            }

            if (
                avatarMenuRef.current &&
                !avatarMenuRef.current.contains(e.target as Node)
            ) {
                setAvatarMenuOpen(false);
            }
        };

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setAvatarMenuOpen(false);
            }
        };

        document.addEventListener("mousedown", handleClickOutside);
        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, []);

    const selectedTeam = teams.find(
        (team) => team._id === preferences.reportTeam
    );

    if (loading) {
        return (
            <div className="py-10 flex-1">
                <div className="mx-auto w-full max-w-[1700px] px-4 sm:px-6 lg:px-8">
                    <SettingsLoading />
                </div>
            </div>
        );
    }

    return (
        <>
            <div className="py-10 flex-1">
                <div className="mx-auto w-full max-w-[1700px] px-4 sm:px-6 lg:px-8">
                    <div className="my-2 min-h-[calc(100vh-250px)] rounded-lg bg-white dark:bg-[#0F172A] shadow-sm px-2 py-4 sm:px-4 border border-gray-200 dark:border-[#22324D] text-gray-900 dark:text-white transition-colors duration-200">
                        <div>
                            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">User Profile</h3>
                            <div className="mb-6 flex flex-col items-center justify-center">
                                <div className="relative inline-block" ref={avatarMenuRef}>
                                    {profile.avatar && failedAvatarUrl !== profile.avatar ? (
                                        <img
                                            src={profile.avatar}
                                            alt={`${profile.firstName} ${profile.lastName}`.trim() || "Profile Picture"}
                                            onError={() => setFailedAvatarUrl(profile.avatar)}
                                            className="h-20 w-20 rounded-full object-cover border-2 border-indigo-200 dark:border-indigo-500/40 shadow-sm"
                                        />
                                    ) : (
                                        <div
                                            aria-label="Profile initials"
                                            className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-blue-600 text-2xl font-bold text-white border-2 border-indigo-300/60 dark:border-indigo-500/40 shadow-sm select-none"
                                        >
                                            {getAvatarInitials(
                                                profile.firstName || user?.firstName,
                                                profile.lastName || user?.lastName,
                                                profile.email || user?.email
                                            )}
                                        </div>
                                    )}

                                    {avatarBusy && (
                                        <div
                                            aria-hidden="true"
                                            className="absolute inset-0 flex items-center justify-center rounded-full bg-black/45 backdrop-blur-[1px]"
                                        >
                                            <span className="h-5 w-5 animate-spin motion-reduce:animate-none rounded-full border-2 border-white border-t-transparent" />
                                        </div>
                                    )}

                                    <button
                                        type="button"
                                        disabled={Boolean(avatarBusy)}
                                        onClick={() => setAvatarMenuOpen((prev) => !prev)}
                                        aria-label="Edit profile picture"
                                        aria-expanded={avatarMenuOpen}
                                        aria-haspopup="menu"
                                        title="Edit profile picture"
                                        className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border border-gray-200 dark:border-[#22324D] bg-white dark:bg-[#1E293B] text-gray-700 dark:text-slate-200 shadow-md transition-colors hover:bg-gray-50 dark:hover:bg-[#273549] hover:text-indigo-600 dark:hover:text-indigo-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-60 cursor-pointer"
                                    >
                                        <Pencil className="h-3.5 w-3.5" />
                                    </button>

                                    {avatarMenuOpen && (
                                        <div
                                            role="menu"
                                            aria-label="Profile picture options"
                                            className="absolute left-1/2 top-full z-30 mt-2.5 w-44 -translate-x-1/2 rounded-xl border border-gray-200 dark:border-[#22324D] bg-white dark:bg-[#1E293B] p-1.5 shadow-xl"
                                        >
                                            <button
                                                type="button"
                                                role="menuitem"
                                                disabled={Boolean(avatarBusy)}
                                                onClick={() => {
                                                    setAvatarMenuOpen(false);
                                                    fileInputRef.current?.click();
                                                }}
                                                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-gray-700 dark:text-slate-200 transition-colors hover:bg-gray-100 dark:hover:bg-[#273549] hover:text-indigo-600 dark:hover:text-indigo-300 cursor-pointer"
                                            >
                                                <Upload className="h-3.5 w-3.5 shrink-0" />
                                                <span>Change picture</span>
                                            </button>

                                            {Boolean(profile.avatar) && (
                                                <button
                                                    type="button"
                                                    role="menuitem"
                                                    disabled={Boolean(avatarBusy)}
                                                    onClick={handleDeleteAvatar}
                                                    className="mt-0.5 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-600 dark:text-rose-400 transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5 shrink-0" />
                                                    <span>Delete picture</span>
                                                </button>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {avatarBusy && (
                                    <p className="mt-2 text-xs font-medium text-indigo-600 dark:text-indigo-400">
                                        {avatarBusy === "uploading" ? "Uploading..." : "Removing..."}
                                    </p>
                                )}

                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={handleAvatarChange}
                                />
                            </div>

                            <form
                                onSubmit={handleSave}
                                className="space-y-4 max-w-xl mx-auto"
                            >
                                <div>
                                    <label className="block text-sm font-medium text-gray-900 dark:text-gray-200">First name</label>
                                    <input
                                        type="text"
                                        required
                                        value={profile.firstName}
                                        onChange={(e) =>
                                            setProfile({
                                                ...profile,
                                                firstName: e.target.value,
                                            })
                                        }
                                        className="block w-full rounded-md bg-white dark:bg-[#1E293B] px-3 py-1.5 text-base text-gray-900 dark:text-white outline outline-1 outline-gray-300 dark:outline-gray-700 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-indigo-600"></input>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-900 dark:text-gray-200">Last name</label>
                                    <input
                                        type="text"
                                        required
                                        value={profile.lastName}
                                        onChange={(e) =>
                                            setProfile({
                                                ...profile,
                                                lastName: e.target.value,
                                            })
                                        }
                                        className="block w-full rounded-md bg-white dark:bg-[#1E293B] px-3 py-1.5 text-base text-gray-900 dark:text-white outline outline-1 outline-gray-300 dark:outline-gray-700 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-indigo-600"></input>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-900 dark:text-gray-200">Email</label>
                                    <input
                                        type="email"
                                        readOnly
                                        required
                                        value={profile.email}
                                        className="block w-full rounded-md bg-gray-100 dark:bg-gray-800 px-3 py-1.5 text-base text-gray-500 dark:text-gray-400 outline outline-1 outline-gray-300 dark:outline-gray-700 sm:text-sm"></input>
                                </div>

                                <div className="text-center pt-4">
                                    <button type="submit" className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white text-sm cursor-pointer font-semibold rounded hover:bg-indigo-500">Save</button>
                                </div>
                            </form>

                            <div className="my-6 border-t border-gray-200 dark:border-gray-800"></div>
                            <div className="space-y-6 max-w-xl mx-auto">
                                <div className="flex items-center justify-between">
                                    <span className="text-sm font-medium text-gray-900 dark:text-gray-200">Receive Weekly Report</span>
                                    <div className="flex items-center space-x-3">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setPreferences({
                                                    ...preferences,
                                                    weeklyReport: !preferences.weeklyReport,
                                                })
                                            }
                                            className={`relative inline-flex h-6 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${preferences.weeklyReport
                                                ? "bg-indigo-600"
                                                : "bg-gray-200 dark:bg-gray-700"
                                                }`}
                                        >
                                            <span className="sr-only">Toggle setting</span>
                                            <span
                                                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition duration-200 ${preferences.weeklyReport
                                                    ? "translate-x-6"
                                                    : "translate-x-0"
                                                    }`}
                                            />
                                        </button>
                                        <span className={`text-sm font-medium ${preferences.weeklyReport
                                            ? "text-indigo-600 dark:text-indigo-400"
                                            : "text-gray-500 dark:text-gray-400"
                                            }`}>{preferences.weeklyReport ? "On" : "Off"}</span>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between">
                                    <span className="text-sm font-medium text-gray-900 dark:text-gray-200">Receive Daily Report</span>
                                    <div className="flex items-center space-x-3">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setPreferences({
                                                    ...preferences,
                                                    dailyReport: !preferences.dailyReport,
                                                })
                                            }
                                            className={`relative inline-flex h-6 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${preferences.dailyReport
                                                ? "bg-indigo-600"
                                                : "bg-gray-200 dark:bg-gray-700"
                                                }`}
                                        >
                                            <span className="sr-only">Toggle setting</span>

                                            <span
                                                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition duration-200 ${preferences.dailyReport
                                                    ? "translate-x-6"
                                                    : "translate-x-0"
                                                    }`}
                                            />
                                        </button>
                                        <span className={`text-sm font-medium ${preferences.dailyReport
                                            ? "text-indigo-600 dark:text-indigo-400"
                                            : "text-gray-500 dark:text-gray-400"
                                            }`}>{preferences.dailyReport ? "On" : "Off"}</span>
                                    </div>
                                </div>

                                <div>
                                    <div>
                                        <label className="block text-sm/6 font-medium text-gray-900 dark:text-gray-200 mb-1">Email reports for managing teams</label>
                                        <div
                                            ref={teamDropdownRef}
                                            className="relative mt-2"
                                        >
                                            <button
                                                type="button"
                                                onClick={() => setTeamDropdownOpen(!teamDropdownOpen)}
                                                aria-haspopup="listbox"
                                                aria-expanded={teamDropdownOpen}
                                                className="grid w-full cursor-default grid-cols-1 rounded-md bg-white dark:bg-[#1E293B] py-1.5 pr-2 pl-3 text-left text-gray-900 dark:text-white outline-1 -outline-offset-1 outline-gray-300 dark:outline-gray-700 focus:outline-2 focus:-outline-offset-2 focus:outline-indigo-600 sm:text-sm/6"
                                            >
                                                <span className="col-start-1 row-start-1 truncate pr-6">
                                                    {selectedTeam ? selectedTeam.name : "All Teams"}
                                                </span>
                                                <ChevronsUpDown className='col-start-1 row-start-1 size-5 self-center justify-self-end text-gray-500 dark:text-gray-400 sm:size-4' />
                                            </button>

                                            {teamDropdownOpen && (
                                                <ul
                                                    aria-orientation="vertical"
                                                    role="listbox"
                                                    className="absolute z-10 mt-1 max-h-60 w-full overflow-auto rounded-md bg-white dark:bg-[#1E293B] py-1 text-base shadow-lg ring-1 ring-black/5 dark:ring-white/10 border border-transparent dark:border-gray-700 focus:outline-none sm:text-sm"
                                                >
                                                    <li
                                                        role="option"
                                                        aria-selected={preferences.reportTeam === null}
                                                        onClick={() => {
                                                            setPreferences({
                                                                ...preferences,
                                                                reportTeam: null,
                                                            });

                                                            setTeamDropdownOpen(false);
                                                        }}
                                                        className="relative cursor-pointer py-2 pr-9 pl-3 select-none text-gray-900 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700"
                                                    >
                                                        <span className="block truncate">All Teams</span>

                                                        {preferences.reportTeam === null && (
                                                            <span className="absolute inset-y-0 right-0 flex items-center pr-4 text-indigo-600">
                                                                <Check className="h-5 w-5" />
                                                            </span>
                                                        )}
                                                    </li>

                                                    {teams.map((team) => (
                                                        <li
                                                            key={team._id}
                                                            role="option"
                                                            aria-selected={preferences.reportTeam === team._id}
                                                            onClick={() => {
                                                                setPreferences({
                                                                    ...preferences,
                                                                    reportTeam: team._id,
                                                                });

                                                                setTeamDropdownOpen(false);
                                                            }}
                                                            className="relative cursor-pointer py-2 pr-9 pl-3 select-none text-gray-900 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700"
                                                        >
                                                            <span
                                                                className={`block truncate ${preferences.reportTeam === team._id
                                                                    ? "font-semibold"
                                                                    : "font-normal"
                                                                    }`}
                                                            >
                                                                {team.name}
                                                            </span>

                                                            {preferences.reportTeam === team._id && (
                                                                <span className="absolute inset-y-0 right-0 flex items-center pr-4 text-indigo-600">
                                                                    <Check className="h-5 w-5" />
                                                                </span>
                                                            )}
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <div>
                                        <label className='block text-sm/6 font-medium text-gray-900 dark:text-gray-200'>Reports timezone</label>
                                        <div
                                            ref={timezoneDropdownRef}
                                            className="relative mt-2"
                                        >
                                            <input
                                                type="text"
                                                value={
                                                    timezoneDropdownOpen
                                                        ? timezoneSearch
                                                        : timezoneDisplay
                                                }
                                                onFocus={() => {
                                                    setTimezoneDropdownOpen(true);
                                                    setTimezoneSearch("");
                                                }}
                                                onChange={(e) => {
                                                    setTimezoneSearch(e.target.value);
                                                    setTimezoneDropdownOpen(true);
                                                }}
                                                placeholder="Select timezone"
                                                className="block w-full rounded-md bg-white dark:bg-[#1E293B] py-1.5 pr-12 pl-3 text-base text-gray-900 dark:text-white outline-1 -outline-offset-1 outline-gray-300 dark:outline-gray-700 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-2 focus:-outline-offset-2 focus:outline-indigo-600 sm:text-sm"
                                            />

                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setTimezoneDropdownOpen(!timezoneDropdownOpen);

                                                    if (!timezoneDropdownOpen) {
                                                        setTimezoneSearch("");
                                                    }
                                                }}
                                                className="absolute inset-y-0 right-0 flex items-center rounded-r-md px-2"
                                            >
                                                <ChevronsUpDown className="size-5 text-gray-400" />
                                            </button>

                                            {timezoneDropdownOpen && (
                                                <ul
                                                    role="listbox"
                                                    className="absolute z-10 mt-1 max-h-60 w-full overflow-auto rounded-md bg-white dark:bg-[#1E293B] py-1 text-base shadow-lg ring-1 ring-black/5 dark:ring-white/10 border border-transparent dark:border-gray-700 sm:text-sm"
                                                >
                                                    {/* Browser Timezone */}
                                                    <li
                                                        role="option"
                                                        aria-selected={preferences.reportTimezone === "Browser timezone" ? "true" : "false"}
                                                        onClick={() => {
                                                            setPreferences({
                                                                ...preferences,
                                                                reportTimezone: "Browser timezone",
                                                            });

                                                            setTimezoneSearch("");
                                                            setTimezoneDropdownOpen(false);
                                                        }}
                                                        className="relative cursor-pointer py-2 pr-9 pl-3 select-none text-gray-900 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700"
                                                    >
                                                        <span
                                                            className={`block truncate ${preferences.reportTimezone === "Browser timezone"
                                                                ? "font-semibold"
                                                                : "font-normal"
                                                                }`}
                                                        >
                                                            Browser timezone ({browserTimezone})
                                                        </span>

                                                        {preferences.reportTimezone === "Browser timezone" && (
                                                            <span className="absolute inset-y-0 right-0 flex items-center pr-4 text-indigo-600">
                                                                <Check className="size-5" />
                                                            </span>
                                                        )}
                                                    </li>

                                                    <div className="my-1 border-t border-gray-200 dark:border-gray-700" />

                                                    {filteredTimezones.map((timezone) => (
                                                        <li
                                                            key={timezone}
                                                            role="option"
                                                            aria-selected={preferences.reportTimezone === timezone ? "true" : "false"}
                                                            onClick={() => {
                                                                setPreferences({
                                                                    ...preferences,
                                                                    reportTimezone: timezone,
                                                                });

                                                                setTimezoneSearch("");
                                                                setTimezoneDropdownOpen(false);
                                                            }}
                                                            className="relative cursor-pointer py-2 pr-9 pl-3 select-none text-gray-900 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700"
                                                        >
                                                            <span
                                                                className={`block truncate ${preferences.reportTimezone === timezone
                                                                    ? "font-semibold"
                                                                    : "font-normal"
                                                                    }`}
                                                            >
                                                                {timezone}
                                                            </span>

                                                            {preferences.reportTimezone === timezone && (
                                                                <span className="absolute inset-y-0 right-0 flex items-center pr-4 text-indigo-600">
                                                                    <Check className="size-5" />
                                                                </span>
                                                            )}
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                        </div>
                                        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                                            <span className="inline-flex items-center rounded-md border border-indigo-200 dark:border-indigo-800/60 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 font-medium text-indigo-800 dark:text-indigo-200">
                                                Your working timezone: {effectiveWorkingTimezone}
                                            </span>
                                            {user?.organization?.timezone && (
                                                <span className="inline-flex items-center rounded-md border border-gray-200 dark:border-[#22324D] bg-gray-50 dark:bg-[#1E293B] px-2 py-0.5 font-medium text-gray-700 dark:text-slate-200">
                                                    Organization timezone ({user.organization.name || "Org"}): {user.organization.timezone}
                                                </span>
                                            )}
                                        </div>
                                        <p className="mt-1.5 text-xs text-gray-500 dark:text-slate-400">
                                            Controls your personal Work Time, Hourly Breakdown charts, and reports independently of your organization&apos;s timezone.
                                        </p>
                                    </div>

                                    {/* Draggable Timer Card Theme Selector + Live Preview */}
                                    <div className="pt-2 border-t border-gray-200 dark:border-gray-800 space-y-3">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div>
                                                <label className="block text-sm/6 font-medium text-gray-900 dark:text-gray-200">
                                                    Draggable Timer Theme
                                                </label>
                                                <p className="text-xs text-gray-500 dark:text-slate-400">
                                                    Customize the always-on-top desktop tracking bar appearance.
                                                </p>
                                            </div>
                                            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 dark:border-indigo-800/60 bg-indigo-50 dark:bg-indigo-950/60 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
                                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                                Applies live
                                            </span>
                                        </div>

                                        {/* Live Preview Card */}
                                        <div className="rounded-xl border border-gray-200 dark:border-[#22324D] bg-slate-100/70 dark:bg-[#090F1D]/80 p-3 flex items-center justify-center">
                                            <div
                                                data-testid="timer-bar-theme-preview"
                                                data-timer-theme={timerBarTheme}
                                                className={`relative w-full max-w-[410px] h-[36px] rounded-xl border backdrop-blur-2xl flex items-center justify-between gap-2 px-2.5 overflow-hidden transition-all duration-300 ${previewVisuals.cardClass}`}
                                            >
                                                <div className={`pointer-events-none absolute -left-6 -top-8 h-20 w-20 rounded-full blur-xl ${previewVisuals.orbClasses[0]}`} />
                                                <div className={`pointer-events-none absolute left-1/3 -bottom-8 h-20 w-24 rounded-full blur-xl ${previewVisuals.orbClasses[1]}`} />
                                                <div className={`pointer-events-none absolute right-12 -top-6 h-16 w-16 rounded-full blur-lg ${previewVisuals.orbClasses[2]}`} />
                                                <div className={`pointer-events-none absolute -right-6 -bottom-6 h-20 w-20 rounded-full blur-xl ${previewVisuals.orbClasses[3]}`} />
                                                <TimerBarLiveEffects theme={timerBarTheme} />
                                                <div className={`pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r ${previewVisuals.topAccentClass}`} />

                                                <div className="relative z-10 flex items-center gap-2 min-w-0">
                                                    <div className={`relative flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${previewVisuals.workingIconBoxClass}`}>
                                                        <Play size={10} fill="currentColor" className={`${previewVisuals.workingIconClass} translate-x-[0.5px]`} />
                                                    </div>
                                                    <span className={`font-mono text-[14px] leading-none font-bold tracking-wide tabular-nums ${previewVisuals.timerTextClass}`}>
                                                        00:42:18
                                                    </span>
                                                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider whitespace-nowrap ${previewVisuals.workingBadgeClass}`}>
                                                        <span className={`inline-flex rounded-full h-1.5 w-1.5 ${previewVisuals.workingDotClass}`} />
                                                        <span>Working</span>
                                                    </span>
                                                </div>

                                                <div className={`relative z-10 flex items-center gap-0.5 shrink-0 rounded-lg border p-0.5 backdrop-blur-md ${previewVisuals.actionsBoxClass}`}>
                                                    <span className="h-6 w-6 flex items-center justify-center rounded-md">
                                                        <Square size={9} fill="currentColor" className={previewVisuals.actionIconClass} />
                                                    </span>
                                                    <div className={`h-3 w-px ${previewVisuals.dividerClass}`} />
                                                    <span className="h-6 w-6 flex items-center justify-center rounded-md">
                                                        <ChevronRight size={12} className={previewVisuals.actionIconClass} />
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* 4 Theme Options */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" role="radiogroup" aria-label="Draggable timer card theme">
                                            {TIMER_BAR_THEME_OPTIONS.map((option) => {
                                                const isSelected = timerBarTheme === option.id;
                                                const IconComponent =
                                                    option.id === "fire"
                                                        ? Flame
                                                        : option.id === "air"
                                                        ? Wind
                                                        : option.id === "water"
                                                        ? Droplets
                                                        : Sparkles;
                                                const iconTone =
                                                    option.id === "fire"
                                                        ? "bg-orange-50 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400 border-orange-200 dark:border-orange-800/60"
                                                        : option.id === "air"
                                                        ? "bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-300 border-sky-200 dark:border-sky-800/60"
                                                        : option.id === "water"
                                                        ? "bg-cyan-50 dark:bg-cyan-950/50 text-cyan-600 dark:text-cyan-400 border-cyan-200 dark:border-cyan-800/60"
                                                        : "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800/60";

                                                return (
                                                    <button
                                                        key={option.id}
                                                        type="button"
                                                        role="radio"
                                                        aria-checked={isSelected}
                                                        data-testid={`timer-bar-theme-option-${option.id}`}
                                                        onClick={() => handleSelectTimerBarTheme(option.id)}
                                                        className={`flex items-center justify-between gap-3 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                                                            isSelected
                                                                ? "border-indigo-500 dark:border-indigo-400 bg-indigo-50/70 dark:bg-indigo-950/40 ring-1 ring-indigo-500/40"
                                                                : "border-gray-200 dark:border-[#22324D] bg-white dark:bg-[#1E293B]/60 hover:border-gray-300 dark:hover:border-slate-600"
                                                        }`}
                                                    >
                                                        <div className="flex items-center gap-2.5 min-w-0">
                                                            <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${iconTone}`}>
                                                                <IconComponent className="h-4 w-4" />
                                                            </div>
                                                            <div className="min-w-0">
                                                                <div className="text-xs font-semibold text-gray-900 dark:text-white truncate">
                                                                    {option.label}
                                                                </div>
                                                                <div className="text-[11px] text-gray-500 dark:text-slate-400 truncate">
                                                                    {option.subtitle}
                                                                </div>
                                                            </div>
                                                        </div>
                                                        {isSelected && (
                                                            <Check className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                                                        )}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <div className="pt-4 text-center">
                                        <button
                                            type="button"
                                            onClick={handleSavePreferences}
                                            className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded hover:bg-indigo-500 cursor-pointer"
                                        >
                                            Save Preferences
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div className='my-6 border-t border-gray-200 dark:border-gray-800'></div>
                            <div className='max-w-xl mx-auto'>
                                <h4 className='text-base font-semibold text-gray-900 dark:text-white mb-4'>Change account password</h4>

                                <form
                                    onSubmit={handlePasswordChange}
                                    className="space-y-4"
                                >
                                    <div>
                                        <label className='block text-sm font-medium text-gray-900 dark:text-gray-200 mb-2'>Current password</label>
                                        <div className='relative'>
                                            <input
                                                type={showCurrentPassword ? "text" : "password"}
                                                value={passwordData.currentPassword}
                                                onChange={(e) =>
                                                    setPasswordData({
                                                        ...passwordData,
                                                        currentPassword: e.target.value,
                                                    })
                                                }
                                                required
                                                className='block w-full rounded-md bg-white dark:bg-[#1E293B] px-3 py-1.5 pr-10 text-base text-gray-900 dark:text-white outline outline-1 outline-gray-300 dark:outline-gray-700 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-indigo-600'>
                                            </input>
                                            <button
                                                type="button"
                                                onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                                                className='absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200'>
                                                <MdRemoveRedEye className='h-5 w-5' />
                                            </button>
                                        </div>
                                    </div>
                                    <div>
                                        <label className='block text-sm font-medium text-gray-900 dark:text-gray-200 mb-2'>New password</label>
                                        <div className='relative'>
                                            <input
                                                type={showNewPassword ? "text" : "password"}
                                                value={passwordData.newPassword}
                                                onChange={(e) =>
                                                    setPasswordData({
                                                        ...passwordData,
                                                        newPassword: e.target.value,
                                                    })
                                                }
                                                required
                                                className='block w-full rounded-md bg-white dark:bg-[#1E293B] px-3 py-1.5 pr-10 text-base text-gray-900 dark:text-white outline outline-1 outline-gray-300 dark:outline-gray-700 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-indigo-600'>
                                            </input>
                                            <button
                                                type="button"
                                                onClick={() => setShowNewPassword(!showNewPassword)}
                                                className='absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200'>
                                                <MdRemoveRedEye className='h-5 w-5' />
                                            </button>
                                        </div>
                                    </div>
                                    <div>
                                        <label className='block text-sm font-medium text-gray-900 dark:text-gray-200 mb-2'>Repeat new password</label>
                                        <div className='relative'>
                                            <input
                                                type={showConfirmPassword ? "text" : "password"}
                                                value={passwordData.confirmPassword}
                                                onChange={(e) =>
                                                    setPasswordData({
                                                        ...passwordData,
                                                        confirmPassword: e.target.value,
                                                    })
                                                }
                                                required
                                                className='block w-full rounded-md bg-white dark:bg-[#1E293B] px-3 py-1.5 pr-10 text-base text-gray-900 dark:text-white outline outline-1 outline-gray-300 dark:outline-gray-700 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-indigo-600'></input>
                                            <button
                                                type="button"
                                                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                                className='absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200'>
                                                <MdRemoveRedEye className='w-5 h-5' />
                                            </button>
                                        </div>
                                    </div>
                                    <div className='flex gap-3'>
                                        <div className='flex h-6 shrink-0 items-center'>
                                            <div className='group grid size-4 grid-cols-1'>
                                                <input
                                                    id="signOutAllDevices"
                                                    type="checkbox"
                                                    checked={passwordData.signOutAllDevices}
                                                    onChange={(e) =>
                                                        setPasswordData({
                                                            ...passwordData,
                                                            signOutAllDevices: e.target.checked,
                                                        })
                                                    }
                                                    className='col-start-1 row-start-1 appearance-none rounded-sm border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#1E293B] checked:border-indigo-600 checked:bg-indigo-600 indeterminate:border-indigo-600 indeterminate:bg-indigo-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:border-gray-300 dark:disabled:border-gray-700 disabled:bg-gray-100 dark:disabled:bg-slate-800 disabled:checked:bg-gray-100 forced-colors:appearance-auto cursor-pointer'></input>
                                                <Check
                                                    className={`pointer-events-none col-start-1 row-start-1 size-3.5 self-center justify-self-center text-white transition-opacity duration-100 ${passwordData.signOutAllDevices ? "opacity-100" : "opacity-0"
                                                        }`}
                                                />
                                            </div>
                                        </div>

                                        <div className='text-sm'>
                                            <label htmlFor="signOutAllDevices" className='font-medium text-gray-900 dark:text-gray-200 cursor-pointer'>Sign out from all devices</label>
                                        </div>
                                    </div>
                                    <div className='pt-4 text-center'>
                                        <button type='submit' className='inline-flex items-center cursor-pointer px-4 py-2 bg-red-600 text-white text-sm font-semibold rounded hover:bg-red-500'>
                                            Change Password
                                        </button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}