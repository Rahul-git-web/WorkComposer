"use client";

import {
    Cell,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
} from "recharts";
import { useTheme } from "@/context/ThemeContext";

type Props = {
    data: {
        name: string;
        value: number;
        color: string;
    }[];
};

const AppUsageChart = ({
    data,
}: Props) => {
    const { effectiveTheme } = useTheme();
    const isDark = effectiveTheme === "dark";

    const formatDuration = (seconds: number) => {
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const remainingSeconds = seconds % 60;

        if (hours > 0) return `${hours}h ${minutes}m`;
        if (minutes > 0) return `${minutes}m ${remainingSeconds}s`;
        return `${remainingSeconds}s`;
    };

    return (
        <div className="w-[82px] h-[82px] shrink-0">
            <ResponsiveContainer
                width="100%" height="100%">
                <PieChart>
                    <Tooltip
                        formatter={(value, _name, item) => [
                            formatDuration(Number(value)),
                            item.payload.name,
                        ]}
                        allowEscapeViewBox={{ x: true, y: true }}
                        wrapperStyle={{
                            zIndex: 40,
                            pointerEvents: "none",
                        }}
                        contentStyle={{
                            fontSize: "11px",
                            padding: "6px 10px",
                            borderRadius: "8px",
                            backgroundColor: isDark ? "#0F172A" : "#FFFFFF",
                            borderColor: isDark ? "#22324D" : "#E5E7EB",
                            color: isDark ? "#F8FAFC" : "#0F172A",
                        }}
                        labelStyle={{
                            fontSize: "11px",
                            fontWeight: 600,
                            color: isDark ? "#94A3B8" : "#475569",
                        }}
                        itemStyle={{
                            fontSize: "11px",
                            color: isDark ? "#F8FAFC" : "#0F172A",
                        }}
                    />

                    <Pie
                        data={data}
                        innerRadius={22}
                        outerRadius={37}
                        dataKey="value"
                        paddingAngle={2}
                    >
                        {data.map((item, index) => (
                            <Cell
                                key={index}
                                fill={item.color || "#36A2EB"}
                            />
                        ))}
                    </Pie>

                </PieChart>
            </ResponsiveContainer>
        </div>
    );
}

export default AppUsageChart
