"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Activity,
  ArrowRight,
  CalendarClock,
  Camera,
  Check,
  Clock,
  Code2,
  Coffee,
  Download,
  FolderKanban,
  Globe2,
  KeyRound,
  Layers,
  Menu,
  Monitor,
  Play,
  ShieldCheck,
  Square,
  WifiOff,
  X,
} from "lucide-react";
import {
  MobileResourcesAccordion,
  ResourcesMenu,
} from "@/components/navigation/ResourcesMenu";

const DESKTOP_DOWNLOAD_URL =
  "https://github.com/Rahul-git-web/WorkComposer/releases/download/WorkComposwe_Apk/WorkComposer.Setup.1.0.0.exe";

const CAPABILITY_PILLARS = [
  {
    icon: Clock,
    title: "Smart Time Tracking",
    detail: "Working · Break · Idle · Stopped across Automatic, Manual & Silent modes",
  },
  {
    icon: Activity,
    title: "Overview & Reports",
    detail: "Overview, Screenshots, Attendance & App/Web Usage analytics without guesswork",
  },
  {
    icon: Globe2,
    title: "Organization + User Timezones",
    detail: "Accurate zoned day, shift & 30-day report boundaries across distributed teams",
  },
  {
    icon: WifiOff,
    title: "Cloud Sync & Offline Queues",
    detail: "Real-time Socket.io sync + persistent telemetry & screenshot auto-sync",
  },
];

const FEATURE_CARDS = [
  {
    icon: Clock,
    title: "Smart Time Tracking & Floating Bar",
    desc: "Switch effortlessly between Automatic, Manual, and Silent tracking modes with an always-on-top 410×42 Floating Bar, quick break toggles, and /idle keep-or-discard prompts.",
  },
  {
    icon: Activity,
    title: "App & Web Monitoring",
    desc: "Compiled .NET 8 native readers capture foreground applications and active browser domains without fragile extensions, categorizing Productive, Neutral, and Unproductive insights.",
  },
  {
    icon: Camera,
    title: "Optional Blurred Screenshots",
    desc: "Capture periodic screenshots across configurable intervals (1 to 60 minutes with optional randomization) and workspace-wide blur modes — Off, Slightly Blurred, or Maximum — paired with 1-minute activity levels.",
  },
  {
    icon: CalendarClock,
    title: "Attendance, Shifts & Multi-Timezone Reconciliation",
    desc: "Track real-time clock-in/out attendance, breaks, and assigned shifts while keeping your Organization timezone clock distinct from each team member's personal working timezone.",
  },
  {
    icon: WifiOff,
    title: "Offline Auto-Sync",
    desc: "Keep tracking reliably through unstable Wi-Fi or offline stretches. Session heartbeats and screenshots persist locally in durable encrypted queues and sync in order when connectivity returns.",
  },
  {
    icon: FolderKanban,
    title: "Projects, Tasks & Team Visibility",
    desc: "Attribute tracked hours straight to team- or user-scoped projects and tasks from the Desktop client, approve manual time entries, and enforce Owner, Admin, Manager, and User privileges.",
  },
];

const SOLUTIONS_CARDS = [
  {
    title: "Remote & Hybrid Teams",
    desc: "Maintain cross-timezone clarity across distributed schedules with transparent rules instead of invasive surveillance.",
    highlights: ["Cross-timezone tracking", "Live team attendance"],
  },
  {
    title: "Software Development",
    desc: "See how engineering hours distribute across repositories, tasks, and sprints without disrupting deep focus workflows.",
    highlights: ["Task & project time", "Silent & Manual modes"],
  },
  {
    title: "Creative & Digital Agencies",
    desc: "Surface unbilled project hours and deliver verifiable session breakdowns so client invoices stay accurate.",
    highlights: ["Proof of work", "Billing accuracy"],
  },
  {
    title: "Professional Services",
    desc: "Track hours by project, task, and team member, then convert approved timesheets into exportable CSV and digest reports.",
    highlights: ["Manual time approvals", "Exportable reports"],
  },
];

