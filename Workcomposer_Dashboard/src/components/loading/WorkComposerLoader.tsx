import React from "react";
import WorkComposerLogo from "@/components/common/WorkComposerLogo";

export type WorkComposerLoaderVariant = "inline" | "card" | "overlay" | "fullscreen";
export type WorkComposerLoaderSize = "sm" | "md" | "lg";

export interface WorkComposerLoaderProps {
  variant?: WorkComposerLoaderVariant | undefined;
  size?: WorkComposerLoaderSize | undefined;
  label?: string | undefined;
  subLabel?: string | undefined;
  className?: string | undefined;
  showLogo?: boolean | undefined;
}

function BrandOrbitalMark({ size = "md" }: { size: WorkComposerLoaderSize }) {
  const outerClass =
    size === "sm"
      ? "h-12 w-12"
      : size === "lg"
      ? "h-[68px] w-[68px]"
      : "h-14 w-14";

  const logoSize = size === "lg" ? "lg" : size === "sm" ? "xs" : "sm";

  return (
    <div className={`relative flex items-center justify-center ${outerClass}`}>
      <div
        aria-hidden="true"
        className="absolute inset-0 rounded-2xl border-2 border-indigo-200/80 dark:border-indigo-500/20"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 rounded-full border-2 border-transparent border-t-indigo-600 border-r-blue-500 dark:border-t-indigo-400 dark:border-r-blue-400 animate-spin motion-reduce:animate-none"
      />
      <WorkComposerLogo size={logoSize} showText={false} variant="theme" />
    </div>
  );
}

/**
 * Unified WorkComposer brand-matched loader for inline, card, overlay, and fullscreen states.
 */
export function WorkComposerLoader({
  variant = "card",
  size = "md",
  label = "Loading workspace...",
  subLabel,
  className = "",
  showLogo,
}: WorkComposerLoaderProps) {
  const useLogo = showLogo ?? variant !== "inline";

  if (variant === "inline") {
    const ringSize =
      size === "sm"
        ? "h-4 w-4 border-2"
        : size === "lg"
        ? "h-7 w-7 border-[3px]"
        : "h-5 w-5 border-2";

    return (
      <div
        role="status"
        aria-live="polite"
        className={`flex items-center justify-center gap-2.5 text-center ${className}`.trim()}
      >
        {useLogo ? (
          <BrandOrbitalMark size="sm" />
        ) : (
          <span
            aria-hidden="true"
            className={`inline-block shrink-0 animate-spin motion-reduce:animate-none rounded-full border-indigo-600 border-t-transparent dark:border-indigo-400 dark:border-t-transparent ${ringSize}`}
          />
        )}
        {label ? (
          <span className="text-sm font-medium text-gray-600 dark:text-slate-300">
            {label}
          </span>
        ) : null}
      </div>
    );
  }

  const content = (
    <div className="flex flex-col items-center justify-center">
      {useLogo ? (
        <BrandOrbitalMark size={variant === "fullscreen" ? "lg" : size} />
      ) : (
        <div
          aria-hidden="true"
          className="h-9 w-9 animate-spin motion-reduce:animate-none rounded-full border-[3px] border-indigo-600 border-t-transparent dark:border-indigo-400 dark:border-t-transparent"
        />
      )}

      {label ? (
        <p className="mt-4 text-sm font-semibold text-gray-800 dark:text-slate-100">
          {label}
        </p>
      ) : null}

      {subLabel ? (
        <p className="mt-1 text-xs text-gray-500 dark:text-slate-400">
          {subLabel}
        </p>
      ) : null}
    </div>
  );

  if (variant === "fullscreen") {
    return (
      <div
        role="status"
        aria-live="polite"
        className={`flex min-h-screen w-full items-center justify-center bg-[var(--canvas-bg,#f8fafc)] px-4 text-center transition-colors duration-200 dark:bg-[#090F1D] ${className}`.trim()}
      >
        {content}
      </div>
    );
  }

  if (variant === "overlay") {
    return (
      <div
        role="status"
        aria-live="polite"
        className={`absolute inset-0 z-20 flex items-center justify-center rounded-xl bg-white/80 px-6 py-8 text-center backdrop-blur-[2px] transition-colors duration-200 dark:bg-[#090F1D]/80 ${className}`.trim()}
      >
        {content}
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex min-h-[260px] w-full items-center justify-center rounded-2xl border border-[var(--surface-border,#e2e8f0)] bg-[var(--surface-bg,#ffffff)] px-6 py-8 text-center transition-colors duration-200 dark:border-[#22324D] dark:bg-[#0F172A] ${className}`.trim()}
    >
      {content}
    </div>
  );
}

export default WorkComposerLoader;
