import type { ReactNode } from "react";

type Props = {
    children: ReactNode;
};

export default function ExpandableSetting({
    children,
}: Props) {
    return (
        <div className="border-b border-gray-200 dark:border-[#22324D] px-4 py-5 sm:px-6 lg:px-10 lg:py-6">
            <div className="ml-2 border-l-2 border-gray-200 dark:border-[#22324D] pl-4 sm:ml-6 sm:pl-6">
                {children}
            </div>
        </div>

        
    );
}