import React, { useEffect, useMemo, useRef, useState } from "react";
import RevisionCard from "./RevisionCard";
import "./InfoBlock.css";
import "./RevisionsBlock.css";
import DatePicker from "react-datepicker";
import { format, parse } from "date-fns";
import "react-datepicker/dist/react-datepicker.css";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";
const PAGE_SIZE = 20;

const toTimestamp = (date, time) => {
    const full = !time ? "00:00:00" : time.length === 5 ? `${time}:00` : time;
    return `${date}T${full}Z`;
};

function Revisions({ title }) {
    const [dates, setDates] = useState({ startDate: "", startTime: "", endDate: "", endTime: "" });
    const [fullHistory, setFullHistory] = useState(false);
    const [highlightStart, setHighlightStart] = useState(false);
    const [formError, setFormError] = useState("");
    const [result, setResult] = useState({ status: "idle", items: [], error: "" });
    const [visible, setVisible] = useState(PAGE_SIZE);
    const request = useRef(null);
    const startRef = useRef(null);

    useEffect(() => () => request.current?.abort(), []);

    const textById = useMemo(
        () => new Map(result.items.map((revision) => [revision.revid, revision["*"]])),
        [result.items]
    );

    const getPreviousText = (revision) => (revision.parentid === 0 ? "" : textById.get(revision.parentid));

    const setField = (name, value) => {
        setDates((prev) => ({ ...prev, [name]: value }));
        setFormError("");
        if (name === "startDate") setHighlightStart(false);
    };

    const handleChange = (e) => setField(e.target.name, e.target.value);

    const handleSearch = async (e) => {
        e.preventDefault();
        const params = new URLSearchParams();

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

        setFormError("");
        request.current?.abort();
        const controller = new AbortController();
        request.current = controller;
        setResult({ status: "loading", items: [], error: "" });
        setVisible(PAGE_SIZE);

        try {
            const query = params.toString();
            const response = await fetch(
                `${API_URL}/article/${encodeURIComponent(title)}/revisions/${query ? `?${query}` : ""}`,
                { signal: controller.signal }
            );
            if (!response.ok) throw new Error("Could not fetch revisions");

            const data = await response.json();
            if (!Array.isArray(data)) throw new Error("Unexpected response");

            const sortedData = [...data].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
            setResult({ status: "done", items: sortedData, error: "" });
        } catch (err) {
            if (err.name !== "AbortError") {
                setResult({ status: "error", items: [], error: err.message });
            }
        }
    };

    const handleExport = () => {
        const blob = new Blob([JSON.stringify(result.items, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${title.replace(/[\\/:*?"<>|]/g, "_")}_revisions.json`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    const dateRow = (label, dateName, timeName, extra = {}) => (
        <fieldset className="date-field" disabled={fullHistory}>
            <legend className="label">{label} (UTC)</legend>
            <DatePicker selected={dates[dateName] ? parse(dates[dateName], "yyyy-MM-dd", new Date()) : null} onChange={(date) => setField(dateName, date ? format(date, "yyyy-MM-dd") : "")} dateFormat="dd/MM/yyyy" placeholderText="dd/mm/yyyy" autoComplete="off" disabled={fullHistory} {...extra}/>
            <input type="text" name={timeName} value={dates[timeName]} onChange={handleChange} placeholder="hh:mm:ss" pattern="([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?" title="24-hour time"/>
        </fieldset>
    );

    return (
        <div className="revisions-block">
            <form className="article-card" onSubmit={handleSearch}>
                <div className="date-fields">
                    {dateRow("Start", "startDate", "startTime", { ref: startRef, className: highlightStart ? "highlight" : "", })}
                    {dateRow("End", "endDate", "endTime")}
                </div>

                <label className="history-toggle">
                    <input type="checkbox" checked={fullHistory} onChange={(e) => { setFullHistory(e.target.checked); setHighlightStart(false); setFormError(""); }} />
                    Full revision history
                </label>

                {formError && <p className="form-error" role="alert">{formError}</p>}

                <div className="actions">
                    <button type="submit" className="edit-button">Search revisions</button>
                    <button type="button" className="export-button" onClick={handleExport} disabled={result.items.length === 0}>Export JSON</button>
                </div>
            </form>

            {result.status === "loading" && <p>Loading revisions...</p>}
            {result.status === "error" && <p>Error: {result.error}</p>}
            {result.status === "done" && (
                <p>{result.items.length === 0 ? "No revisions found for this period." : `${result.items.length} revisions found`}</p>
            )}

            {result.items.slice(0, visible).map((revision) => (
                <RevisionCard key={revision.revid} revision={revision} previousText={getPreviousText(revision)} />
            ))}

            {visible < result.items.length && (
                <button type="button" className="export-button" onClick={() => setVisible(visible + PAGE_SIZE)}>Show more</button>
            )}
        </div>
    );
}

function RevisionsBlock({ title }) {
    return <Revisions key={title} title={title} />;
}

export default RevisionsBlock;