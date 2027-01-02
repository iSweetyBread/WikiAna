import React, { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const COLORS = { user: "#2563eb", bot: "#d97706", temp: "#7c3aed" };

const parseUtc = (value) => Date.parse(/(Z|[+-]\d\d:?\d\d)$/.test(value) ? value : `${value}Z`);

const shift = (time, span, step) => {
    const date = new Date(time);
    if (span === "month") date.setUTCMonth(date.getUTCMonth() + step);
    else if (span === "year") date.setUTCFullYear(date.getUTCFullYear() + step);
    else {
        const size = { minute: 6e4, hour: 36e5, day: 864e5, week: 6048e5 }[span];
        return time + step * size;
    }
    return date.getTime();
};

const formatTime = (time, span) => {
    const options = { timeZone: "UTC", year: "numeric" };
    if (span !== "year") options.month = "short";
    if (["day", "week", "hour", "minute"].includes(span)) options.day = "numeric";
    if (["hour", "minute"].includes(span)) Object.assign(options, { hour: "2-digit", minute: "2-digit" });
    return new Date(time).toLocaleString("en-GB", options);
};

function buildChartData(rows, span) {
    const series = new Map();
    const counts = new Map();

    rows.forEach((row) => {
        const key = [row.usertype, row.edit_type].filter(Boolean).join(" ") || "all";
        series.set(key, { key, usertype: row.usertype, editType: row.edit_type });
        const time = parseUtc(row.time_group);
        if (!counts.has(time)) counts.set(time, {});
        counts.get(time)[key] = row.revid;
    });

    const times = [...counts.keys()].sort((a, b) => a - b);
    const all = new Set(times);
    times.slice(1).forEach((next, i) => {
        const after = shift(times[i], span, 1);
        const before = shift(next, span, -1);
        if (after < next) all.add(after);
        if (before > times[i]) all.add(before);
    });

    const zeros = Object.fromEntries([...series.keys()].map((key) => [key, 0]));
    const points = [...all].sort((a, b) => a - b).map((time) => ({ time, ...zeros, ...counts.get(time) }));

    return { points, series: [...series.values()].sort((a, b) => a.key.localeCompare(b.key)) };
}

const style = ({ usertype, editType }) => ({
    color: COLORS[usertype] ?? "#263445",
    dash: editType === "minor" ? "6 4" : undefined,
});

function PointDetails({ active, payload, span, series }) {
    if (!active || !payload?.length) return null;
    const point = payload[0].payload;
    const shown = series.filter((item) => payload.some((entry) => entry.dataKey === item.key));
    const hasUser = shown.some((item) => item.usertype);
    const hasType = shown.some((item) => item.editType);

    return (
        <div className="chart-tooltip">
            <strong>{span === "week" ? "Week of " : ""}{formatTime(point.time, span)} UTC</strong>
            <table>
                <thead>
                    <tr>{hasUser && <th>User type</th>}{hasType && <th>Edit type</th>}<th>Edits</th></tr>
                </thead>
                <tbody>
                    {shown.map((item) => (
                        <tr key={item.key} style={{ color: style(item).color }}>
                            {hasUser && <td>{item.usertype}</td>}
                            {hasType && <td>{item.editType}</td>}
                            <td>{point[item.key].toLocaleString()}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function TimeSeriesChart({ rows, timeSpan }) {
    const [hidden, setHidden] = useState([]);
    const { points, series } = useMemo(() => buildChartData(rows, timeSpan), [rows, timeSpan]);

    const toggleLine = (key) =>
        setHidden((prev) => (prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]));

    return (
        <div className="timeseries-chart">
            <div className="chart-legend" aria-label="Show or hide lines">
                {series.map((item) => (
                    <button type="button" key={item.key} aria-pressed={!hidden.includes(item.key)} onClick={() => toggleLine(item.key)}>
                        <span style={{ borderTop: `3px ${style(item).dash ? "dashed" : "solid"} ${style(item).color}` }} />
                        {item.key === "all" ? "all edits" : item.key}
                    </button>
                ))}
            </div>

            <ResponsiveContainer width="100%" height={360}>
                <LineChart data={points} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
                    <CartesianGrid stroke="#eee" vertical={false} />
                    <XAxis dataKey="time" type="number" scale="time" domain={["dataMin", "dataMax"]} minTickGap={30} tickFormatter={(time) => formatTime(time, timeSpan)} tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip content={<PointDetails span={timeSpan} series={series} />} />
                    {series.map((item) => (
                        <Line key={item.key} dataKey={item.key} hide={hidden.includes(item.key)} stroke={style(item).color} strokeDasharray={style(item).dash} strokeWidth={2} dot={points.length <= 60} isAnimationActive={false} />
                    ))}
                </LineChart>
            </ResponsiveContainer>
        </div>
    );
}

export default TimeSeriesChart;