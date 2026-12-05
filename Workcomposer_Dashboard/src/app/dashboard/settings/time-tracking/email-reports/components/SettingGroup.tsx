import type { ReactNode } from "react";

type Props = {
    children: ReactNode;
};

export default function SettingGroup({ children }: Props) {
    return (
        <div className="border-b border-gray-200 dark:border-gray-800 px-4 py-0 sm:px-6">
            <div className="ml-2 border-l-4 border-indigo-200 dark:border-indigo-800 py-5 pl-4 sm:ml-6 sm:pl-6">
                <div className="space-y-8">
                    {children}
                </div>
            </div>
        </div>
    );
}