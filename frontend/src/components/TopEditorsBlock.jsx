import React, { useEffect, useRef, useState } from "react";
import TopContributorCard from "./TopContributorCard";
import "./InfoBlock.css";
import "./RevisionsBlock.css";
import "./TimeSeriesBlock.css";
import DatePicker from "react-datepicker";
import { format, parse } from "date-fns";
import "react-datepicker/dist/react-datepicker.css";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const USER_TYPES = ["user", "temp", "anon", "bot"];

const toTimestamp = (date, time) => {
    const full = !time ? "00:00:00" : time.length === 5 ? `${time}:00` : time;
    return `${date}T${full}Z`;
};

function TopEditors({ title }) {
    const [editorNumber, setEditorNumber] = useState("10");
    const [excluded, setExcluded] = useState([]);
    const [dates, setDates] = useState({ startDate: "", startTime: "", endDate: "", endTime: "" });
    const [fullHistory, setFullHistory] = useState(true);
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

    const toggleUsertype = (type) =>
        setExcluded((prev) => (prev.includes(type) ? prev.filter((item) => item !== type) : [...prev, type]));

    const handleSubmit = async (e) => {
        e.preventDefault();
        const params = new URLSearchParams({ editor_number: editorNumber });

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

        if (excluded.length) params.set("exclude_usertypes", excluded.join("|"));

        setFormError("");
        request.current?.abort();
        const controller = new AbortController();
        request.current = controller;
        setResult({ status: "loading" });

        try {
            const response = await fetch(
                `${API_URL}/article/${encodeURIComponent(title)}/analysis/top_editor/?${params}`,
                { signal: controller.signal }
            );
            if (!response.ok) {
                const body = await response.json().catch(() => null);
                throw new Error(typeof body?.detail === "string" ? body.detail : "Could not fetch top editors");
            }

            const data = await response.json();
            if (typeof data?.entry_amount !== "number") throw new Error("Unexpected response");

            setResult({ status: "done", data });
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
                    <h2>Top editors</h2>
                </div>

                <label className="control-group username-field">
                    <span className="label">Number of editors</span>
                    <input type="number" min="1" step="1" required value={editorNumber} onChange={(e) => setEditorNumber(e.target.value)} />
                </label>

                <fieldset className="control-group">
                    <legend className="label">Exclude user types</legend>
                    {USER_TYPES.map((type) => (
                        <label className="choice" key={type}>
                            <input type="checkbox" checked={excluded.includes(type)} onChange={() => toggleUsertype(type)} />
                            {type}
                        </label>
                    ))}
                </fieldset>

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
                    <p>No edits found. Try a wider date range or fewer exclusions.</p>
                ) : (
                    <div className="article-card">
                        <h3>Top {editors.length} editors</h3>
                        <p className="empty-state">{result.data.entry_amount.toLocaleString()} edits analysed</p>
                        <ol className="top-editors-list">
                            {editors.map((editor, index) => (
                                <TopContributorCard key={`${editor.user}-${editor.usertype}`} rank={index + 1} user={editor.user} usertype={editor.usertype} edits={editor.editcount} />
                            ))}
                        </ol>
                    </div>
                )
            )}
        </div>
    );
}

function TopEditorsBlock({ title }) {
    return <TopEditors key={title} title={title} />;
}

export default TopEditorsBlock;