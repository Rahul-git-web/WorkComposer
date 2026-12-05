import type { ReactNode } from "react";

type Props = {
    title: string;
    children: ReactNode;
    configure?: boolean;
    onConfigure?: () => void;
};

export default function GroupRow({
    title,
    children,
    configure = false,
    onConfigure,
}: Props) {
    return (
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(180px,230px)_minmax(0,1fr)_auto] xl:items-center xl:gap-6">

            {/* Left */}
            <div className="min-w-0">
                <h4 className="text-base font-medium text-gray-900 dark:text-white">
                    {title}
                </h4>
            </div>

            {/* Middle */}
            <div className="flex min-w-0 items-center">
                {children}
            </div>

            {/* Right */}
            <div className="flex min-w-0 justify-start xl:justify-end">
                {configure && (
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