const PRIVACY_BULLETS = [
  "No keystroke text, clipboard contents, or passwords are ever recorded — only aggregate active-second timing counters",
  "AES-256 server-side encryption on hosted screenshot storage, with configurable intervals and workspace-wide blur visible to every user",
  "Granular Role-Based Access Control (Owner, Admin, Manager, User), per-role Two-Factor Authentication, and security audit logs",
  "Live IP & device location tracking is off by default and strictly opt-in, alongside S3 / SFTP / cloud storage controls",
];

const PRIVACY_ROWS = [
  {
    label: "Screenshot capture",
    detail: "Optional per org/user · 1–60 min cadence · AES-256 encrypted",
    badge: "Workspace-wide",
    active: true,
  },
  {
    label: "Blur & external storage",
    detail: "Off · Slightly Blurred · Maximum · AWS S3 / SFTP options",
    badge: "Pre-upload blur",
    active: true,
  },
  {
    label: "Access, 2FA & audit logs",
    detail: "Role-scoped privileges · 2FA enforcement · audit trail",
    badge: "RBAC + 2FA",
    active: true,
  },
  {
    label: "Live location map",
    detail: "LocationReader & IP city/ISP · clustered map view",
    badge: "Off by default",
    active: false,
  },
];

const INTEGRATION_GROUPS = [
  {
    category: "Project Management",
    tools: [
      { name: "Jira", detail: "Issue & project sync", status: "Available" },
      { name: "Asana", detail: "Task workflow sync", status: "Available" },
    ],
  },
  {
    category: "Communication",
    tools: [
      { name: "Slack", detail: "Workspace alerts & summaries", status: "Available" },
    ],
  },
  {
    category: "HR & Payroll",
    tools: [
      { name: "Keka HR", detail: "HR directory alignment", status: "Available" },
      { name: "BambooHR", detail: "Employee profile sync", status: "Available" },
    ],
  },
  {
    category: "Storage",
    tools: [
      {
        name: "Cloudinary + AWS S3 / SFTP",
        detail: "Encrypted media · S3/GCS/Azure",
        status: "External storage soon",
      },
    ],
  },
];

const TRACKING_MODES = ["Automatic", "Manual", "Silent"];

const TRACKING_MODE_DESCRIPTIONS = {
  Automatic: "Starts automatically on active input or shift windows — hands-off tracking.",
  Manual: "Full user control to start, take breaks, switch tasks, and stop sessions.",
  Silent: "Runs quietly from the system tray with a minimal on-screen footprint.",
};

const STATUS_META = {
  working: {
    label: "Working",
    dotClass: "bg-emerald-400 animate-pulse",
    textClass: "text-emerald-400",
    pillClass: "border-emerald-500/30 bg-emerald-950/50 text-emerald-300",
  },
  break: {
    label: "On Break",
    dotClass: "bg-amber-400",
    textClass: "text-amber-300",
    pillClass: "border-amber-500/30 bg-amber-950/50 text-amber-200",
  },
  stopped: {
    label: "Stopped",
    dotClass: "bg-slate-400",
    textClass: "text-slate-400",
    pillClass: "border-slate-700 bg-slate-900 text-slate-300",
  },
};

function formatClockInZone(date, timeZone) {
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(date);
  } catch {
    return "--:--";
  }
}

