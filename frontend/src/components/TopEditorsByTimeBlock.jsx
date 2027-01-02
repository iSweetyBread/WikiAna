import React, { useEffect, useRef, useState } from "react";
import TopContributorCard from "./TopContributorCard";
import "./InfoBlock.css";
import "./RevisionsBlock.css";
import "./TimeSeriesBlock.css";
import DatePicker from "react-datepicker";
import { format, parse } from "date-fns";
import "react-datepicker/dist/react-datepicker.css";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const TIME_SPANS = ["minute", "hour", "day", "week", "month", "year"];
const EXCLUSIONS = [
    ["usertype", "user types", ["bot", "temp", "anon", "user"]],
    ["edit_type", "edit types", ["major", "minor"]],
];

const toTimestamp = (date, time) => {
    const full = !time ? "00:00:00" : time.length === 5 ? `${time}:00` : time;
    return `${date}T${full}Z`;
};

const needsTime = (span) => span === "minute" || span === "hour";

const isValidTime = (time) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time);

const periodStart = (dateValue, timeValue, span) => {
    const date = new Date(toTimestamp(dateValue, needsTime(span) && isValidTime(timeValue) ? timeValue : ""));    date.setUTCSeconds(0, 0);
    if (span === "hour") date.setUTCMinutes(0);
    if (span === "week") date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
    if (span === "month") date.setUTCDate(1);
    if (span === "year") date.setUTCMonth(0, 1);
    return date.toISOString().replace(".000Z", "Z");
};

const formatPeriod = (value, span) => {
    const iso = value.replace(" ", "T");
    const date = new Date(iso.endsWith("Z") ? iso : `${iso}Z`);
    const options = { timeZone: "UTC", year: "numeric" };
    if (span !== "year") options.month = "2-digit";
    if (!["month", "year"].includes(span)) options.day = "2-digit";
    if (needsTime(span)) Object.assign(options, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    const text = date.toLocaleString("en-GB", options);
    return span === "week" ? `week of ${text}` : text;
};

const toggle = (list, value) => list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

function TopEditors({ title }) {
    const [timeSpan, setTimeSpan] = useState("month");
    const [editorNumber, setEditorNumber] = useState("10");
    const [target, setTarget] = useState({ date: "", time: "" });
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
        const params = new URLSearchParams({ time_span: timeSpan, editor_number: editorNumber });

        if (!fullHistory) {
            const { startDate, startTime, endDate, endTime } = dates;
            if (!startDate) {
                setHighlightStart(true);
                startRef.current?.focus();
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

        if (target.date) params.set("target_datetime", periodStart(target.date, target.time, timeSpan));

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
                `${API_URL}/article/${encodeURIComponent(title)}/analysis/top_editors_by_time/?${params}`,
                { signal: controller.signal }
            );
            if (!response.ok) {
                const body = await response.json().catch(() => null);
                throw new Error(typeof body?.detail === "string" ? body.detail : "Could not fetch top editors");
            }

            const data = await response.json();
            if (typeof data?.entry_amount !== "number") throw new Error("Unexpected response");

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

    const editors = result.status === "done" && Array.isArray(result.data.final_dataframe) ? result.data.final_dataframe : [];

    return (
        <div className="timeseries-block">
            <form className="article-card" onSubmit={handleSubmit}>
                <div className="header">
                    <h2>Top editors by time</h2>
                </div>

                <fieldset className="control-group">
                    <legend className="label">Group by time</legend>
                    {TIME_SPANS.map((span) => (
                        <label className="choice" key={span}>
                            <input type="radio" name="topEditorsSpan" checked={timeSpan === span} onChange={() => setTimeSpan(span)} />
                            {span}
                        </label>
                    ))}
                </fieldset>

                <fieldset className="control-group date-field">
                    <legend className="label">{timeSpan} to rank (UTC, optional)</legend>
                    <DatePicker selected={target.date ? parse(target.date, "yyyy-MM-dd", new Date()) : null} onChange={(date) => setTarget((prev) => ({ ...prev, date: date ? format(date, "yyyy-MM-dd") : "" }))} dateFormat="dd/MM/yyyy" placeholderText="dd/mm/yyyy" autoComplete="off" isClearable/>
                    {needsTime(timeSpan) && (
                        <input type="text" value={target.time} onChange={(e) => setTarget((prev) => ({ ...prev, time: e.target.value }))} placeholder="hh:mm" pattern="([01]\d|2[0-3]):[0-5]\d" title="24-hour time"/>
                    )}
                    <span className="empty-state">
                        {!target.date
                            ? `Leave empty for the earliest ${timeSpan} with edits`
                            : needsTime(timeSpan) && target.time && !isValidTime(target.time)
                                ? "Enter the time as hh:mm"
                                : formatPeriod(periodStart(target.date, target.time, timeSpan), timeSpan)}
                    </span>
                </fieldset>

                <label className="control-group username-field">
                    <span className="label">Number of editors</span>
                    <input type="number" min="1" step="1" required value={editorNumber} onChange={(e) => setEditorNumber(e.target.value)} />
                </label>

                {EXCLUSIONS.map(([key, label, values]) => (
                    <fieldset className="control-group" key={key}>
                        <legend className="label">Exclude {label}</legend>
                        {values.map((value) => (
                            <label className="choice" key={value}>
                                <input type="checkbox" checked={excluded[key].includes(value)}
                                    onChange={() => setExcluded({ ...excluded, [key]: toggle(excluded[key], value) })} />
                                {value}
                            </label>
                        ))}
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
                    <button type="submit" className="edit-button">Show top editors</button>
                </div>
            </form>

            {result.status === "loading" && <p>Loading top editors...</p>}
            {result.status === "error" && <p role="alert">Error: {result.error}</p>}
            {result.status === "done" && (
                editors.length === 0 ? (
                    <p>No edits found for this period. Try another date or fewer exclusions.</p>
                ) : (
                    <div className="article-card">
                        <h3>Top {editors.length} for {formatPeriod(result.data.target_datetime, result.timeSpan)}</h3>
                        <p className="empty-state">{result.data.entry_amount.toLocaleString()} edits analysed across the whole date range</p>
                        <ol className="top-editors-list">
                            {editors.map((editor, index) => (
                                <TopContributorCard key={`${editor.user}-${editor.usertype}`} rank={index + 1} {...editor} />
                            ))}
                        </ol>
                    </div>
                )
            )}
        </div>
    );
}

function TopEditorsByTimeBlock({ title }) {
    return <TopEditors key={title} title={title} />;
}

export default TopEditorsByTimeBlock;