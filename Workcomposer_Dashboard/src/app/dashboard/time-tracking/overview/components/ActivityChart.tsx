"use client";

import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Cell,
} from "recharts";
import { useTheme } from "@/context/ThemeContext";

type Props = {
    data: {
        time: string;
        value: number;
        color?: string;
    }[];
};

function ActivityTooltipContent({
    active,
    payload,
    label,
}: {
    active?: boolean;
    payload?: Array<{ value?: number; payload?: { value?: number } }>;
    label?: string | number;
}) {
    if (!active || !payload?.length) return null;

    const rawValue = payload[0]?.value ?? payload[0]?.payload?.value ?? 0;
    const numericValue = Number(rawValue);
    const displayValue = Number.isFinite(numericValue) ? numericValue : 0;
    const dotColor =
        displayValue < 40 ? "#EF4444" : displayValue < 70 ? "#F59E0B" : "#22C55E";

    return (
        <div className="rounded-lg border border-gray-200 dark:border-[#22324D] bg-white dark:bg-[#0F172A] px-2.5 py-1.5 shadow-lg text-[11px] whitespace-nowrap">
            {label !== undefined && label !== "" && (
                <p className="font-semibold text-slate-900 dark:text-white mb-0.5">
                    {label}
                </p>
            )}
            <div className="flex items-center gap-1.5">
                <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: dotColor }}
                />
                <span className="text-slate-600 dark:text-slate-300">Activity :</span>
                <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                    {displayValue}%
                </span>
            </div>
        </div>
    );
}

export default function ActivityChart({
    data,
}: Props) {
    const { effectiveTheme } = useTheme();
    const isDark = effectiveTheme === "dark";

    return (
        <div className="h-52 sm:h-64 lg:h-full w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
                <BarChart
                    data={data}
                    barCategoryGap="0%"
                >

                    <CartesianGrid
                        stroke={isDark ? "#22324D" : "#E5E7EB"}
                        strokeDasharray="2 2"
                        vertical={false}
                    />

                    <YAxis
                        domain={[0, 100]}
                        ticks={[0, 100]}
                        tick={{ fontSize: 11, fill: isDark ? "#94A3B8" : "#64748B" }}
                        tickFormatter={(value) => `${value}%`}
                        axisLine={false}
                        tickLine={false}
                        width={28}
                    />

                    <XAxis
                        dataKey="time"
                        interval="preserveStartEnd"
                        minTickGap={20}
                        tick={{ fontSize: 11, fill: isDark ? "#94A3B8" : "#64748B" }}
                        axisLine={false}
                        tickLine={false}
                    />

                    <Tooltip
                        content={<ActivityTooltipContent />}
                        allowEscapeViewBox={{ x: false, y: true }}
                        wrapperStyle={{
                            zIndex: 40,
                            pointerEvents: "none",
                        }}
                        cursor={{
                            fill: isDark ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.05)",
                        }}
                    />

                    <Bar
                        dataKey="value"
                        maxBarSize={6}
                        radius={[2, 2, 0, 0]}
                    >
                        {data.map((entry, index) => (
                            <Cell
                                key={index}
                                fill={entry.color ?? "#3B82F6"}
                            />
                        ))}
                    </Bar>
                </BarChart>
            </ResponsiveContainer>
        </div>
    );
}