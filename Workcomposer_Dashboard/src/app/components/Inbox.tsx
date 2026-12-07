"use client"

import { useEffect, useRef, useState } from "react";
import API from "@/api";
import { User, Clock3, CircleCheck, Waypoints, Inbox as InboxIcon, X } from 'lucide-react';
import { ChevronsUpDown } from 'lucide-react';
import { HiOutlineFilter } from "react-icons/hi";
import { PiPencilSimpleLineBold } from "react-icons/pi";
import { LuMessageSquareText } from "react-icons/lu";
import { IoDocumentTextOutline } from "react-icons/io5";
import { TbCircleX } from "react-icons/tb";
import RejectRequestModal from "@/app/components/RejectRequestModal";
import { SkeletonTableRows } from "@/components/loading/SectionSkeleton";
import { useDashboard } from "@/context/DashboardContext";
import { getAvatarUrl } from "@/utils/avatar";
import { getAppTimezone } from "@/utils/appTimezone";
import toast from "react-hot-toast";

type Props = {
    desktop?: boolean;
};

const getEntityId = (item: any): string => {
    if (!item) return "";
    if (typeof item === "string") return item;
    return String(item._id ?? item.id ?? "");
};

const getUserInitials = (firstName = "", lastName = "", email = "") => {
    const first = String(firstName || "").trim().charAt(0);
    const second = String(lastName || "").trim().charAt(0);
    if (first || second) {
        return `${first}${second}`.toUpperCase();
    }
    const emailChar = String(email || "").trim().charAt(0);
    return emailChar ? emailChar.toUpperCase() : "?";
};

type UserAvatarProps = {
    user: any;
    sizeClass?: string | undefined;
    badgeClassName?: string | undefined;
    imgClassName?: string | undefined;
    failed?: boolean | undefined;
    onImageError?: (() => void) | undefined;
};

const UserAvatar = ({
    user,
    sizeClass = "h-7 w-7 text-xs",
    badgeClassName = "",
    imgClassName = "",
    failed = false,
    onImageError,
}: UserAvatarProps) => {
    const resolvedUrl = getAvatarUrl(user?.avatar);
    const fullName =
        `${user?.firstName || ""} ${user?.lastName || ""}`.trim() ||
        user?.email ||
        "User";
    const initials = getUserInitials(user?.firstName, user?.lastName, user?.email);

    if (resolvedUrl && !failed) {
        return (
            <img
                src={resolvedUrl}
                alt={fullName}
                onError={onImageError}
                className={`${sizeClass} shrink-0 rounded-full object-cover ${imgClassName}`.trim()}
            />
        );
    }

    return (
        <div
            aria-label={fullName}
            className={`flex ${sizeClass} shrink-0 items-center justify-center rounded-full bg-indigo-100 font-semibold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300 ${badgeClassName}`.trim()}
        >
            {initials}
        </div>
    );
};

const getStatusBadgeClasses = (status?: string) => {
    const normalized = String(status || "").toLowerCase();
    if (normalized === "approved") {
        return "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300";
    }
    if (normalized === "rejected") {
        return "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300";
    }
    return "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300";
};

const formatRequestDateTime = (value: unknown, timezone: string): string => {
    if (!value) return "—";
    const parsed = value instanceof Date ? value : new Date(value as string | number);
    if (isNaN(parsed.getTime())) return "—";
    try {
        return new Intl.DateTimeFormat(undefined, {
            timeZone: timezone,
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
        }).format(parsed);
    } catch {
        return parsed.toLocaleString();
    }
};

const formatRequestTime = (value: unknown, timezone: string): string => {
    if (!value) return "—";
    const parsed = value instanceof Date ? value : new Date(value as string | number);
    if (isNaN(parsed.getTime())) return "—";
    try {
        return new Intl.DateTimeFormat(undefined, {
            timeZone: timezone,
            hour: "numeric",
            minute: "2-digit",
        }).format(parsed);
    } catch {
        return parsed.toLocaleTimeString();
    }
};

