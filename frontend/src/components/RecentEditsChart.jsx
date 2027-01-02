import React, { useMemo } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const parseUtc = (value) => Date.parse(value.endsWith("Z") ? value : `${value}Z`);

const formatTime = (time) => new Date(time).toLocaleTimeString("en-GB", { timeZone: "UTC", hour: "2-digit", minute: "2-digit" });

function EditDetails({ active, payload }) {
    if (!active || !payload?.length) return null;
    const { time, edits } = payload[0].payload;

    return (
        <div className="chart-tooltip">
            <strong>{formatTime(time)} UTC</strong>
            <div>Edits: {edits.toLocaleString()}</div>
        </div>
    );
}

function RecentEditsChart({ rows }) {
    const points = useMemo(() => rows.map((row) => ({ time: parseUtc(row.time_group), edits: row.revid })).sort((a, b) => a.time - b.time), [rows]);

    return (
        <ResponsiveContainer width="100%" height={340}>
            <LineChart data={points} margin={{ top: 10, right: 20, bottom: 0, left: 10 }}>
                <CartesianGrid stroke="#eee" vertical={false} />
                <XAxis dataKey="time" type="number" scale="time" domain={["dataMin", "dataMax"]} minTickGap={30} tickFormatter={formatTime} tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={(edits) => edits.toLocaleString()} tick={{ fontSize: 12 }} width={60} />
                <Tooltip content={<EditDetails />} />
                <Line dataKey="edits" stroke="#2563eb" strokeWidth={2} dot={points.length <= 60} isAnimationActive={false} />
            </LineChart>
        </ResponsiveContainer>
    );
}

export default RecentEditsChart;