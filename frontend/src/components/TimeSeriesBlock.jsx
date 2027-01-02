import React, { useEffect, useRef, useState } from "react";
import TimeSeriesChart from "./TimeSeriesChart";
import "./InfoBlock.css";
import "./RevisionsBlock.css";
import "./TimeSeriesBlock.css";
import DatePicker from "react-datepicker";
import { format, parse } from "date-fns";
import "react-datepicker/dist/react-datepicker.css";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const TIME_SPANS = ["minute", "hour", "day", "week", "month", "year"];
const MODES = [["usertype", "User type"], ["edit_type", "Edit type"]];
const EXCLUSIONS = [
    ["usertype", "User types", ["bot", "temp", "user"]],
    ["edit_type", "Edit types", ["major", "minor"]],
];

const toTimestamp = (date, time) => {
    const full = !time ? "00:00:00" : time.length === 5 ? `${time}:00` : time;
    return `${date}T${full}Z`;
};

const toggle = (list, value) => list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

const readable = (key) => key.replaceAll("_", " ");

const formatNumber = (number) => number == null ? "-" : new Intl.NumberFormat(undefined, { maximumSignificantDigits: 4 }).format(number);

function Summary({ data, timeSpan }) {
    const averages = data.dataframe_averages ?? {};
    const totals = data.dataframe_totals ?? {};
    const overall = Object.entries(averages).find(([key]) => key.endsWith("_average"))?.[1];

    return (
        <div className="timeseries-summary">
            <h3>Summary</h3>
            <p>Entries analysed: <strong>{data.entry_amount?.toLocaleString() ?? "–"}</strong></p>
            <div className="table-scroll">
                <table>
                    <thead>
                        <tr><th>Group</th><th>Total edits</th><th>Average per {timeSpan}</th></tr>
                    </thead>
                    <tbody>
                        {Object.entries(totals).map(([key, total]) => {
                            const group = key.replace(/^total_/, "");
                            const average = group === "amount" ? overall : averages[`average_${group}`];
                            return (
                                <tr key={key}>
                                    <th scope="row">{group === "amount" ? "all edits" : readable(group)}</th>
                                    <td>{total.toLocaleString()}</td>
                                    <td>{formatNumber(average)}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

function TimeSeries({ title }) {
    const [timeSpan, setTimeSpan] = useState("month");
    const [mode, setMode] = useState([]);
    const [excluded, setExcluded] = useState({ usertype: [], edit_type: [] });
    const [usernames, setUsernames] = useState("");
    const [dates, setDates] = useState({ startDate: "", startTime: "", endDate: "", endTime: "" });
    const [fullHistory, setFullHistory] = useState(false);
    const [highlightStart, setHighlightStart] = useState(false);
    const [formError, setFormError] = useState("");
    const [result, setResult] = useState({ status: "idle" });
    const request = useRef(null);
    const startRef = useRef(null);

    useEffect(() => () => request.current?.abort(), []);

    const setField = (name, value) => {
        setDates((prev) => ({ ...prev, [name]: value }));
        setFormError("");
        if (name === "startDate") setHighlightStart(false);
    };

    const handleDate = (e) => setField(e.target.name, e.target.value);

    const handleSubmit = async (e) => {
        e.preventDefault();
        const params = new URLSearchParams({ time_span: timeSpan });

        if (!fullHistory) {
            const { startDate, startTime, endDate, endTime } = dates;
            if (!startDate) {
                setHighlightStart(true);
                startRef.current?.setFocus();
                return;
            }
            const start = toTimestamp(startDate, startTime);
            params.set("start_time", start);

            if (endDate) {
                const end = toTimestamp(endDate, endTime);
                if (end < start) {
                    setFormError("The end must be after the start.");
                    return;
                }
                params.set("end_time", end);
            }
        }

        if (mode.length) params.set("mode", mode.join("|"));

        const names = usernames.split("|").map((name) => name.trim()).filter(Boolean);
        const exclude = Object.entries({ username: names, ...excluded }).filter(([, values]) => values.length).map(([key, values]) => `${key}=${values.join("|")}`).join("&");
        if (exclude) params.set("exclude", exclude);

        setFormError("");
        request.current?.abort();
        const controller = new AbortController();
        request.current = controller;
        setResult({ status: "loading" });

        try {
            const response = await fetch(
                `${API_URL}/article/${encodeURIComponent(title)}/analysis/group/?${params}`,
                { signal: controller.signal }
            );
            if (!response.ok) {
                const body = await response.json().catch(() => null);
                throw new Error(typeof body?.detail === "string" ? body.detail : "Could not fetch edit analysis");
            }

            const data = await response.json();
            if (!Array.isArray(data?.final_dataframe)) throw new Error("Unexpected response");

            setResult({ status: "done", data, timeSpan });
        } catch (err) {
            if (err.name !== "AbortError") setResult({ status: "error", error: err.message });
        }
    };

    const dateRow = (label, dateName, timeName, extra = {}) => (
        <fieldset className="date-field" disabled={fullHistory}>
            <legend className="label">{label} (UTC)</legend>
            <DatePicker selected={dates[dateName] ? parse(dates[dateName], "yyyy-MM-dd", new Date()) : null} onChange={(date) => setField(dateName, date ? format(date, "yyyy-MM-dd") : "")} dateFormat="dd/MM/yyyy" placeholderText="dd/mm/yyyy" autoComplete="off" disabled={fullHistory} {...extra}/>
            <input type="text" name={timeName} value={dates[timeName]} onChange={handleDate} placeholder="hh:mm:ss" pattern="([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?" title="24-hour time"/>
        </fieldset>
    );

    const choice = (type, label, checked, onChange, name) => (
        <label className="choice" key={label}>
            <input type={type} name={name} checked={checked} onChange={onChange} />
            {label}
        </label>
    );

    return (
        <div className="timeseries-block">
            <form className="article-card" onSubmit={handleSubmit}>
                <div className="header">
                    <h2>Edits over time</h2>
                </div>

                <fieldset className="control-group">
                    <legend className="label">Group by time</legend>
                    {TIME_SPANS.map((span) =>
                        choice("radio", span, timeSpan === span, () => setTimeSpan(span), "timeSpan")
                    )}
                </fieldset>

                <fieldset className="control-group">
                    <legend className="label">Split lines by</legend>
                    {MODES.map(([key, label]) =>
                        choice("checkbox", label, mode.includes(key), () => setMode(toggle(mode, key)))
                    )}
                </fieldset>

                {EXCLUSIONS.map(([key, label, values]) => (
                    <fieldset className="control-group" key={key}>
                        <legend className="label">Exclude {label.toLowerCase()}</legend>
                        {values.map((value) =>
                            choice("checkbox", value, excluded[key].includes(value), () =>
                                setExcluded({ ...excluded, [key]: toggle(excluded[key], value) })
                            )
                        )}
                    </fieldset>
                ))}

                <label className="control-group username-field">
                    <span className="label">Exclude usernames</span>
                    <input type="text" value={usernames} onChange={(e) => setUsernames(e.target.value)} placeholder="Separate several with |" />
                </label>

                <div className="date-fields">
                    {dateRow("Start", "startDate", "startTime", { ref: startRef, className: highlightStart ? "highlight" : "" })}
                    {dateRow("End", "endDate", "endTime")}
                </div>

                <label className="history-toggle">
                    <input type="checkbox" checked={fullHistory} onChange={(e) => { setFullHistory(e.target.checked); setHighlightStart(false); setFormError(""); }} />
                    Full revision history
                </label>

                {formError && <p className="form-error" role="alert">{formError}</p>}

                <div className="actions">
                    <button type="submit" className="edit-button">Show chart</button>
                </div>
            </form>

            {result.status === "loading" && <p>Loading edit analysis...</p>}
            {result.status === "error" && <p role="alert">Error: {result.error}</p>}
            {result.status === "done" && (
                result.data.final_dataframe.length === 0 ? (
                    <p>No edits match these settings.</p>
                ) : (
                    <div className="article-card">
                        <TimeSeriesChart rows={result.data.final_dataframe} timeSpan={result.timeSpan} />
                        <Summary data={result.data} timeSpan={result.timeSpan} />
                    </div>
                )
            )}
        </div>
    );
}

function TimeSeriesBlock({ title }) {
    return <TimeSeries key={title} title={title} />;
}

export default TimeSeriesBlock;