const Inbox = ({
    desktop = false,
}: Props) => {

    const [requests, setRequests] = useState<any[]>([]);
    const [loadingRequests, setLoadingRequests] = useState(true);
    const [showRejectModal, setShowRejectModal] = useState(false);
    const [rejectMode, setRejectMode] = useState<"single" | "bulk">("single");
    const [selectedRequest, setSelectedRequest] = useState<any>(null);
    const [users, setUsers] = useState<any[]>([]);
    const [requestStatus, setRequestStatus] = useState("pending");
    const [selectedUser, setSelectedUser] = useState<any>(null);
    const [showUsers, setShowUsers] = useState(false);
    const [searchUser, setSearchUser] = useState("");
    const [highlightedIndex, setHighlightedIndex] = useState(-1);
    const [selectedRequests, setSelectedRequests] = useState<string[]>([]);
    const [processingIds, setProcessingIds] = useState<Record<string, boolean>>({});
    const [submittingBulk, setSubmittingBulk] = useState(false);
    const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});

    const userDropdownRef = useRef<HTMLDivElement>(null);
    const fetchSeqRef = useRef(0);

    const { user } = useDashboard();
    const currentUserId = getEntityId(user);
    const appTimezone = getAppTimezone(user?.reportTimezone || user?.organization?.timezone);

    const markAvatarFailed = (avatarKey: string) => {
        if (!avatarKey) return;
        setFailedAvatars((prev) => (prev[avatarKey] ? prev : { ...prev, [avatarKey]: true }));
    };

    const canApprove =
        user?.role === "owner" ||
        user?.role === "admin" ||
        user?.role === "manager" ||
        Boolean(user?.permissions?.includes("manage_users"));

    const isActionable = (requestItem: any): boolean => {
        if (!canApprove) return false;
        const normalizedStatus = String(requestItem?.status || "pending").toLowerCase();
        if (normalizedStatus !== "pending") return false;
        const requesterId = getEntityId(requestItem?.requestedBy);
        if (currentUserId && requesterId && requesterId === currentUserId) {
            return false;
        }
        return true;
    };

    const fetchRequests = async (statusOverride = requestStatus) => {
        const reqSeq = ++fetchSeqRef.current;
        try {
            setLoadingRequests(true);
            const { data } = await API.get("/manual-time-requests", {
                params: statusOverride === "all" ? undefined : { status: statusOverride },
            });

            if (reqSeq === fetchSeqRef.current) {
                setRequests(Array.isArray(data) ? data : []);
            }
        } catch (err: any) {
            if (reqSeq === fetchSeqRef.current) {
                console.error("FETCH MANUAL TIME REQUESTS ERROR:", err);
                toast.error(
                    err?.response?.data?.message ||
                    "Failed to load manual time requests."
                );
            }
        } finally {
            if (reqSeq === fetchSeqRef.current) {
                setLoadingRequests(false);
            }
        }
    };

    const handleStatusChange = (nextStatus: string) => {
        if (nextStatus === requestStatus) return;
        setLoadingRequests(true);
        setSelectedRequests([]);
        setRequestStatus(nextStatus);
    };

    const approveRequest = async (id: string) => {
        if (!id || processingIds[id] || submittingBulk) return;
        setProcessingIds((prev) => ({ ...prev, [id]: true }));
        try {
            await API.patch(`/manual-time-requests/${id}/approve`);
            setSelectedRequests((prev) => prev.filter((item) => item !== id));

            await fetchRequests();

            window.dispatchEvent(
                new Event("refreshInboxCount")
            );
            toast.success("Manual time request approved.");
        } catch (err: any) {
            console.error("APPROVE REQUEST ERROR:", err);

            toast.error(
                err?.response?.data?.message ||
                "Failed to approve manual time request."
            );
        } finally {
            setProcessingIds((prev) => {
                const next = { ...prev };
                delete next[id];
                return next;
            });
        }
    };

    const filteredRequests = requests.filter((request: any) => {
        if (
            selectedUser &&
            getEntityId(request?.requestedBy) !== getEntityId(selectedUser)
        ) {
            return false;
        }
        return true;
    });

    const actionableFilteredIds = filteredRequests
        .filter(isActionable)
        .map(getEntityId)
        .filter(Boolean);

    const selectedActionableCount = actionableFilteredIds.filter((id) =>
        selectedRequests.includes(id)
    ).length;

    const allActionableSelected =
        actionableFilteredIds.length > 0 &&
        selectedActionableCount === actionableFilteredIds.length;

    const someActionableSelected =
        selectedActionableCount > 0 && !allActionableSelected;

    useEffect(() => {
        let mounted = true;
        const reqSeq = ++fetchSeqRef.current;

        API.get("/manual-time-requests", {
            params: requestStatus === "all" ? undefined : { status: requestStatus },
        })
            .then(({ data }) => {
                if (mounted && reqSeq === fetchSeqRef.current) {
                    setRequests(Array.isArray(data) ? data : []);
                }
            })
            .catch((err: any) => {
                if (mounted && reqSeq === fetchSeqRef.current) {
                    console.error("FETCH MANUAL TIME REQUESTS ERROR:", err);
                    toast.error(
                        err?.response?.data?.message ||
                        "Failed to load manual time requests."
                    );
                }
            })
            .finally(() => {
                if (mounted && reqSeq === fetchSeqRef.current) {
                    setLoadingRequests(false);
                }
            });

        return () => {
            mounted = false;
        };
    }, [requestStatus]);

    useEffect(() => {
        let mounted = true;
        API.get("/users")
            .then(({ data }) => {
                if (mounted) {
                    setUsers(Array.isArray(data) ? data : data?.users || data?.data || []);
                }
            })
            .catch((err: any) => {
                if (mounted) {
                    console.error("FETCH USERS ERROR:", err);
                    toast.error(
                        err?.response?.data?.message ||
                        "Failed to load users."
                    );
                }
            });

        return () => {
            mounted = false;
        };
    }, []);

    const filteredUsers = users.filter((u: any) => {
        const query = searchUser.trim().toLowerCase();
        if (!query) return true;
        const firstName = String(u?.firstName || "").toLowerCase();
        const lastName = String(u?.lastName || "").toLowerCase();
        const fullName = `${firstName} ${lastName}`.trim();
        const email = String(u?.email || "").toLowerCase();

        return (
            firstName.includes(query) ||
            lastName.includes(query) ||
            fullName.includes(query) ||
            email.includes(query)
        );
    });

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (
                userDropdownRef.current &&
                !userDropdownRef.current.contains(
                    event.target as Node
                )
            ) {
                setShowUsers(false);
                setHighlightedIndex(-1);
            }
        };

        document.addEventListener(
            "mousedown",
            handleClickOutside
        );

        return () => {
            document.removeEventListener(
                "mousedown",
                handleClickOutside
            );
        };
    }, []);

    const approveSelected = async () => {
        if (selectedRequests.length === 0 || submittingBulk) return;
        setSubmittingBulk(true);
        try {
            const results = await Promise.allSettled(
                selectedRequests.map((id) =>
                    API.patch(`/manual-time-requests/${id}/approve`)
                )
            );

            const succeededCount = results.filter((r) => r.status === "fulfilled").length;
            const failedCount = results.length - succeededCount;

            setSelectedRequests([]);

            await fetchRequests();

            if (succeededCount > 0) {
                window.dispatchEvent(
                    new Event("refreshInboxCount")
                );
            }

            if (failedCount === 0) {
                toast.success(
                    `Approved ${succeededCount} request${succeededCount === 1 ? "" : "s"}.`
                );
            } else if (succeededCount > 0) {
                toast.error(
                    `Approved ${succeededCount} request${succeededCount === 1 ? "" : "s"}, ${failedCount} failed.`
                );
            } else {
                const firstFailure = results.find(
                    (r): r is PromiseRejectedResult => r.status === "rejected"
                );
                toast.error(
                    firstFailure?.reason?.response?.data?.message ||
                    "Failed to approve selected requests."
                );
            }
        } catch (err: any) {
            console.error("BULK APPROVE ERROR:", err);
            toast.error(
                err?.response?.data?.message ||
                "Failed to approve selected requests."
            );
        } finally {
            setSubmittingBulk(false);
        }
    };

    const selectAllUsersFilter = () => {
        setSelectedUser(null);
        setSearchUser("");
        setSelectedRequests([]);
        setShowUsers(false);
        setHighlightedIndex(-1);
    };

    const selectDropdownUser = (u: any) => {
        const fullName =
            `${u?.firstName || ""} ${u?.lastName || ""}`.trim() ||
            u?.email ||
            "Unnamed User";
        setSelectedUser(u);
        setSearchUser(fullName);
        setSelectedRequests([]);
        setShowUsers(false);
        setHighlightedIndex(-1);
    };

    const activeOptionId =
        showUsers && highlightedIndex === 0
            ? "inbox-user-opt-all"
            : showUsers &&
              highlightedIndex > 0 &&
              filteredUsers[highlightedIndex - 1]
            ? `inbox-user-opt-${getEntityId(filteredUsers[highlightedIndex - 1])}`
            : undefined;


    return (
        <>
            <div
                className={`flex-1 ${desktop
                    ? "bg-slate-100 dark:bg-[#090F1D]"
                    : "bg-gray-100 dark:bg-[#090F1D]"
                    } text-gray-900 dark:text-white transition-colors duration-200`}
            >
                <div
                    className={
                        desktop
                            ? "py-6"
                            : "py-4 lg:py-6"
                    }
                >
                    <div className='px-4 sm:px-6 lg:px-8'>


                        <div className="bg-white dark:bg-[#0F172A] shadow-xl rounded-2xl border border-gray-200 dark:border-[#22324D]">
                            <div className="px-6 py-4 bg-gray-50 dark:bg-[#162742] rounded-t-2xl border-b border-gray-200 dark:border-[#22324D]">
                                <div className='mb-4'>
                                    <h2 className='text-base font-bold text-gray-900 dark:text-white mb-1'>Filter & Search</h2>
                                    <p className='text-xs text-gray-500 dark:text-gray-400'>Refine your view to find specific requests</p>
                                </div>
                                <div className='flex flex-col lg:flex-row gap-4'>
                                    <div className='w-full lg:w-1/3'>
                                        <div>
                                            <label
                                                htmlFor="inbox-user-search"
                                                className='block text-sm font-medium text-gray-500 dark:text-gray-400 mb-1 flex items-center'
                                            >
                                                <User className='h-4 w-4 mr-1 text-indigo-600 dark:text-indigo-400' />
                                                Search User
                                            </label>
                                            <div
                                                ref={userDropdownRef}
                                                className="relative"
                                            >
                                                <input
                                                    id="inbox-user-search"
                                                    value={searchUser}
                                                    onFocus={() => {
                                                        if (!showUsers) {
                                                            setShowUsers(true);
                                                        }
                                                    }}
                                                    onChange={(e) => {
                                                        setSearchUser(e.target.value);
                                                        setSelectedUser(null);
                                                        setSelectedRequests([]);
                                                        setShowUsers(true);
                                                        setHighlightedIndex(-1);
                                                    }}
                                                    onKeyDown={(e) => {
                                                        const totalOptions = 1 + filteredUsers.length;
                                                        if (e.key === "ArrowDown") {
                                                            e.preventDefault();
                                                            if (!showUsers) {
                                                                setShowUsers(true);
                                                                setHighlightedIndex(0);
                                                            } else {
                                                                setHighlightedIndex((prev) =>
                                                                    prev < 0 ? 0 : (prev + 1) % totalOptions
                                                                );
                                                            }
                                                        } else if (e.key === "ArrowUp") {
                                                            e.preventDefault();
                                                            if (!showUsers) {
                                                                setShowUsers(true);
                                                                setHighlightedIndex(totalOptions - 1);
                                                            } else {
                                                                setHighlightedIndex((prev) =>
                                                                    prev <= 0 ? totalOptions - 1 : prev - 1
                                                                );
                                                            }
                                                        } else if (e.key === "Enter" && showUsers && highlightedIndex >= 0) {
                                                            e.preventDefault();
                                                            if (highlightedIndex === 0) {
                                                                selectAllUsersFilter();
                                                            } else {
                                                                const picked = filteredUsers[highlightedIndex - 1];
                                                                if (picked) {
                                                                    selectDropdownUser(picked);
                                                                }
                                                            }
                                                        } else if (e.key === "Escape") {
                                                            setShowUsers(false);
                                                            setHighlightedIndex(-1);
                                                        }
                                                    }}
                                                    aria-expanded={showUsers}
                                                    aria-controls="inbox-user-listbox"
                                                    aria-activedescendant={activeOptionId}
                                                    aria-autocomplete="list"
                                                    type="text"
                                                    role="combobox"
                                                    className={`block w-full bg-white dark:bg-[#1E293B] rounded-lg border border-gray-300 dark:border-gray-700 py-2 pl-10 ${searchUser || selectedUser ? "pr-16" : "pr-10"} text-sm text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 transition-all duration-200`}
                                                    placeholder="All Users or Type a Name..."
                                                />
                                                <div className='pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3'>
                                                    <User className='h-4 w-4 text-indigo-600 dark:text-indigo-400' />
                                                </div>
                                                <div className="absolute inset-y-0 right-0 flex items-center gap-1 pr-2.5">
                                                    {(searchUser || selectedUser) && (
                                                        <button
                                                            type="button"
                                                            aria-label="Clear user filter"
                                                            onClick={selectAllUsersFilter}
                                                            className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-slate-700 dark:hover:text-slate-200 cursor-pointer transition-colors"
                                                        >
                                                            <X className="h-3.5 w-3.5" />
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        aria-label="Toggle user list"
                                                        onClick={() => {
                                                            setShowUsers((prev) => !prev);
                                                            setHighlightedIndex(-1);
                                                        }}
                                                        className="rounded p-1 text-gray-500 hover:text-indigo-600 dark:text-gray-400 dark:hover:text-indigo-400 cursor-pointer transition-colors duration-200"
                                                    >
                                                        <ChevronsUpDown className="h-4 w-4" />
                                                    </button>
                                                </div>
                                                {showUsers && (
                                                    <ul
                                                        id="inbox-user-listbox"
                                                        role="listbox"
                                                        className="absolute z-30 mt-1 max-h-60 w-full overflow-auto rounded-lg bg-white dark:bg-[#1E293B] py-1 text-sm shadow-lg ring-1 ring-gray-200 dark:ring-gray-700 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-white"
                                                    >
                                                        <li
                                                            id="inbox-user-opt-all"
                                                            role="option"
                                                            aria-selected={selectedUser === null}
                                                            onMouseEnter={() => setHighlightedIndex(0)}
                                                            onClick={selectAllUsersFilter}
                                                            className={`cursor-pointer py-2 pl-3 pr-8 hover:bg-gray-100 dark:hover:bg-gray-700 ${highlightedIndex === 0 ? "bg-gray-100 dark:bg-gray-700" : ""}`}
                                                        >
                                                            <div className="flex items-center">
                                                                <div className="h-7 w-7 shrink-0 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                                                                    <User className="h-3.5 w-3.5 text-gray-500 dark:text-gray-400" />
                                                                </div>

                                                                <span className="ml-2 font-semibold text-gray-900 dark:text-white">
                                                                    All Users
                                                                </span>
                                                            </div>
                                                        </li>

                                                        {filteredUsers.length === 0 ? (
                                                            <li
                                                                role="presentation"
                                                                className="py-3 px-4 text-center text-xs text-gray-500 dark:text-slate-400"
                                                            >
                                                                No users found
                                                            </li>
                                                        ) : (
                                                            filteredUsers.map((u: any, index: number) => {
                                                                const uId = getEntityId(u);
                                                                const avatarKey = `${uId}:${u?.avatar || ""}`;
                                                                const isSelected = getEntityId(selectedUser) === uId;
                                                                const isHighlighted = highlightedIndex === index + 1;
                                                                const fullName = `${u?.firstName || ""} ${u?.lastName || ""}`.trim() || u?.email || "Unnamed User";
                                                                return (
                                                                    <li
                                                                        key={uId}
                                                                        id={`inbox-user-opt-${uId}`}
                                                                        role="option"
                                                                        aria-selected={isSelected}
                                                                        onMouseEnter={() => setHighlightedIndex(index + 1)}
                                                                        onClick={() => selectDropdownUser(u)}
                                                                        className={`cursor-pointer py-2 pl-3 pr-8 hover:bg-gray-100 dark:hover:bg-gray-700 ${
                                                                            isSelected
                                                                                ? "bg-indigo-50 dark:bg-indigo-950/40"
                                                                                : isHighlighted
                                                                                ? "bg-gray-100 dark:bg-gray-700"
                                                                                : ""
                                                                        }`}
                                                                    >
                                                                        <div className="flex min-w-0 items-center">
                                                                            <UserAvatar
                                                                                user={u}
                                                                                sizeClass="h-7 w-7 text-xs"
                                                                                failed={Boolean(failedAvatars[avatarKey])}
                                                                                onImageError={() => markAvatarFailed(avatarKey)}
                                                                            />

                                                                            <div className="ml-2.5 min-w-0 flex-1">
                                                                                <span className="block truncate font-medium text-gray-900 dark:text-white">
                                                                                    {fullName}
                                                                                </span>
                                                                            </div>
                                                                        </div>
                                                                    </li>
                                                                );
                                                            })
                                                        )}
                                                    </ul>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    <div className='w-full lg:w-1/3'>
                                        <span className='block text-sm font-medium text-gray-500 dark:text-gray-400 mb-1 flex items-center'>
                                            <HiOutlineFilter className='h-4 w-4 mr-1 text-indigo-600 dark:text-indigo-400' />
                                            Status Filter
                                        </span>
                                        <div className='flex space-x-2'>
                                            <button
                                                type="button"
                                                onClick={() => handleStatusChange("pending")}
                                                className={`cursor-pointer rounded-lg px-4 py-2 text-sm font-medium transition ${requestStatus === "pending"
                                                    ? "bg-indigo-600 text-white border border-indigo-600"
                                                    : "bg-white dark:bg-[#1E293B] text-gray-600 dark:text-gray-300 border border-gray-300 dark:border-gray-700 hover:border-indigo-500"
                                                    }`}
                                            >
                                                Pending
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleStatusChange("all")}
                                                className={`cursor-pointer rounded-lg px-4 py-2 text-sm font-medium transition ${requestStatus === "all"
                                                    ? "bg-indigo-600 text-white border border-indigo-600"
                                                    : "bg-white dark:bg-[#1E293B] text-gray-600 dark:text-gray-300 border border-gray-300 dark:border-gray-700 hover:border-indigo-500"
                                                    }`}
                                            >
                                                All
                                            </button>
                                        </div>
                                    </div>

                                </div>

                                {canApprove && selectedRequests.length > 0 && (
                                    <div className="mt-4 mb-4 p-4 bg-indigo-50 dark:bg-indigo-950/40 rounded-lg border border-indigo-200 dark:border-indigo-900">
                                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                            <div className='flex items-center'>
                                                <div className="bg-indigo-100 dark:bg-indigo-900/60 p-1.5 rounded-lg mr-2">
                                                    <CircleCheck className='h-4 w-4 text-indigo-600 dark:text-indigo-400' />
                                                </div>
                                                <div>
                                                    <p className='text-sm font-semibold text-gray-900 dark:text-white'>{selectedRequests.length} item{selectedRequests.length > 1 ? "s" : ""} selected</p>
                                                    <p className='text-xs text-gray-500 dark:text-gray-400'>Choose an action to apply to selected requests</p>
                                                </div>
                                            </div>

                                            <div className="flex flex-wrap gap-2">
                                                <button
                                                    type="button"
                                                    disabled={submittingBulk}
                                                    onClick={approveSelected}
                                                    className="inline-flex cursor-pointer items-center px-4 py-2 border border-green-600 text-sm font-medium rounded-lg shadow-sm text-green-700 dark:text-green-300 bg-green-50 dark:bg-green-950/40 hover:bg-green-600 hover:text-white focus:outline-none focus:ring-2 focus:ring-green-500 disabled:opacity-50 disabled:cursor-not-allowed transition"
                                                >
                                                    <CircleCheck className='h-4 w-4 mr-1' />
                                                    {submittingBulk ? "Approving..." : "Approve Selected"}
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={submittingBulk}
                                                    onClick={() => {
                                                        setSelectedRequest(null);
                                                        setRejectMode("bulk");
                                                        setShowRejectModal(true);
                                                    }}
                                                    className="inline-flex cursor-pointer items-center px-4 py-2 border border-red-500 text-sm font-medium rounded-lg shadow-sm text-red-600 dark:text-red-300 bg-red-50 dark:bg-red-950/40 hover:bg-red-600 hover:text-white focus:outline-none focus:ring-2 focus:ring-red-500 disabled:opacity-50 disabled:cursor-not-allowed transition"
                                                >
                                                    <TbCircleX className="h-4 w-4 mr-1" />
                                                    Reject Selected
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <div className='overflow-x-auto min-h-[400px] bg-white dark:bg-[#0F172A] mt-4 rounded-xl border border-gray-200 dark:border-[#22324D]'>
                                    <table className='min-w-full'>
                                        <thead className='bg-gray-100 dark:bg-[#162742] border-b border-gray-200 dark:border-[#22324D]'>
                                            <tr>

                                                {canApprove && (
                                                    <th scope="col" className="px-3 sm:px-4 lg:px-6 py-3 text-left">
                                                        <div className="group grid size-4 grid-cols-1">
                                                            <input
                                                                type="checkbox"
                                                                aria-label="Select all actionable requests"
                                                                disabled={actionableFilteredIds.length === 0 || submittingBulk}
                                                                ref={(el) => {
                                                                    if (el) el.indeterminate = someActionableSelected;
                                                                }}
                                                                checked={allActionableSelected}
                                                                onChange={(e) => {
                                                                    if (e.target.checked) {
                                                                        setSelectedRequests(actionableFilteredIds);
                                                                    } else {
                                                                        setSelectedRequests([]);
                                                                    }
                                                                }}
                                                                className="col-start-1 row-start-1 appearance-none rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#1E293B] checked:border-indigo-600 checked:bg-indigo-600 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                                            />
                                                            <svg
                                                                className="pointer-events-none col-start-1 row-start-1 size-3 self-center justify-self-center stroke-white"
                                                                viewBox="0 0 14 14"
                                                                fill="none"
                                                            >
                                                                <path
                                                                    className="opacity-0 group-has-checked:opacity-100"
                                                                    d="M3 8L6 11L11 3.5"
                                                                    strokeWidth={2}
                                                                    strokeLinecap="round"
                                                                    strokeLinejoin="round"
                                                                />
                                                            </svg>
                                                        </div>
                                                    </th>
                                                )}
                                                <th scope='col' className='px-3 sm:px-4 lg:px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-slate-300 uppercase tracking-wider'>
                                                    <div className='flex items-center space-x-1'>
                                                        <User className='h-3 w-3 text-indigo-600 dark:text-indigo-400' />
                                                        <span>Team Member</span>
                                                    </div>
                                                </th>

                                                <th scope='col' className='px-3 sm:px-4 lg:px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-slate-300 uppercase tracking-wider'>
                                                    <div className='flex items-center space-x-1'>
                                                        <Clock3 className='h-3 w-3 text-indigo-600 dark:text-indigo-400' />
                                                        <span>Duration</span>
                                                    </div>
                                                </th>

                                                <th scope='col' className='px-3 sm:px-4 lg:px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-slate-300 uppercase tracking-wider'>
                                                    <div className='flex items-center space-x-1'>
                                                        <PiPencilSimpleLineBold className='h-3 w-3 text-indigo-600 dark:text-indigo-400' />
                                                        <span>Category</span>
                                                    </div>
                                                </th>

                                                <th scope='col' className='px-3 sm:px-4 lg:px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-slate-300 uppercase tracking-wider hidden lg:table-cell'>
                                                    <div className='flex items-center space-x-1'>
                                                        <LuMessageSquareText className='h-3 w-3 text-indigo-600 dark:text-indigo-400' />
                                                        <span>Description</span>
                                                    </div>
                                                </th>

                                                <th scope='col' className='px-3 sm:px-4 lg:px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-slate-300 uppercase tracking-wider hidden lg:table-cell'>
                                                    <div className='flex items-center space-x-1'>
                                                        <IoDocumentTextOutline className='h-3 w-3 text-indigo-600 dark:text-indigo-400' />
                                                        <span>Manager Comments</span>
                                                    </div>
                                                </th>

                                                <th scope='col' className='px-3 sm:px-4 lg:px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-slate-300 uppercase tracking-wider'>
                                                    <div className='flex items-center space-x-1'>
                                                        <CircleCheck className='h-3 w-3 text-indigo-600 dark:text-indigo-400' />
                                                        <span>Status</span>
                                                    </div>
                                                </th>

                                                {canApprove && (
                                                    <th
                                                        scope="col"
                                                        className="px-3 sm:px-4 lg:px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-slate-300 uppercase tracking-wider"
                                                    >
                                                        <div className="flex items-center space-x-1">
                                                            <Waypoints className="h-3 w-3 text-indigo-600 dark:text-indigo-400" />
                                                            <span>Actions</span>
                                                        </div>
                                                    </th>
                                                )}
                                            </tr>
                                        </thead>

                                        <tbody className="bg-white dark:bg-[#0F172A] divide-y divide-gray-200 dark:divide-[#22324D]">
                                            {loadingRequests ? (
                                                <tr>
                                                    <td colSpan={canApprove ? 8 : 6} className="p-0">
                                                        <SkeletonTableRows rows={5} columns={canApprove ? 6 : 5} />
                                                    </td>
                                                </tr>
                                            ) : filteredRequests.length === 0 ? (
                                                <tr>
                                                    <td
                                                        colSpan={canApprove ? 8 : 6}
                                                        className="px-6 py-16 text-center"
                                                    >
                                                        <div className="flex flex-col items-center justify-center">
                                                            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                                                                <InboxIcon className="h-5 w-5" />
                                                            </div>
                                                            <p className="text-sm font-semibold text-gray-900 dark:text-white">
                                                                No manual time requests found
                                                            </p>
                                                            <p className="mt-1 text-xs text-gray-500 dark:text-slate-400">
                                                                {selectedUser
                                                                    ? "Try clearing the user filter or switching status."
                                                                    : requestStatus === "pending"
                                                                        ? "There are no pending manual time requests right now."
                                                                        : "Requests submitted by team members will appear here."}
                                                            </p>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ) : (
                                                filteredRequests.map((request: any) => {
                                                    const reqId = getEntityId(request);
                                                    const requester = request?.requestedBy || {};
                                                    const requesterAvatarKey = `${getEntityId(requester)}:${requester?.avatar || ""}`;
                                                    const rowActionable = isActionable(request);
                                                    const isRowProcessing = Boolean(processingIds[reqId]) || submittingBulk;
                                                    const rowStatus = String(request?.status || "pending");
                                                    return (
                                                        <tr
                                                            key={reqId}
                                                            className="group hover:bg-gray-50 dark:hover:bg-[#1E293B] transition-colors duration-200"
                                                        >
                                                            {canApprove && (
                                                                <td className='px-3 sm:px-4 lg:px-6 py-4 whitespace-nowrap'>
                                                                    {rowActionable ? (
                                                                        <div className='group grid size-4 grid-cols-1'>
                                                                            <input
                                                                                type="checkbox"
                                                                                aria-label="Select request"
                                                                                disabled={isRowProcessing}
                                                                                checked={selectedRequests.includes(reqId)}
                                                                                onChange={(e) => {
                                                                                    if (e.target.checked) {
                                                                                        setSelectedRequests((prev) =>
                                                                                            prev.includes(reqId) ? prev : [...prev, reqId]
                                                                                        );
                                                                                    } else {
                                                                                        setSelectedRequests((prev) =>
                                                                                            prev.filter((id) => id !== reqId)
                                                                                        );
                                                                                    }
                                                                                }}
                                                                                className="col-start-1 row-start-1 appearance-none rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-[#1E293B] checked:border-indigo-600 checked:bg-indigo-600 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                                                            />
                                                                            <svg
                                                                                className="pointer-events-none col-start-1 row-start-1 size-3 self-center justify-self-center stroke-white"
                                                                                viewBox="0 0 14 14"
                                                                                fill="none"
                                                                            >
                                                                                <path
                                                                                    className="opacity-0 group-has-checked:opacity-100"
                                                                                    d="M3 8L6 11L11 3.5"
                                                                                    strokeWidth={2}
                                                                                    strokeLinecap="round"
                                                                                    strokeLinejoin="round"
                                                                                />
                                                                            </svg>
                                                                        </div>
                                                                    ) : (
                                                                        <span className="text-xs text-gray-300 dark:text-slate-600">—</span>
                                                                    )}
                                                                </td>
                                                            )}

                                                            <td className='px-3 sm:px-4 lg:px-6 py-4 whitespace-nowrap'>
                                                                <div className='flex items-center'>
                                                                    <UserAvatar
                                                                        user={requester}
                                                                        sizeClass="h-10 w-10 text-sm"
                                                                        imgClassName="shadow-sm ring-1 ring-gray-300 dark:ring-gray-700 group-hover:ring-indigo-500 transition-all duration-200"
                                                                        badgeClassName="shadow-sm ring-1 ring-gray-300 dark:ring-gray-700"
                                                                        failed={Boolean(failedAvatars[requesterAvatarKey])}
                                                                        onImageError={() => markAvatarFailed(requesterAvatarKey)}
                                                                    />
                                                                    <div className='ml-3 text-sm font-semibold text-gray-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors duration-200'>
                                                                        <div>{requester.firstName} {requester.lastName}</div>
                                                                        <div className='text-xs font-normal text-gray-500 dark:text-gray-400'>{requester.team?.name || "No Team"}</div>
                                                                    </div>
                                                                </div>
                                                            </td>

                                                            <td className='px-3 sm:px-4 lg:px-6 py-4 whitespace-nowrap'>
                                                                <div className='flex items-center'>
                                                                    <div className='flex-shrink-0 h-8 w-8 flex items-center justify-center rounded-lg bg-indigo-100 dark:bg-indigo-900/40 mr-2 shadow-sm'>
                                                                        <Clock3 className='h-4 w-4 text-indigo-600 dark:text-indigo-400' />
                                                                    </div>
                                                                    <div>
                                                                        <div className='text-sm font-semibold text-gray-900 dark:text-white'>
                                                                            {formatRequestDateTime(request.startTime, appTimezone)}
                                                                        </div>
                                                                        <div className='text-xs text-gray-500 dark:text-gray-400'>
                                                                            to {formatRequestTime(request.endTime, appTimezone)}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </td>

                                                            <td className='px-3 sm:px-4 lg:px-6 py-4 whitespace-nowrap'>
                                                                <span className='px-3 py-1.5 inline-flex text-xs leading-5 font-semibold rounded-lg bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'>
                                                                    <span className="hidden sm:inline">
                                                                        {request.type === "work" ? "Work Time" : "Break Time"}
                                                                    </span>

                                                                    <span className="sm:hidden">
                                                                        {request.type === "work" ? "Work" : "Break"}
                                                                    </span>
                                                                </span>
                                                            </td>

                                                            <td className='px-3 sm:px-4 lg:px-6 py-4 hidden lg:table-cell'>
                                                                <div className='text-sm font-medium text-gray-600 dark:text-slate-300 max-w-xs'>
                                                                    <div className='bg-gray-100 dark:bg-[#1E293B] rounded-md p-2 border border-gray-200 dark:border-[#22324D]'>{request.reason || "—"}</div>
                                                                </div>
                                                            </td>

                                                            <td className='px-3 sm:px-4 lg:px-6 py-4 hidden lg:table-cell'>
                                                                <div className='text-sm font-medium text-gray-600 dark:text-slate-300 max-w-xs'>
                                                                    <div className='bg-gray-100 dark:bg-[#1E293B] rounded-md p-2 border border-gray-200 dark:border-[#22324D]'>{request.managerComment || "N/A"}</div>
                                                                </div>
                                                            </td>

                                                            <td className='px-3 sm:px-4 lg:px-6 py-4 whitespace-nowrap'>
                                                                <div>
                                                                    <span className={`px-3 py-1.5 inline-flex text-xs leading-5 font-semibold rounded-lg capitalize ${getStatusBadgeClasses(rowStatus)}`}>{rowStatus}</span>
                                                                    {request.reason && (
                                                                        <div className='lg:hidden mt-2 space-y-1'>
                                                                            <div className='p-1.5 bg-indigo-50 dark:bg-indigo-950/40 rounded-md border border-indigo-200 dark:border-indigo-900'>
                                                                                <div className='text-xs text-indigo-700 dark:text-indigo-300'>
                                                                                    <span className='font-semibold'>Note:</span>{" "}
                                                                                    {request.reason}
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </td>

                                                            {canApprove && (
                                                                <td className="px-3 sm:px-4 lg:px-6 py-4 whitespace-nowrap text-sm font-medium">
                                                                    {rowActionable ? (
                                                                        <div className="flex flex-col sm:flex-row space-y-1 sm:space-y-0 sm:space-x-2">
                                                                            <button
                                                                                type="button"
                                                                                disabled={isRowProcessing}
                                                                                onClick={() => approveRequest(reqId)}
                                                                                className="inline-flex cursor-pointer items-center font-semibold px-4 py-2 text-sm rounded-md shadow-sm border border-indigo-600 dark:border-indigo-400 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition"
                                                                            >
                                                                                {processingIds[reqId] ? "Approving..." : "Approve"}
                                                                            </button>

                                                                            <button
                                                                                type="button"
                                                                                disabled={isRowProcessing}
                                                                                onClick={() => {
                                                                                    setSelectedRequest(request);
                                                                                    setRejectMode("single");
                                                                                    setShowRejectModal(true);
                                                                                }}
                                                                                className="inline-flex items-center cursor-pointer px-3 py-1.5 text-red-600 dark:text-red-300 hover:text-white bg-red-50 dark:bg-red-950/40 hover:bg-red-600 border border-red-500 rounded-lg transition text-xs shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                                                                            >
                                                                                <TbCircleX className="h-3 w-3 mr-1" />
                                                                                Reject
                                                                            </button>
                                                                        </div>
                                                                    ) : (
                                                                        <span className="text-xs text-gray-400 dark:text-slate-500">
                                                                            {rowStatus.toLowerCase() === "pending" ? "Own request" : "Processed"}
                                                                        </span>
                                                                    )}
                                                                </td>
                                                            )}
                                                        </tr>
                                                    );
                                                })
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <RejectRequestModal
                open={showRejectModal}
                request={rejectMode === "single" ? selectedRequest : null}
                requests={rejectMode === "bulk" ? selectedRequests : []}
                onClose={() => {
                    setShowRejectModal(false);
                    setSelectedRequest(null);
                }}
                onSuccess={() => {
                    fetchRequests();
                    if (rejectMode === "bulk") {
                        setSelectedRequests([]);
                    } else if (selectedRequest) {
                        const rejectedId = getEntityId(selectedRequest);
                        setSelectedRequests((prev) => prev.filter((id) => id !== rejectedId));
                    }
                }}
            />
        </>
    );
}

export default Inbox;
