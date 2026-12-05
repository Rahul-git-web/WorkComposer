import type { ReactNode } from "react";

type Props = {
    title: string;
    description?: string;
    children: ReactNode;
    border?: boolean;
    showConfigure?: boolean;
    onConfigure?: () => void;
};

export default function SettingRow({
    title,
    description,
    children,
    border = true,
    showConfigure = false,
    onConfigure,
}: Props) {
    return (
        <div
            className={`flex flex-col gap-4 px-4 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-10 lg:py-6 ${border ? "border-b border-gray-200 dark:border-gray-800" : ""
                }`}
        >
            {/* Left */}
            <div className="min-w-0 flex-1 lg:pr-8">
                <h3 className="text-md font-medium text-gray-900 dark:text-white">
                    {title}
                </h3>

                {description && (
                    <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                        {description}
                    </p>
                )}
            </div>

            {/* Right */}
            <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-4 lg:w-auto lg:min-w-[320px] lg:flex-nowrap">
                <div className="flex min-w-0 flex-1 items-center lg:flex-initial">
                    {children}
                </div>

                {showConfigure && (
                    <button
                        type="button"
                        onClick={onConfigure}
                        className="shrink-0 whitespace-nowrap text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                        Configure per user
                    </button>
                )}
            </div>
        </div>
    );
}