import React, { useMemo, useState } from "react";
import { Bar, Brush, CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const formatPeriod = (value, span) => {
    const date = new Date(value.endsWith("Z") ? value : `${value}Z`);
    const options = { timeZone: "UTC", year: "numeric" };
    if (span !== "year") options.month = "short";
    if (!["month", "year"].includes(span)) options.day = "numeric";
    if (["hour", "minute"].includes(span)) Object.assign(options, { hour: "2-digit", minute: "2-digit" });
    return date.toLocaleString(undefined, options);
};

const format = (number) => number == null ? "–" : number.toLocaleString(undefined, { maximumSignificantDigits: 4 });

function groupByPeriod(rows) {
    const periods = new Map();
    rows.forEach(({ time_group, usertype, rel_delta }) => {
        const period = periods.get(time_group) ?? { period: time_group, added: 0, removed: 0, net: 0, edits: 0, users: {} };
        const delta = rel_delta ?? 0;
        if (delta > 0) period.added += delta;
        else period.removed += delta;
        period.net += delta;
        period.edits += 1;
        period.users[usertype] = (period.users[usertype] ?? 0) + 1;
        periods.set(time_group, period);
    });
    return [...periods.values()].sort((a, b) => a.period.localeCompare(b.period));
}

function PeriodDetails({ active, payload, span }) {
    if (!active || !payload?.length) return null;
    const { period, added, removed, net, edits, users } = payload[0].payload;

    return (
        <div className="chart-tooltip">
            <strong>{span === "week" ? "Week of " : ""}{formatPeriod(period, span)} UTC</strong>
            <div>Added: +{added.toLocaleString()} bytes</div>
            <div>Removed: {removed.toLocaleString()} bytes</div>
            <div>Net change: {net.toLocaleString()} bytes</div>
            <div>Total changed: {(added - removed).toLocaleString()} bytes</div>
            <div>Edits: {edits} ({Object.entries(users).map(([type, count]) => `${count} ${type}`).join(", ")})</div>
        </div>
    );
}

function Averages({ averages, timeSpan }) {
    const groups = ["", ...["user", "temp", "anon", "bot"].filter((type) => `average_${type}_rel_delta` in averages)];

    return (
        <div className="table-scroll">
            <table>
                <thead>
                    <tr>
                        <th>Average bytes</th><th>Net per edit</th><th>Changed per edit</th>
                        <th>Net per {timeSpan}</th><th>Changed per {timeSpan}</th>
                    </tr>
                </thead>
                <tbody>
                    {groups.map((group) => {
                        const prefix = group ? `average_${group}` : "average";
                        return (
                            <tr key={prefix}>
                                <th scope="row">{group || "all edits"}</th>
                                <td>{format(averages[`${prefix}_rel_delta`])}</td>
                                <td>{format(averages[`${prefix}_abs_delta`])}</td>
                                <td>{format(averages[`${prefix}_rel_delta_per_${timeSpan}`])}</td>
                                <td>{format(averages[`${prefix}_abs_delta_per_${timeSpan}`])}</td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}

function EditSizeDeltaChart({ data, timeSpan }) {
    const [usertype, setUsertype] = useState("all");
    const rows = data.final_dataframe;
    const usertypes = useMemo(() => [...new Set(rows.map((row) => row.usertype))].sort(), [rows]);
    const selected = usertypes.includes(usertype) ? usertype : "all";
    const periods = useMemo(() => groupByPeriod(selected === "all" ? rows : rows.filter((row) => row.usertype === selected)), [rows, selected]);

    return (
        <>
            <label className="choice">
                Show edits by
                <select value={selected} onChange={(e) => setUsertype(e.target.value)}>
                    {["all", ...usertypes].map((type) => <option key={type} value={type}>{type}</option>)}
                </select>
            </label>

            <ResponsiveContainer width="100%" height={380}>
                <ComposedChart data={periods} stackOffset="sign" margin={{ top: 15, right: 20, bottom: 0, left: 10 }}>
                    <CartesianGrid stroke="#eee" vertical={false} />
                    <XAxis dataKey="period" tickFormatter={(value) => formatPeriod(value, timeSpan)} minTickGap={30} tick={{ fontSize: 12 }} />
                    <YAxis tickFormatter={(value) => value.toLocaleString()} tick={{ fontSize: 12 }} width={70} />
                    <Tooltip content={<PeriodDetails span={timeSpan} />} />
                    <Legend verticalAlign="top" />
                    <ReferenceLine y={0} stroke="#999" />
                    <Bar dataKey="added" name="Added" stackId="delta" fill="#16a34a" isAnimationActive={false} />
                    <Bar dataKey="removed" name="Removed" stackId="delta" fill="#dc2626" isAnimationActive={false} />
                    <Line dataKey="net" name="Net change" stroke="#263445" strokeWidth={0} legendType="circle" isAnimationActive={false}
                        dot={{ r: 3, fill: "#263445", stroke: "#263445" }} />
                    {periods.length > 40 && (
                        <Brush dataKey="period" height={28} tickFormatter={(value) => formatPeriod(value, timeSpan)} />
                    )}
                </ComposedChart>
            </ResponsiveContainer>

            <div className="timeseries-summary">
                <p>Entries analysed: <strong>{data.entry_amount.toLocaleString()}</strong></p>
                {data.dataframe_averages && <Averages averages={data.dataframe_averages} timeSpan={timeSpan} />}
            </div>
        </>
    );
}

export default EditSizeDeltaChart;