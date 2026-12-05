"use client";

import { useEffect, useState } from "react";
import API from "@/api";
import SettingsLoading from "@/components/settings/SettingsLoading";
import toast from "react-hot-toast";
import { useDashboard } from "@/context/DashboardContext";

export default function RolesPage() {
    const { refreshUser } = useDashboard();
    const [saving, setSaving] = useState(false);

    const [loading, setLoading] = useState(true);
    const [roles, setRoles] = useState<any[]>([]);
    const [selectedRole, setSelectedRole] = useState<any>(null);
    const [reportAccess, setReportAccess] = useState("none");
    const [screenshotAccess, setScreenshotAccess] = useState("none");
    const [activeTab, setActiveTab] = useState("all");

    const [permissions, setPermissions] = useState({
        manageBilling: false,
        manageSettings: false,
        manageUsers: false,
        manageProjects: true,
        manageTasks: true,
    });

    useEffect(() => {
        const fetchRoles = async () => {
            try {
                setLoading(true);

                const { data } = await API.get("/roles");

                setRoles(data);

                const visibleRoles = data.filter(
                    (role: any) => role.name !== "Owner"
                );

                if (visibleRoles.length) {
                    setSelectedRole(visibleRoles[0]);
                }
            } catch (err: any) {
                console.error("ROLES FETCH ERROR:", err);

                toast.error(
                    err.response?.data?.message ||
                    "Failed to load roles and privileges."
                );
            } finally {
                setLoading(false);
            }
        };

        fetchRoles();
    }, []);

    useEffect(() => {
        if (!selectedRole) return;

        const permissions = selectedRole.permissions || [];

        setPermissions({
            manageBilling: permissions.includes("manage_billing"),
            manageSettings: permissions.includes("manage_settings"),
            manageUsers: permissions.includes("manage_users"),
            manageProjects: permissions.includes("manage_projects"),
            manageTasks: permissions.includes("manage_tasks"),
        });

        setReportAccess(selectedRole.reportAccess || "none");
        setScreenshotAccess(selectedRole.screenshotAccess || "none");

    }, [selectedRole]);


    const Toggle = ({
        checked,
        onChange,
    }: {
        checked: boolean;
        onChange: () => void;
    }) => (
        <button
            type="button"
            disabled={saving}
            onClick={onChange}
            className={`relative h-6 w-11 rounded-full transition-colors duration-300 ${checked ? "bg-indigo-600" : "bg-gray-300 dark:bg-gray-700"
                } ${saving ? "opacity-60 cursor-not-allowed" : ""}`}
        >
            <span
                className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-300 ${checked ? "translate-x-5" : ""
                    }`}
            />
        </button>
    );

    const updateRole = async (
        updatedPermissions = permissions,
        updatedReportAccess = reportAccess,
        updatedScreenshotAccess = screenshotAccess,
        previousPermissions?: typeof permissions,
        previousReportAccess?: string,
        previousScreenshotAccess?: string
    ) => {
        if (!selectedRole || saving) return;

        const permissionsArray = [];

        if (updatedPermissions.manageBilling)
            permissionsArray.push("manage_billing");

        if (updatedPermissions.manageSettings)
            permissionsArray.push("manage_settings");

        if (updatedPermissions.manageUsers)
            permissionsArray.push("manage_users");

        if (updatedPermissions.manageProjects)
            permissionsArray.push("manage_projects");

        if (updatedPermissions.manageTasks)
            permissionsArray.push("manage_tasks");

        try {
            setSaving(true);
            const roleId = selectedRole?._id || selectedRole?.id;
            const { data } = await API.put(`/roles/${roleId}`, {
                permissions: permissionsArray,
                reportAccess: updatedReportAccess,
                screenshotAccess: updatedScreenshotAccess,
            });

            const activeCount =
                data.role.permissions.length +
                (data.role.reportAccess !== "none" ? 1 : 0) +
                (data.role.screenshotAccess !== "none" ? 1 : 0);

            setSelectedRole({
                ...data.role,
                permissionCount: activeCount,
            });

            const updatedRoleId = data.role?._id || data.role?.id;
            setRoles((prev: any[]) =>
                prev.map((role) =>
                    (role._id || role.id) === updatedRoleId
                        ? {
                            ...role,
                            permissions: data.role.permissions,
                            reportAccess: data.role.reportAccess,
                            screenshotAccess: data.role.screenshotAccess,
                            permissionCount: activeCount,
                        }
                        : role
                )
            );
            await refreshUser();
            toast.success("Role privileges updated.");

        } catch (err: any) {
            console.error("ROLE UPDATE ERROR:", err);

            // Revert optimistic updates on failure
            if (previousPermissions) {
                setPermissions(previousPermissions);
            } else if (selectedRole) {
                const perms = selectedRole.permissions || [];
                setPermissions({
                    manageBilling: perms.includes("manage_billing"),
                    manageSettings: perms.includes("manage_settings"),
                    manageUsers: perms.includes("manage_users"),
                    manageProjects: perms.includes("manage_projects"),
                    manageTasks: perms.includes("manage_tasks"),
                });
            }
            if (previousReportAccess) {
                setReportAccess(previousReportAccess);
            } else if (selectedRole) {
                setReportAccess(selectedRole.reportAccess || "none");
            }
            if (previousScreenshotAccess) {
                setScreenshotAccess(previousScreenshotAccess);
            } else if (selectedRole) {
                setScreenshotAccess(selectedRole.screenshotAccess || "none");
            }

            toast.error(
                err.response?.data?.message ||
                "Failed to update role privileges."
            );
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
                <SettingsLoading />
            </div>
        );
    }

    return (
        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">

            {/* Header */}

            <div className="mb-8">
                <h1 className="text-2xl font-semibold text-gray-800 dark:text-white">
                    Roles & Privileges
                </h1>

                <p className="mt-2 text-gray-600 dark:text-gray-400">
                    Manage user roles and configure access privileges for your organization
                </p>
            </div>

            {/* Main Card */}

            <div className="overflow-hidden rounded-2xl border border-gray-200 dark:border-[#22324D] bg-white dark:bg-[#0F172A] shadow-sm lg:h-[calc(100vh-180px)]">

                <div className="grid h-full grid-cols-12">

                    {/* Left Panel */}

                    <div className="col-span-12 border-b border-gray-200 dark:border-[#22324D] bg-white dark:bg-[#0F172A] lg:col-span-3 lg:border-b-0 lg:border-r">

                        <div className="p-4 border-b border-gray-100 dark:border-gray-800">

                            <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                                Roles
                            </h2>

                            <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                                Manage user roles and privileges
                            </p>

                        </div>

                        <div className="p-4 space-y-4">

                            {roles
                                .filter((role) => role.name !== "Owner")
                                .map((role: any) => (

                                    <div
                                        key={role._id || role.id}
                                        onClick={async () => {
                                            try {
                                                const rId = role._id || role.id;
                                                const { data } = await API.get(`/roles/${rId}`);
                                                setSelectedRole(data);
                                            } catch (err: any) {
                                                console.error("ROLE DETAILS FETCH ERROR:", err);

                                                toast.error(
                                                    err.response?.data?.message ||
                                                    "Failed to load role details."
                                                );
                                            }
                                        }}
                                        className={`cursor-pointer rounded-xl p-3 transition ${(selectedRole?._id || selectedRole?.id) === (role._id || role.id)
                                            ? "border-2 border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40"
                                            : "border border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600"
                                            }`}
                                    >

                                        <h3 className="text-md font-semibold text-gray-900 dark:text-white">
                                            {role.name}
                                        </h3>

                                        <div className="mt-1 flex gap-4 text-sm text-gray-500 dark:text-gray-400">
                                            <span>👥 {role.userCount} users</span>
                                            <span>🛡️ {role.permissionCount} active</span>
                                        </div>

                                    </div>

                                ))}

                        </div>

                    </div>

                    {/* Right Panel */}

                    <div className="col-span-12 flex min-h-0 flex-col lg:col-span-9">

                        <div className="border-b border-gray-200 dark:border-[#22324D] bg-white dark:bg-[#0F172A] px-4 py-4 sm:px-8">

                            <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                                {selectedRole?.name || "Role"}
                            </h2>

                            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-500 dark:text-gray-400">

                                <div className="flex items-center gap-2">
                                    <span>👥</span>
                                    <span>
                                        Assigned to {selectedRole?.userCount || 0} users
                                    </span>
                                </div>

                                <span>•</span>

                                <div className="flex items-center gap-2">
                                    <span>🛡️</span>
                                    <span>
                                        {selectedRole?.permissionCount || 0} privileges active
                                    </span>
                                </div>

                            </div>

                        </div>

                        <div className="flex flex-col gap-3 border-b border-gray-200 dark:border-[#22324D] bg-gray-50 dark:bg-[#1E293B] px-4 py-4 sm:px-8 lg:flex-row lg:items-center lg:justify-between">

                            <h3 className="text-md font-semibold text-gray-900 dark:text-white">
                                Privileges
                            </h3>

                            <div className="flex flex-wrap gap-2">

                                <button
                                    type="button"
                                    onClick={() => setActiveTab("all")}
                                    className={`rounded-lg px-4 py-2 ${activeTab === "all"
                                        ? "bg-indigo-600 text-white"
                                        : "bg-white dark:bg-[#0F172A] text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700"
                                        }`}
                                >
                                    All
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setActiveTab("data")}
                                    className={`rounded-lg px-4 py-2 ${activeTab === "data"
                                        ? "bg-indigo-600 text-white"
                                        : "bg-white dark:bg-[#0F172A] text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700"
                                        }`}
                                >
                                    Data Access
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setActiveTab("admin")}
                                    className={`rounded-lg px-4 py-2 ${activeTab === "admin"
                                        ? "bg-indigo-600 text-white"
                                        : "bg-white dark:bg-[#0F172A] text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700"
                                        }`}
                                >
                                    Administration
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setActiveTab("project")}
                                    className={`rounded-lg px-4 py-2 ${activeTab === "project"
                                        ? "bg-indigo-600 text-white"
                                        : "bg-white dark:bg-[#0F172A] text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700"
                                        }`}
                                >
                                    Project Management
                                </button>

                            </div>

                        </div>

                        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-8">
                            <div className="space-y-4">

                                {/* Data Access */}

                                {(activeTab === "all" || activeTab === "data") && (

                                    <div className="rounded-2xl border border-gray-200 dark:border-[#22324D] bg-white dark:bg-[#0F172A]">

                                        {/* Header */}

                                        <div className="flex items-center justify-between px-6 py-3">

                                            <div>

                                                <h3 className="text-md font-semibold text-gray-900 dark:text-white">
                                                    Data Access
                                                </h3>

                                            </div>

                                        </div>

                                        {/* Body */}

                                        <div className="space-y-6 p-6">

                                            {/* Reports */}

                                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

                                                <div className="min-w-0">

                                                    <p className="font-medium text-gray-900 dark:text-white">
                                                        Reports
                                                    </p>

                                                    <p className="text-sm text-gray-500 dark:text-gray-400">
                                                        Choose which reports this role can access.
                                                    </p>

                                                </div>

                                                <select
                                                    value={reportAccess}
                                                    onChange={(e) => {
                                                        const prev = reportAccess;
                                                        const value = e.target.value;

                                                        setReportAccess(value);
                                                        updateRole(permissions, value, screenshotAccess, permissions, prev, screenshotAccess);
                                                    }}
                                                    className="w-full shrink-0 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white px-3 py-2 text-sm sm:w-56 dark:[color-scheme:dark]"
                                                >
                                                    <option value="none">No Access</option>
                                                    <option value="own">Only Own Reports</option>

                                                    {selectedRole?.name === "Manager" && (
                                                        <option value="managed">Managing Users</option>
                                                    )}

                                                    <option value="all">All Users Reports</option>
                                                </select>

                                            </div>

                                            {/* screenshots */}

                                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

                                                <div className="min-w-0">

                                                    <p className="font-medium text-gray-900 dark:text-white">
                                                        View Screenshots
                                                    </p>

                                                    <p className="text-sm text-gray-500 dark:text-gray-400">
                                                        Control which user screenshots this role can view.
                                                    </p>

                                                </div>

                                                <select
                                                    value={screenshotAccess}
                                                    onChange={(e) => {
                                                        const prev = screenshotAccess;
                                                        const value = e.target.value;

                                                        setScreenshotAccess(value);
                                                        updateRole(permissions, reportAccess, value, permissions, reportAccess, prev);
                                                    }}
                                                    className="w-full shrink-0 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#1E293B] text-gray-900 dark:text-white px-3 py-2 text-sm sm:w-60 dark:[color-scheme:dark]"
                                                >
                                                    <option value="none">No Access</option>
                                                    <option value="own">Only Own Screenshots</option>

                                                    {selectedRole?.name === "Manager" && (
                                                        <option value="managed">Managing Users</option>
                                                    )}

                                                    <option value="all">All Users Screenshots</option>
                                                </select>

                                            </div>

                                        </div>

                                    </div>

                                )}

                                {(activeTab === "all" || activeTab === "admin") && (

                                    <div className="rounded-2xl border border-gray-200 dark:border-[#22324D] bg-white dark:bg-[#0F172A]">

                                        <div className="px-6 py-4">

                                            <h3 className="text-md font-semibold text-gray-900 dark:text-white">
                                                Administration
                                            </h3>

                                        </div>

                                        <div className="divide-y divide-gray-200 dark:divide-slate-800">

                                            {/* Billing */}

                                            <div className="flex items-center justify-between gap-4 px-4 py-5 sm:px-6 sm:py-6">

                                                <div className="min-w-0">

                                                    <h4 className="text-md font-semibold text-gray-900 dark:text-white">
                                                        Manage Billing
                                                    </h4>

                                                    <p className="mt-1 text-sm text-gray-500 dark:text-slate-400">
                                                        View and manage billing information and payment methods
                                                    </p>

                                                </div>

                                                <Toggle
                                                    checked={permissions.manageBilling}
                                                    onChange={() => {
                                                        const prev = { ...permissions };
                                                        const updated = {
                                                            ...permissions,
                                                            manageBilling: !permissions.manageBilling,
                                                        };

                                                        setPermissions(updated);
                                                        updateRole(updated, reportAccess, screenshotAccess, prev);
                                                    }}
                                                />

                                            </div>

                                            {/* Settings */}

                                            <div className="flex items-center justify-between gap-4 px-4 py-5 sm:px-6 sm:py-6">

                                                <div className="min-w-0">

                                                    <h4 className="text-md font-semibold text-gray-900 dark:text-white">
                                                        Manage Settings
                                                    </h4>

                                                    <p className="mt-1 text-sm text-gray-500 dark:text-slate-400">
                                                        View and modify organization settings and preferences
                                                    </p>

                                                </div>

                                                <Toggle
                                                    checked={permissions.manageSettings}
                                                    onChange={() => {
                                                        const prev = { ...permissions };
                                                        const updated = {
                                                            ...permissions,
                                                            manageSettings: !permissions.manageSettings,
                                                        };

                                                        setPermissions(updated);
                                                        updateRole(updated, reportAccess, screenshotAccess, prev);
                                                    }}
                                                />

                                            </div>

                                            {/* Users */}

                                            <div className="flex items-center justify-between gap-4 px-4 py-5 sm:px-6 sm:py-6">

                                                <div className="min-w-0">

                                                    <h4 className="text-md font-semibold text-gray-900 dark:text-white">
                                                        Manage Users & Teams
                                                    </h4>

                                                    <p className="mt-1 text-sm text-gray-500 dark:text-slate-400">
                                                        Add, edit, and remove users and teams from the organization
                                                    </p>

                                                </div>

                                                <Toggle
                                                    checked={permissions.manageUsers}
                                                    onChange={() => {
                                                        const prev = { ...permissions };
                                                        const updated = {
                                                            ...permissions,
                                                            manageUsers: !permissions.manageUsers,
                                                        };

                                                        setPermissions(updated);
                                                        updateRole(updated, reportAccess, screenshotAccess, prev);
                                                    }}
                                                />

                                            </div>

                                        </div>

                                    </div>
                                )}

                                {(activeTab === "all" || activeTab === "project") && (

                                    <div className="rounded-2xl border border-gray-200 dark:border-[#22324D] bg-white dark:bg-[#0F172A]">

                                        <div className="px-6 py-4">

                                            <h3 className="text-md font-semibold text-gray-900 dark:text-white">
                                                Project Management
                                            </h3>

                                        </div>

                                        <div className="divide-y divide-gray-200 dark:divide-slate-800">

                                            <div className="flex items-center justify-between gap-4 px-4 py-5 sm:px-6 sm:py-6">

                                                <div className="min-w-0">

                                                    <h4 className="text-md font-semibold text-gray-900 dark:text-white">
                                                        Manage Projects
                                                    </h4>

                                                    <p className="mt-1 text-sm text-gray-500 dark:text-slate-400">
                                                        Allow creating, editing and deleting projects.
                                                    </p>

                                                </div>

                                                <Toggle
                                                    checked={permissions.manageProjects}
                                                    onChange={() => {
                                                        const prev = { ...permissions };
                                                        const updated = {
                                                            ...permissions,
                                                            manageProjects: !permissions.manageProjects,
                                                        };

                                                        setPermissions(updated);
                                                        updateRole(updated, reportAccess, screenshotAccess, prev);
                                                    }}
                                                />

                                            </div>

                                            <div className="flex items-center justify-between gap-4 px-4 py-5 sm:px-6 sm:py-6">

                                                <div className="min-w-0">

                                                    <h4 className="text-md font-semibold text-gray-900 dark:text-white">
                                                        Manage Tasks
                                                    </h4>

                                                    <p className="mt-1 text-sm text-gray-500 dark:text-slate-400">
                                                        Allow creating, editing and deleting tasks.
                                                    </p>

                                                </div>

                                                <Toggle
                                                    checked={permissions.manageTasks}
                                                    onChange={() => {
                                                        const prev = { ...permissions };
                                                        const updated = {
                                                            ...permissions,
                                                            manageTasks: !permissions.manageTasks,
                                                        };

                                                        setPermissions(updated);
                                                        updateRole(updated, reportAccess, screenshotAccess, prev);
                                                    }}
                                                />

                                            </div>

                                        </div>

                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                </div>

            </div>

        </div>
    );
}