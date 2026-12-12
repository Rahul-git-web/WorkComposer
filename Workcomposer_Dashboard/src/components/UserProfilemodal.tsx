"use client";

import Image from "next/image";
import {
  Mail,
  ShieldCheck,
  User,
  CheckCircle2,
  Clock,
  UploadCloud,
  Monitor,
  Fingerprint,
  Users,
  X,
  Copy,
  Check,
} from "lucide-react";

import { createPortal } from "react-dom";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import WorkComposerLoader from "@/components/loading/WorkComposerLoader";
import type { UserProfileData } from "@/types/userProfile";

const emptySubscribe = () => () => {};

export interface UserProfileModalProps {
  open: boolean;
  onClose: () => void;
  user: UserProfileData | undefined;
  loading?: boolean;
}

function getUserInitials(firstName?: string, fullName?: string): string {
  const source = (fullName || firstName || "").trim();
  if (!source) return "U";
  const parts = source.split(/\s+/).filter(Boolean);
  const first = parts[0];
  const last = parts[parts.length - 1];
  if (parts.length >= 2 && first && last) {
    return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
  }
  return first ? first.charAt(0).toUpperCase() : "U";
}

function formatRoleLabel(role?: string): string {
  const raw = (role || "User").trim();
  if (!raw) return "User";
  return raw
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

function DetailTile({
  icon,
  label,
  value,
  action,
  valueClassName = "",
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  action?: React.ReactNode;
  valueClassName?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-2.5 rounded-xl border border-gray-200/80 dark:border-[#22324D] bg-gray-50/85 dark:bg-[#1E293B]/60 p-3 transition-colors">
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-indigo-200/70 dark:border-indigo-800/50 bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400">
          {icon}
        </div>

        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-slate-400">
            {label}
          </div>

          <div
            className={`mt-0.5 text-sm font-medium text-gray-900 dark:text-slate-100 ${valueClassName}`}
          >
            {value}
          </div>
        </div>
      </div>

      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export default function UserProfileModal({
  open,
  onClose,
  user,
  loading = false,
}: UserProfileModalProps) {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const titleId = useId();
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<"email" | "id" | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    const previousPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

    document.body.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.body.style.paddingRight = previousPaddingRight;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopy = useCallback(async (field: "email" | "id", value?: string) => {
    const trimmed = value?.trim();
    if (!trimmed || typeof navigator === "undefined" || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(trimmed);
      setCopiedField(field);
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        setCopiedField(null);
      }, 1800);
    } catch {
      // Ignore clipboard write restrictions
    }
  }, []);

  if (!mounted || !open) return null;

  const isTracking =
    user?.trackingStatus === "Working" || user?.trackingStatus === "Tracking";
  const isOnBreak = !isTracking && user?.trackingStatus === "On Break";
  const managerNames =
    Array.isArray(user?.managers) && user.managers.length > 0
      ? user.managers
      : user?.manager && user.manager !== "No manager assigned"
        ? [user.manager]
        : [];
  const hasValidAvatar = Boolean(user?.avatarUrl && failedAvatarUrl !== user.avatarUrl);
  const initials = getUserInitials(user?.firstName, user?.name);
  const roleLabel = formatRoleLabel(user?.role);

  const modal = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto overscroll-contain bg-black/50 p-4 backdrop-blur-[3px]"
      onClick={onClose}
    >
      <div
        className="relative my-auto flex max-h-[calc(100dvh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-gray-200 dark:border-[#22324D] bg-white dark:bg-[#0F172A] text-gray-900 dark:text-white shadow-2xl transition-colors duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Close Control */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close profile"
          title="Close"
          className="absolute right-3.5 top-3.5 z-20 inline-flex h-8 w-8 items-center justify-center rounded-full border border-gray-200/80 dark:border-[#22324D] bg-white/85 dark:bg-[#1E293B]/90 text-gray-600 dark:text-slate-300 shadow-xs backdrop-blur-sm transition-colors hover:bg-gray-100 dark:hover:bg-[#273549] hover:text-gray-900 dark:hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        {loading ? (
          <div className="p-6">
            <h2 id={titleId} className="sr-only">
              Loading user profile
            </h2>
            <WorkComposerLoader
              variant="card"
              size="md"
              label="Loading profile..."
              subLabel="Fetching user information"
              className="min-h-[420px] border-0 bg-transparent shadow-none dark:bg-transparent"
            />
          </div>
        ) : user ? (
          <>
            {/* Body (scrolls only if content exceeds available viewport height) */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {/* Accent Header Banner */}
              <div className="relative h-20 w-full overflow-hidden border-b border-gray-200/80 dark:border-[#22324D] bg-gradient-to-r from-indigo-600/15 via-blue-500/15 to-violet-500/15 dark:from-indigo-500/25 dark:via-blue-500/20 dark:to-violet-500/20">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -left-8 -top-10 h-32 w-32 rounded-full bg-indigo-500/20 blur-2xl"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-8 -bottom-10 h-32 w-32 rounded-full bg-blue-500/20 blur-2xl"
                />
              </div>

              {/* Hero Identity */}
              <div className="px-5 pb-5 sm:px-7">
                <div className="-mt-9 flex flex-col items-center text-center">
                  <div className="relative h-[72px] w-[72px] rounded-full bg-white dark:bg-[#0F172A] ring-4 ring-white dark:ring-[#0F172A] shadow-lg">
                    {hasValidAvatar ? (
                      <Image
                        src={user.avatarUrl}
                        alt={user.name}
                        fill
                        unoptimized
                        onError={() => setFailedAvatarUrl(user.avatarUrl)}
                        className="rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-blue-600 text-lg font-bold text-white">
                        {initials}
                      </div>
                    )}

                    <span
                      title={user.trackingStatus}
                      className={`absolute bottom-0.5 right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-white dark:border-[#0F172A] ${
                        isTracking
                          ? "bg-emerald-500"
                          : isOnBreak
                            ? "bg-amber-500"
                            : "bg-rose-500"
                      }`}
                    >
                      {isTracking ? (
                        <span className="h-full w-full rounded-full bg-emerald-400 animate-ping motion-reduce:animate-none opacity-60" />
                      ) : null}
                    </span>
                  </div>

                  <h2
                    id={titleId}
                    className="mt-2.5 text-lg font-bold tracking-tight text-gray-900 dark:text-white"
                  >
                    {user.name}
                  </h2>

                  {/* Role, Team & Live Tracking Pills */}
                  <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 dark:border-indigo-800/60 bg-indigo-50 dark:bg-indigo-950/60 px-3 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                      <Users className="h-3.5 w-3.5 shrink-0" />
                      <span>{user.team || "Default team"}</span>
                    </span>

                    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 px-3 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-indigo-500 dark:text-indigo-400" />
                      <span>{roleLabel}</span>
                    </span>

                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                        isTracking
                          ? "border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                          : isOnBreak
                            ? "border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300"
                            : "border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isTracking
                            ? "bg-emerald-500"
                            : isOnBreak
                              ? "bg-amber-500"
                              : "bg-rose-500"
                        }`}
                      />
                      <span>{user.trackingStatus}</span>
                    </span>
                  </div>
                </div>

                {/* Profile Details */}
                <div className="mt-5">
                  <h3 className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">
                    Profile Details
                  </h3>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <DetailTile
                      icon={<Mail className="h-4 w-4" />}
                      label="Email"
                      value={
                        <span
                          title={user.email || "Not available"}
                          className="block truncate"
                        >
                          {user.email || "Not available"}
                        </span>
                      }
                      action={
                        user.email ? (
                          <button
                            type="button"
                            onClick={() => handleCopy("email", user.email)}
                            aria-label="Copy email address"
                            title={copiedField === "email" ? "Copied" : "Copy email"}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-gray-200 dark:border-[#22324D] bg-white dark:bg-[#0F172A] text-gray-500 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-gray-50 dark:hover:bg-[#1E293B] transition-colors cursor-pointer"
                          >
                            {copiedField === "email" ? (
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        ) : null
                      }
                    />

                    <DetailTile
                      icon={<ShieldCheck className="h-4 w-4" />}
                      label="Role"
                      value={roleLabel}
                    />

                    <DetailTile
                      icon={<User className="h-4 w-4" />}
                      label={managerNames.length > 1 ? "Managers" : "Manager"}
                      value={
                        managerNames.length > 1 ? (
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {managerNames.map((name) => (
                              <span
                                key={name}
                                className="inline-flex items-center rounded-md border border-indigo-200/70 dark:border-indigo-800/50 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:text-indigo-300"
                              >
                                {name}
                              </span>
                            ))}
                          </div>
                        ) : managerNames.length === 1 ? (
                          <span className="block truncate" title={managerNames[0]}>
                            {managerNames[0]}
                          </span>
                        ) : (
                          <span className="text-gray-500 dark:text-slate-400">
                            No manager assigned
                          </span>
                        )
                      }
                    />

                    <DetailTile
                      icon={<CheckCircle2 className="h-4 w-4" />}
                      label="Tracking Status"
                      value={
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className={`h-2 w-2 rounded-full ${
                              isTracking ? "bg-emerald-500" : "bg-rose-500"
                            }`}
                          />
                          <span
                            className={
                              isTracking
                                ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                                : "text-rose-600 dark:text-rose-400 font-semibold"
                            }
                          >
                            {user.trackingStatus}
                          </span>
                        </span>
                      }
                    />
                  </div>
                </div>

                {/* Technical Details */}
                <div className="mt-4">
                  <h3 className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">
                    Technical Details
                  </h3>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <DetailTile
                      icon={<Clock className="h-4 w-4" />}
                      label="Timezone"
                      value={
                        <span
                          title={user.timezone || "Not available"}
                          className="block truncate"
                        >
                          {user.timezone || "Not available"}
                        </span>
                      }
                    />

                    <DetailTile
                      icon={<UploadCloud className="h-4 w-4" />}
                      label="Last Synced"
                      value={user.lastSynced || "Never"}
                      valueClassName="font-mono tabular-nums text-[13px]"
                    />

                    <DetailTile
                      icon={<Monitor className="h-4 w-4" />}
                      label="App Version"
                      value={user.appVersion || "Unknown"}
                      valueClassName="font-mono tabular-nums text-[13px]"
                    />

                    <DetailTile
                      icon={<Fingerprint className="h-4 w-4" />}
                      label="ID"
                      value={user.id || "Not available"}
                      valueClassName="break-all font-mono tabular-nums text-[12px]"
                      action={
                        user.id ? (
                          <button
                            type="button"
                            onClick={() => handleCopy("id", user.id)}
                            aria-label="Copy user ID"
                            title={copiedField === "id" ? "Copied" : "Copy ID"}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-gray-200 dark:border-[#22324D] bg-white dark:bg-[#0F172A] text-gray-500 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-gray-50 dark:hover:bg-[#1E293B] transition-colors cursor-pointer"
                          >
                            {copiedField === "id" ? (
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        ) : null
                      }
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Compact Footer */}
            <div className="flex shrink-0 items-center justify-end border-t border-gray-200 dark:border-[#22324D] bg-gray-50/80 dark:bg-[#1E293B]/50 px-5 py-3 sm:px-7">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-indigo-200 dark:border-indigo-800/60 bg-indigo-50 dark:bg-indigo-950/60 px-5 py-1.5 text-sm font-semibold text-indigo-600 dark:text-indigo-300 transition-colors hover:bg-indigo-100 dark:hover:bg-indigo-900/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer"
              >
                Close
              </button>
            </div>
          </>
        ) : (
          <div className="flex min-h-[260px] flex-col items-center justify-center p-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-gray-200 dark:border-[#22324D] bg-gray-50 dark:bg-[#1E293B] text-gray-400 dark:text-slate-400">
              <User className="h-6 w-6" />
            </div>
            <h2
              id={titleId}
              className="mt-3 text-base font-semibold text-gray-900 dark:text-white"
            >
              Profile unavailable
            </h2>
            <p className="mt-1 text-xs text-gray-500 dark:text-slate-400">
              Profile information could not be loaded for this user.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-5 rounded-xl border border-indigo-200 dark:border-indigo-800/60 bg-indigo-50 dark:bg-indigo-950/60 px-5 py-2 text-sm font-semibold text-indigo-600 dark:text-indigo-300 transition-colors hover:bg-indigo-100 dark:hover:bg-indigo-900/60 cursor-pointer"
            >
              Close
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}