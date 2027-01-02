import React, { useEffect, useRef, useState } from "react";
import EditSizeChangeChart from "./EditSizeChangeChart";
import EditSizeDeltaChart from "./EditSizeDeltaChart";
import "./InfoBlock.css";
import "./RevisionsBlock.css";
import "./TimeSeriesBlock.css";
import DatePicker from "react-datepicker";
import { format, parse } from "date-fns";
import "react-datepicker/dist/react-datepicker.css";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const TIME_SPANS = ["minute", "hour", "day", "week", "month", "year"];
const EXCLUSIONS = [["usertype", ["bot", "temp", "anon", "user"]], ["edit_type", ["major", "minor"]]];

const toTimestamp = (date, time) => {
    const full = !time ? "00:00:00" : time.length === 5 ? `${time}:00` : time;
    return `${date}T${full}Z`;
};

function Panel({ title, endpoint, heading, buttonText, getParams, renderResult, children }) {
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
        const extra = getParams();
        const params = new URLSearchParams(extra);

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
                if (end < start) return setFormError("The end must be after the start.");
                params.set("end_time", end);
            }
        }

        setFormError("");
        request.current?.abort();
        const controller = new AbortController();
        request.current = controller;
        setResult({ status: "loading" });

        try {
            const response = await fetch(
                `${API_URL}/article/${encodeURIComponent(title)}/analysis/${endpoint}/?${params}`,
                { signal: controller.signal }
            );
            if (!response.ok) {
                const body = await response.json().catch(() => null);
                throw new Error(typeof body?.detail === "string" ? body.detail : "Could not fetch edit size analysis");
            }
            const data = await response.json();
            if (typeof data?.entry_amount !== "number") throw new Error("Unexpected response");
            setResult({ status: "done", data, params: extra });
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

    return (
        <>
            <form className="article-card" onSubmit={handleSubmit}>
                <div className="header"><h2>{heading}</h2></div>
                {children}
                <div className="control-group date-fields">
                    {dateRow("Start", "startDate", "startTime", { ref: startRef, className: highlightStart ? "highlight" : "" })}
                    {dateRow("End", "endDate", "endTime")}
                </div>
                <label className="history-toggle">
                    <input type="checkbox" checked={fullHistory} onChange={(e) => { setFullHistory(e.target.checked); setHighlightStart(false); setFormError(""); }} />
                    Full revision history
                </label>
                {formError && <p className="form-error" role="alert">{formError}</p>}
                <div className="actions">
                    <button type="submit" className="edit-button">{buttonText}</button>
                </div>
            </form>

            {result.status === "loading" && <p>Loading...</p>}
            {result.status === "error" && <p role="alert">Error: {result.error}</p>}
            {result.status === "done" && (
                !result.data.final_dataframe?.length ? <p>No edits found for these settings.</p> : <div className="article-card">{renderResult(result.data, result.params)}</div>
            )}
        </>
    );
}

function EditSize({ title }) {
    const [excludeMinor, setExcludeMinor] = useState(false);
    const [timeSpan, setTimeSpan] = useState("month");
    const [excluded, setExcluded] = useState({ usertype: [], edit_type: [] });
    const [usernames, setUsernames] = useState("");

    const toggle = (key, value) =>
        setExcluded({
            ...excluded,
            [key]: excluded[key].includes(value) ? excluded[key].filter((item) => item !== value) : [...excluded[key], value],
        });

    const deltaParams = () => {
        const names = usernames.split("|").map((name) => name.trim()).filter(Boolean);
        const exclude = Object.entries({ username: names, ...excluded }).filter(([, values]) => values.length).map(([key, values]) => `${key}=${values.join("|")}`).join("&");
        return { time_span: timeSpan, ...(exclude && { exclude }) };
    };

    return (
        <div className="timeseries-block">
            <Panel title={title} endpoint="edit_size_change" heading="Article size over time" buttonText="Show size chart"
                getParams={() => ({ exclude_minor: excludeMinor })}
                renderResult={(data) => <EditSizeChangeChart rows={data.final_dataframe} />}>
                <label className="control-group choice">
                    <input type="checkbox" checked={excludeMinor} onChange={(e) => setExcludeMinor(e.target.checked)} />
                    Exclude minor edits
                </label>
            </Panel>

            <Panel title={title} endpoint="edit_size_delta" heading="Bytes added and removed" buttonText="Show change chart"
                getParams={deltaParams}
                renderResult={(data, params) => <EditSizeDeltaChart data={data} timeSpan={params.time_span} />}>
                <fieldset className="control-group">
                    <legend className="label">Group by time</legend>
                    {TIME_SPANS.map((span) => (
                        <label className="choice" key={span}>
                            <input type="radio" name="deltaSpan" checked={timeSpan === span} onChange={() => setTimeSpan(span)} />
                            {span}
                        </label>
                    ))}
                </fieldset>
                {EXCLUSIONS.map(([key, values]) => (
                    <fieldset className="control-group" key={key}>
                        <legend className="label">Exclude {key === "usertype" ? "user types" : "edit types"}</legend>
                        {values.map((value) => (
                            <label className="choice" key={value}>
                                <input type="checkbox" checked={excluded[key].includes(value)} onChange={() => toggle(key, value)} />
                                {value}
                            </label>
                        ))}
                    </fieldset>
                ))}
                <label className="control-group username-field">
                    <span className="label">Exclude usernames</span>
                    <input type="text" value={usernames} onChange={(e) => setUsernames(e.target.value)} placeholder="Separate several with |" />
                </label>
            </Panel>
        </div>
    );
}

function EditSizeBlock({ title }) {
    return <EditSize key={title} title={title} />;
}

export default EditSizeBlock;