export default function HomePage() {
  const [isLoading, setIsLoading] = useState(true);
  const [elapsed, setElapsed] = useState(14 * 60 + 32);
  const [previewMode, setPreviewMode] = useState("Manual");
  const [previewStatus, setPreviewStatus] = useState("working");
  const [zoneClocks, setZoneClocks] = useState({
    org: "01:22 PM",
    user: "06:52 PM",
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const readyTimer = window.setTimeout(() => {
      setIsLoading(false);
    }, 280);

    return () => window.clearTimeout(readyTimer);
  }, []);

  useEffect(() => {
    const syncClocks = () => {
      const now = new Date();
      setZoneClocks({
        org: formatClockInZone(now, "Europe/London"),
        user: formatClockInZone(now, "Asia/Kolkata"),
      });
    };

    const initTimeout = window.setTimeout(syncClocks, 0);
    const interval = window.setInterval(() => {
      setElapsed((value) => (previewStatus === "working" ? value + 1 : value));
      syncClocks();
    }, 1000);

    return () => {
      window.clearTimeout(initTimeout);
      window.clearInterval(interval);
    };
  }, [previewStatus]);

  useEffect(() => {
    const items = document.querySelectorAll(".reveal");

    if (!("IntersectionObserver" in window)) {
      items.forEach((item) => item.classList.add("in"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15 },
    );

    items.forEach((item) => observer.observe(item));

    return () => observer.disconnect();
  }, []);

  const hours = String(Math.floor(elapsed / 3600)).padStart(2, "0");
  const minutes = String(Math.floor((elapsed % 3600) / 60)).padStart(2, "0");
  const seconds = String(elapsed % 60).padStart(2, "0");
  const timer = `${hours}:${minutes}:${seconds}`;
  const statusInfo = STATUS_META[previewStatus];

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-indigo-500 selection:text-white overflow-x-clip">
      {/* Initial Hydration Loading Bar */}
      <div
        aria-hidden="true"
        className={`fixed top-0 left-0 right-0 z-[60] h-0.5 pointer-events-none transition-opacity duration-300 ${
          isLoading ? "opacity-100" : "opacity-0"
        }`}
      >
        <div className="h-full w-full bg-gradient-to-r from-indigo-500 via-blue-400 to-indigo-500 animate-pulse" />
      </div>

      {/* Background Glow Overlay */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[500px] bg-indigo-600/15 blur-[120px] rounded-full" />
        <div className="absolute top-1/3 left-1/4 w-[500px] h-[500px] bg-blue-600/10 blur-[150px] rounded-full" />
      </div>

      {/* Navigation */}
      <header className="sticky top-0 z-50 backdrop-blur-xl bg-slate-950/80 border-b border-slate-800/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 rounded-xl bg-gradient-to-tr from-indigo-600 to-blue-500 p-1.5 shadow-lg shadow-indigo-500/20">
              <svg viewBox="0 0 100 100" fill="none" className="w-full h-full">
                <path
                  d="M15 50 L35 75 L60 30"
                  stroke="white"
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M45 50 L65 75 L90 30"
                  stroke="#93c5fd"
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <span className="text-lg sm:text-xl font-bold tracking-tight text-white font-mono truncate">
              Work<span className="text-indigo-400">Composer</span>
            </span>
          </div>

          <nav className="hidden lg:flex items-center gap-7 xl:gap-8 text-sm font-medium text-slate-400">
            <a href="#features" className="hover:text-white transition-colors">
              Features
            </a>
            <a href="#privacy" className="hover:text-white transition-colors">
              Privacy
            </a>
            <a href="#download" className="hover:text-white transition-colors">
              Download
            </a>
            <ResourcesMenu />
            <Link href="/docs" className="hover:text-white transition-colors">
              Docs
            </Link>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden p-2 rounded-lg border border-slate-800 bg-slate-900/80 text-slate-300 hover:text-white transition cursor-pointer shrink-0"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? (
                <X className="w-4 h-4" />
              ) : (
                <Menu className="w-4 h-4" />
              )}
            </button>

            <Link
              href="/docs"
              className="hidden sm:inline-flex lg:hidden px-3 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-900 text-sm font-medium whitespace-nowrap shrink-0 transition"
            >
              Docs
            </Link>

            <Link
              href="/authenticate/login"
              className="px-2.5 sm:px-4 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-900 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition"
            >
              Sign in
            </Link>

            <Link
              href="/authenticate/signup"
              className="px-3 sm:px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition shadow-md shadow-indigo-600/20"
            >
              Sign up
            </Link>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-800/70 bg-slate-950/95 px-4 sm:px-6 py-4 space-y-3">
            <div className="flex flex-col space-y-2 text-sm font-medium text-slate-300">
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg hover:bg-slate-900 hover:text-white transition"
              >
                Features
              </a>
              <a
                href="#privacy"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg hover:bg-slate-900 hover:text-white transition"
              >
                Privacy
              </a>
              <a
                href="#download"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg hover:bg-slate-900 hover:text-white transition"
              >
                Download
              </a>
              <Link
                href="/docs"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg hover:bg-slate-900 hover:text-white transition"
              >
                Docs
              </Link>
              <Link
                href="/developer-api/docs/api-quickstart"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg hover:bg-slate-900 hover:text-white transition"
              >
                Developer API
              </Link>
            </div>
            <MobileResourcesAccordion onNavigate={() => setMobileMenuOpen(false)} />
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="relative z-10 pt-14 sm:pt-20 pb-20 sm:pb-24 border-b border-slate-800/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6 min-w-0">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-950/80 border border-indigo-800/50 text-indigo-300 text-xs font-semibold tracking-wide uppercase">
                <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
                DESKTOP AGENT + CLOUD WORKSPACE
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-tight">
                Automatic time tracking for{" "}
                <span className="bg-gradient-to-r from-indigo-400 to-blue-400 bg-clip-text text-transparent">
                  smarter teams.
                </span>
              </h1>

              <p className="text-lg text-slate-400 max-w-xl leading-relaxed">
                WorkComposer pairs an Electron desktop tracker and always-on-top
                Floating Bar with timezone-accurate team reports, optional
                blurred screenshots, and zero-extension app &amp; web monitoring.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <a
                  href={DESKTOP_DOWNLOAD_URL}
                  download
                  className="px-6 py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition shadow-xl shadow-indigo-600/25 flex items-center gap-2.5"
                >
                  <Download className="w-4 h-4" />
                  Download for Windows
                </a>

                <a
                  href="#features"
                  className="px-6 py-3.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white text-sm font-semibold transition"
                >
                  See how it works
                </a>
              </div>

              <p className="text-xs text-slate-500 pt-1">
                Start your 7-day free trial — no credit card required · Windows
                10/11 v1.0.0 (178.5 MB)
              </p>
            </div>

            {/* Interactive Desktop + Floating Bar Preview */}
            <div className="lg:col-span-6 reveal min-w-0">
              <div className="relative rounded-2xl border border-slate-800 bg-slate-900/90 shadow-2xl backdrop-blur-xl overflow-hidden p-6 space-y-5">
                {isLoading && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 z-20 p-6 space-y-5 bg-slate-900/95 pointer-events-none animate-pulse"
                  >
                    <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                      <div className="h-3.5 w-36 rounded bg-slate-800" />
                      <div className="h-5 w-20 rounded-full bg-slate-800" />
                    </div>
                    <div className="h-10 w-full rounded-xl bg-slate-800/80" />
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div className="h-16 rounded-xl bg-slate-800/70" />
                      <div className="h-16 rounded-xl bg-slate-800/70" />
                    </div>
                    <div className="h-24 rounded-xl bg-slate-800/80" />
                  </div>
                )}

                <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-4">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-rose-500/80" />
                    <span className="w-3 h-3 rounded-full bg-amber-500/80" />
                    <span className="w-3 h-3 rounded-full bg-emerald-500/80" />
                    <span className="ml-2 text-xs text-slate-400 font-mono">
                      WorkComposer Desktop
                    </span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusInfo.pillClass}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${statusInfo.dotClass}`} />
                    {statusInfo.label}
                  </span>
                </div>

                {/* Mode Switcher & Active Task */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="block text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                        Active Task
                      </span>
                      <span className="text-sm font-semibold text-white">
                        Release v1.0 · Dashboard Telemetry Audit
                      </span>
                    </div>

                    <div
                      className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-1"
                      role="group"
                      aria-label="Tracking mode preview"
                    >
                      {TRACKING_MODES.map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setPreviewMode(mode)}
                          className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                            previewMode === mode
                              ? "bg-indigo-600 text-white shadow-sm"
                              : "text-slate-400 hover:text-white"
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="text-xs text-slate-400">
                    {TRACKING_MODE_DESCRIPTIONS[previewMode]}
                  </p>
                </div>

                {/* Organization vs User Working Timezone Row */}
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800/90 flex items-center justify-between">
                    <div>
                      <span className="block text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                        Organization TZ
                      </span>
                      <span className="text-xs font-medium text-slate-200">
                        Europe/London
                      </span>
                    </div>
                    <span className="text-sm font-mono font-semibold text-indigo-300">
                      {zoneClocks.org}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800/90 flex items-center justify-between">
                    <div>
                      <span className="block text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                        Your Working TZ
                      </span>
                      <span className="text-xs font-medium text-slate-200">
                        Asia/Kolkata
                      </span>
                    </div>
                    <span className="text-sm font-mono font-semibold text-emerald-300">
                      {zoneClocks.user}
                    </span>
                  </div>
                </div>

                {/* Embedded Floating Tracking Bar Preview */}
                <div className="p-4 rounded-xl bg-slate-950 border border-indigo-900/50 space-y-3 shadow-inner">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${statusInfo.dotClass}`}
                      />
                      <div>
                        <span className="block text-2xl font-mono font-bold text-white tracking-wider">
                          {timer}
                        </span>
                        <span className={`text-xs font-medium ${statusInfo.textClass}`}>
                          {previewMode} Mode · {statusInfo.label}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewStatus((s) =>
                            s === "working" ? "break" : "working",
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900 hover:border-slate-700 text-xs font-semibold text-slate-200 transition cursor-pointer"
                      >
                        {previewStatus === "working" ? (
                          <>
                            <Coffee className="w-3.5 h-3.5 text-amber-400" />
                            Break
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5 text-emerald-400" />
                            Resume
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setPreviewStatus("stopped")}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-900/50 bg-rose-950/40 hover:bg-rose-950/70 text-xs font-semibold text-rose-300 transition cursor-pointer"
                      >
                        <Square className="w-3 h-3 fill-current" />
                        Stop
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-[11px] text-slate-400">
                    <span>Floating Bar · Always-on-top 410×42</span>
                    <span className="text-indigo-300">
                      Socket.io synced · Offline queue ready
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Architecture Capability Strip */}
      <section className="relative z-10 border-b border-slate-800/40 bg-slate-950/60 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {CAPABILITY_PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="p-5 rounded-xl bg-slate-900/50 border border-slate-800/80 flex items-start gap-3.5"
                >
                  <div className="w-10 h-10 shrink-0 rounded-lg bg-indigo-950/80 border border-indigo-800/50 flex items-center justify-center text-indigo-400">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-white">
                      {item.title}
                    </h2>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      {item.detail}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Features & Solutions Section */}
      <section id="features" className="relative z-10 py-20 sm:py-24 border-b border-slate-800/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-16">
          <div>
            <div className="max-w-2xl text-center mx-auto mb-16 reveal space-y-4">
              <span className="text-xs font-semibold text-indigo-400 tracking-wider uppercase bg-indigo-950/60 border border-indigo-800/40 px-3 py-1 rounded-full">
                CORE FEATURES
              </span>
              <h2 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight">
                Everything you need to manage your team.
              </h2>
              <p className="text-slate-400 leading-relaxed">
                Comprehensive time tracking, optional screenshots, attendance,
                and multi-timezone productivity analytics designed for modern
                teams.
              </p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 reveal">
              {FEATURE_CARDS.map((f) => {
                const Icon = f.icon;
                return (
                  <div
                    key={f.title}
                    className="p-8 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-indigo-500/50 hover:bg-slate-900/90 transition group"
                  >
                    <div className="w-12 h-12 rounded-xl bg-indigo-950/80 border border-indigo-800/50 flex items-center justify-center text-indigo-400 mb-6 group-hover:scale-110 transition-transform">
                      <Icon className="w-6 h-6" />
                    </div>
                    <h3 className="text-lg font-bold text-white mb-2">{f.title}</h3>
                    <p className="text-sm text-slate-400 leading-relaxed">
                      {f.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Built For Your Team / Solutions Sub-Grid */}
          <div className="pt-8 border-t border-slate-800/50 space-y-8 reveal">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <span className="text-xs font-semibold text-indigo-400 uppercase tracking-wider">
                  SOLUTIONS · BUILT FOR YOUR INDUSTRY
                </span>
                <h3 className="text-2xl font-extrabold text-white tracking-tight mt-1">
                  Adapts to remote, engineering, agency, and consulting teams.
                </h3>
              </div>
              <Link
                href="/docs"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-300 hover:text-indigo-200 transition"
              >
                Read workflow docs
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {SOLUTIONS_CARDS.map((solution) => (
                <div
                  key={solution.title}
                  className="p-6 rounded-2xl bg-slate-900/50 border border-slate-800/80 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2">
                    <h4 className="text-base font-bold text-white">
                      {solution.title}
                    </h4>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      {solution.desc}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {solution.highlights.map((tag) => (
                      <span
                        key={tag}
                        className="px-2.5 py-0.5 rounded-full bg-indigo-950/70 border border-indigo-800/40 text-[11px] font-medium text-indigo-300"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Privacy & Security Section */}
      <section
        id="privacy"
        className="relative z-10 py-20 sm:py-24 border-b border-slate-800/40 bg-slate-950/30"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6 reveal min-w-0">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-950/60 border border-emerald-800/40 text-emerald-300 text-xs font-semibold uppercase tracking-wider">
              <ShieldCheck className="w-3.5 h-3.5" />
              SECURITY &amp; TRANSPARENCY FIRST
            </div>

            <h2 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight leading-snug">
              Every rule is visible. Your workspace data stays encrypted.
            </h2>
            <p className="text-slate-400 leading-relaxed">
              WorkComposer keeps monitoring policies in plain view inside your
              workspace — backed by AES-256 hosted screenshot encryption,
              role-based 2FA, audit logs, and external S3/SFTP storage options.
            </p>

            <ul className="space-y-4 pt-2">
              {PRIVACY_BULLETS.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3 text-sm text-slate-300"
                >
                  <span className="p-1 rounded-md bg-indigo-950 border border-indigo-800/50 text-indigo-400 mt-0.5">
                    <Check className="w-3.5 h-3.5" strokeWidth={3} />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-6 reveal min-w-0">
            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 shadow-xl">
              {PRIVACY_ROWS.map((row) => (
                <div
                  key={row.label}
                  className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80 flex items-center justify-between gap-4"
                >
                  <div>
                    <span className="block text-sm font-semibold text-white">
                      {row.label}
                    </span>
                    <span className="text-xs text-slate-400">{row.detail}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="hidden sm:inline text-[11px] font-medium text-slate-400">
                      {row.badge}
                    </span>
                    <span
                      className={`w-10 h-6 rounded-full p-1 transition-colors ${
                        row.active ? "bg-indigo-600" : "bg-slate-800"
                      }`}
                    >
                      <span
                        className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                          row.active ? "translate-x-4" : "translate-x-0"
                        }`}
                      />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Integrations & Developer API Section */}
      <section className="relative z-10 py-20 sm:py-24 border-b border-slate-800/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-7 min-w-0 p-6 sm:p-8 rounded-2xl bg-slate-900/60 border border-slate-800 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-400">
                <Layers className="w-4 h-4" />
                INTEGRATIONS
              </div>
              <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">
                Connects to the tools your team already uses.
              </h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                Link project management, team messaging, HR directories, and
                cloud storage directly from Organization Settings without double
                entry.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              {INTEGRATION_GROUPS.map((group) => (
                <div
                  key={group.category}
                  className="p-4 rounded-xl bg-slate-950/70 border border-slate-800/90 space-y-3"
                >
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-indigo-300">
                    {group.category}
                  </span>
                  <div className="space-y-2.5">
                    {group.tools.map((tool) => (
                      <div
                        key={tool.name}
                        className="flex items-start justify-between gap-2"
                      >
                        <div>
                          <span className="block text-sm font-bold text-white">
                            {tool.name}
                          </span>
                          <span className="text-xs text-slate-400">
                            {tool.detail}
                          </span>
                        </div>
                        <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          {tool.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 min-w-0 p-6 sm:p-8 rounded-2xl bg-gradient-to-b from-indigo-950/50 to-slate-900 border border-indigo-900/40 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-300">
                <Code2 className="w-4 h-4" />
                DEVELOPER API · /api/v1
              </div>
              <h3 className="text-2xl font-extrabold text-white tracking-tight">
                Automate reporting with scoped API keys.
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Issue organization-scoped{" "}
                <code className="text-indigo-300 font-mono">wc_...</code> Bearer
                tokens under API Access, inspect live request audit logs, and
                export projects, users, and attendance programmatically.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 font-mono text-xs text-slate-300 space-y-1.5 overflow-x-auto">
              <div className="flex items-center gap-2 text-indigo-300">
                <KeyRound className="w-3.5 h-3.5 shrink-0" />
                <span>GET /api/v1/projects</span>
              </div>
              <div className="text-slate-400">
                Authorization: Bearer wc_&lt;64-hex&gt;
              </div>
            </div>

            <div>
              <Link
                href="/developer-api/docs/api-quickstart"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-950 hover:bg-slate-800 border border-indigo-500/40 text-sm font-semibold text-white transition"
              >
                Explore Developer API
                <ArrowRight className="w-4 h-4 text-indigo-400" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Download CTA Section */}
      <section id="download" className="relative z-10 py-20 sm:py-24">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center reveal">
          <div className="p-6 sm:p-10 md:p-12 rounded-3xl bg-gradient-to-b from-indigo-950/60 to-slate-900 border border-indigo-900/40 shadow-2xl space-y-6">
            <h2 className="text-3xl md:text-4xl font-extrabold text-white">
              Set it up in under two minutes.
            </h2>
            <p className="text-slate-400 max-w-xl mx-auto leading-relaxed">
              Install, sign in, and WorkComposer starts logging the moment you
              press start — or automatically, if your shift schedule says
              it&apos;s time.
            </p>

            <div className="pt-4 flex justify-center">
              <a
                href={DESKTOP_DOWNLOAD_URL}
                download
                className="px-8 py-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition shadow-xl shadow-indigo-600/30 flex items-center gap-4"
              >
                <Monitor className="w-6 h-6" />
                <div className="text-left">
                  <b className="block text-base leading-none">Windows</b>
                  <span className="text-xs text-indigo-200">
                    v1.0.0 · .exe · 64-bit
                  </span>
                </div>
              </a>
            </div>

            <p className="text-xs text-slate-500 pt-4">
              Windows 10/11 · 178.5 MB · macOS &amp; Linux coming soon
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-slate-800/60 py-14 bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="grid sm:grid-cols-2 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-5 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-indigo-600 to-blue-500 p-1.5">
                  <svg viewBox="0 0 100 100" fill="none" className="w-full h-full">
                    <path
                      d="M15 50 L35 75 L60 30"
                      stroke="white"
                      strokeWidth="14"
                      strokeLinecap="round"
                    />
                    <path
                      d="M45 50 L65 75 L90 30"
                      stroke="#93c5fd"
                      strokeWidth="14"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
                <span className="text-lg font-bold text-white font-mono">
                  Work<span className="text-indigo-400">Composer</span>
                </span>
              </div>
              <p className="text-sm text-slate-400 max-w-sm leading-relaxed">
                Automatic time tracking, optional blurred screenshots, and
                timezone-accurate team analytics built for transparent
                workspaces.
              </p>
            </div>

            <div className="lg:col-span-2 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Product
              </h3>
              <ul className="space-y-2.5 text-sm text-slate-400">
                <li>
                  <a href="#features" className="hover:text-white transition">
                    Features
                  </a>
                </li>
                <li>
                  <a href="#privacy" className="hover:text-white transition">
                    Privacy &amp; Security
                  </a>
                </li>
                <li>
                  <a href="#download" className="hover:text-white transition">
                    Download Windows
                  </a>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-3 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Resources &amp; Docs
              </h3>
              <ul className="space-y-2.5 text-sm text-slate-400">
                <li>
                  <Link href="/docs" className="hover:text-white transition">
                    User Docs
                  </Link>
                </li>
                <li>
                  <Link
                    href="/developer-api/docs/api-quickstart"
                    className="hover:text-white transition"
                  >
                    Developer API
                  </Link>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-2 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Account
              </h3>
              <ul className="space-y-2.5 text-sm text-slate-400">
                <li>
                  <Link
                    href="/authenticate/login"
                    className="hover:text-white transition"
                  >
                    Sign in
                  </Link>
                </li>
                <li>
                  <Link
                    href="/authenticate/signup"
                    className="hover:text-white transition"
                  >
                    Start Free Trial
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-8 border-t border-slate-800/60 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <span>© 2026 WorkComposer. All rights reserved.</span>
            <span>Windows 10/11 · v1.0.0 Desktop Agent</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
