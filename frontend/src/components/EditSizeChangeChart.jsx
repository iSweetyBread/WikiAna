import React, { useMemo } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const parseUtc = (value) => Date.parse(value.endsWith("Z") ? value : `${value}Z`);

const formatDate = (time) => new Date(time).toLocaleDateString("en-GB", { timeZone: "UTC", year: "numeric", month: "short", day: "numeric" });

function SizeDetails({ active, payload }) {
    if (!active || !payload?.length) return null;
    const { time, size } = payload[0].payload;

    return (
        <div className="chart-tooltip">
            <strong>{new Date(time).toLocaleString("en-GB", { timeZone: "UTC" })} UTC</strong>
            <div>Article size: {size.toLocaleString()} bytes</div>
        </div>
    );
}

function EditSizeChangeChart({ rows }) {
    const points = useMemo(() => rows.map((row) => ({ time: parseUtc(row.timestamp), size: row.size })).sort((a, b) => a.time - b.time), [rows]);

    return (
        <ResponsiveContainer width="100%" height={340}>
            <LineChart data={points} margin={{ top: 10, right: 20, bottom: 0, left: 10 }}>
                <CartesianGrid stroke="#eee" vertical={false} />
                <XAxis dataKey="time" type="number" scale="time" domain={["dataMin", "dataMax"]} minTickGap={30} tickFormatter={formatDate} tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={(size) => size.toLocaleString()} tick={{ fontSize: 12 }} width={70} />
                <Tooltip content={<SizeDetails />} />
                <Line dataKey="size" stroke="#2563eb" strokeWidth={2} dot={points.length <= 60} isAnimationActive={false} />
            </LineChart>
        </ResponsiveContainer>
    );
}

export default EditSizeChangeChart;