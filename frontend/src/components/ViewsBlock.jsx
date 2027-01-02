import React, { useEffect, useState } from "react";
import CalendarHeatmap from "react-calendar-heatmap";
import "react-calendar-heatmap/dist/styles.css";
import "./InfoBlock.css";
import "./ViewsBlock.css";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";
const isValidDays = (n) => Number.isInteger(n) && n >= 1 && n <= 60;

const parseDate = (text) => {
    const [year, month, day] = text.split("-").map(Number);
    return new Date(year, month - 1, day);
};

const formatNumber = (n) => new Intl.NumberFormat().format(n);
const describe = (value) => `${value.date.toLocaleDateString()}: ${value.count === null ? "0 views" : `${formatNumber(value.count)} views`}`;

function Heatmap({ pageviews }) {
    const [selected, setSelected] = useState(null);

    const values = Object.entries(pageviews).sort(([a], [b]) => a.localeCompare(b)).map(([date, count]) => ({ date: parseDate(date), count }));
    if (values.length === 0) return <p className="empty-state">No view data for this period.</p>;

    const counts = values.map((v) => v.count).filter((c) => c !== null);
    const min = Math.min(...counts);
    const max = Math.max(...counts);

    const classForValue = (value) => {
        if (!value) return "color-empty";
        const level = max === min ? 3 : 1 + Math.round(((value.count - min) / (max - min)) * 4);
        return `views-${level}`;
    };

    const first = values[0].date;
    const last = values[values.length - 1].date;
    const startDate = new Date(first.getFullYear(), first.getMonth(), first.getDate() - 1);
    const weeks = Math.ceil((values.length + first.getDay()) / 7);

    return (
        <>
            <div className="heatmap" style={{ maxWidth: weeks * 36 + 50 }}>
                <CalendarHeatmap startDate={startDate} endDate={last} values={values} classForValue={classForValue} titleForValue={(value) => (value ? describe(value) : "")} onClick={(value) => setSelected(value ?? null)} showWeekdayLabels/>
            </div>

            {counts.length > 0 && (
                <div className="heatmap-legend">
                    <span>{formatNumber(min)}</span>
                    {[1, 2, 3, 4, 5].map((level) => <i key={level} className={`views-${level}`} />)}
                    <span>{formatNumber(max)} views</span>
                </div>
            )}

            <p className="value">{selected ? describe(selected) : "Select a day to see its views."}</p>
        </>
    );
}

function Views({ title }) {
    const [input, setInput] = useState("10");
    const [days, setDays] = useState(10);
    const [result, setResult] = useState({ days: null, pageviews: null, error: "" });

    useEffect(() => {
        const next = Number(input);
        if (!isValidDays(next)) return;
        const timeout = setTimeout(() => setDays(next), 600);
        return () => clearTimeout(timeout);
    }, [input]);

    useEffect(() => {
        const controller = new AbortController();
        setResult({ days: null, pageviews: null, error: "" });

        async function fetchViews() {
            try {
                const response = await fetch(
                    `${API_URL}/article/${encodeURIComponent(title)}/views/?pvipdays=${days}`,
                    { signal: controller.signal }
                );
                if (!response.ok) throw new Error("Could not fetch page views");

                const data = await response.json();
                if (!data?.pageviews) throw new Error("No view data in the response");

                setResult({ days, pageviews: data.pageviews, error: "" });
            } catch (err) {
                if (err.name !== "AbortError") setResult({ days, pageviews: null, error: err.message });
            }
        }

        fetchViews();
        return () => controller.abort();
    }, [title, days]);

    return (
        <div className="article-card views-block">
            <label className="days-field">
                Number of days (1–60)
                <input type="number" min="1" max="60" value={input} onChange={(e) => setInput(e.target.value)} />
            </label>

            {!isValidDays(Number(input)) && <p className="form-error">Enter a whole number from 1 to 60.</p>}

            {result.days !== days && <p>Loading page views...</p>}
            {result.days === days && result.error && <p>Error: {result.error}</p>}
            {result.days === days && result.pageviews && <Heatmap key={days} pageviews={result.pageviews} />}
        </div>
    );
}

function ViewsBlock({ title }) {
    return <Views key={title} title={title} />;
}

export default ViewsBlock;
