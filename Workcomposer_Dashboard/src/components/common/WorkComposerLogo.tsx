import React from "react";

export type WorkComposerLogoSize = "xs" | "sm" | "md" | "lg";
export type WorkComposerLogoVariant = "dark" | "theme";

export interface WorkComposerLogoProps {
  size?: WorkComposerLogoSize;
  showText?: boolean;
  variant?: WorkComposerLogoVariant;
  className?: string;
  textClassName?: string;
}

const ICON_SIZE_CLASSES: Record<WorkComposerLogoSize, string> = {
  xs: "w-7 h-7 rounded-lg p-1",
  sm: "w-8 h-8 rounded-lg p-1.5",
  md: "w-8 h-8 sm:w-9 sm:h-9 rounded-xl p-1.5 shadow-lg shadow-indigo-500/20",
  lg: "w-11 h-11 rounded-xl p-2 shadow-lg shadow-indigo-500/20",
};

const TEXT_SIZE_CLASSES: Record<WorkComposerLogoSize, string> = {
  xs: "text-base",
  sm: "text-lg",
  md: "text-lg sm:text-xl",
  lg: "text-xl sm:text-2xl",
};

/**
 * Shared WorkComposer brand mark and monospace wordmark matching the home page header.
 */
export function WorkComposerLogo({
  size = "md",
  showText = true,
  variant = "dark",
  className = "",
  textClassName = "",
}: WorkComposerLogoProps) {
  const iconBoxClasses = ICON_SIZE_CLASSES[size];
  const wordmarkSizeClasses = TEXT_SIZE_CLASSES[size];
  const wordmarkColorClasses =
    variant === "theme" ? "text-gray-900 dark:text-white" : "text-white";
  const accentColorClasses =
    variant === "theme"
      ? "text-indigo-600 dark:text-indigo-400"
      : "text-indigo-400";

  return (
    <span
      className={`inline-flex items-center gap-2 sm:gap-3 min-w-0 ${className}`.trim()}
    >
      <span
        aria-hidden="true"
        className={`shrink-0 bg-gradient-to-tr from-indigo-600 to-blue-500 flex items-center justify-center ${iconBoxClasses}`}
      >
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
      </span>
      {showText && (
        <span
          className={`font-bold tracking-tight font-mono truncate ${wordmarkSizeClasses} ${wordmarkColorClasses} ${textClassName}`.trim()}
        >
          Work<span className={accentColorClasses}>Composer</span>
        </span>
      )}
    </span>
  );
}

export default WorkComposerLogo;
