import React, { useEffect, useRef, useState } from "react";
import TopEditorCard from "./TopEditorCard";
import "./InfoBlock.css";
import "./RevisionsBlock.css";
import "./TimeSeriesBlock.css";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const PERIODS = [["day", "Today"], ["hour", "This hour"], ["minute", "Last minute"]];
const CHANGE_TYPES = [["edit", "page edits"], ["new", "new pages"], ["log", "log actions"], ["categorize", "category changes"], ["external", "Wikidata changes"]];
const HIDDEN = [["!bot", "bot edits"], ["!minor", "minor edits"], ["!anon", "logged-out edits"]];

const toggle = (list, value) => list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

const latestPeriod = (span) => {
    const date = new Date();
    date.setUTCSeconds(0, 0);
    if (span === "hour") date.setUTCMinutes(0);
    else if (date.getUTCHours() || date.getUTCMinutes()) date.setUTCMinutes(date.getUTCMinutes() - 1);
    return date.toISOString().replace(".000Z", "Z");
};

const formatPeriod = (value, span) => {
    const date = new Date(value.endsWith("Z") ? value : `${value}Z`);
    const options = { timeZone: "UTC", year: "numeric", month: "long", day: "numeric" };
    if (span !== "day") Object.assign(options, { hour: "2-digit", minute: "2-digit" });
    return `${date.toLocaleString("en-GB", options)} UTC`;
};

function TopEditorsTodayBlock() {
    const [timeSpan, setTimeSpan] = useState("day");
    const [editorNumber, setEditorNumber] = useState("10");
    const [types, setTypes] = useState(["edit", "new"]);
    const [hidden, setHidden] = useState([]);
    const [usernames, setUsernames] = useState("");
    const [result, setResult] = useState({ status: "idle" });
    const request = useRef(null);

    useEffect(() => () => request.current?.abort(), []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        const params = new URLSearchParams({ time_span: timeSpan, editor_number: editorNumber });
        if (timeSpan !== "day") params.set("target_datetime", latestPeriod(timeSpan));
        if (types.length) params.set("rctype", types.join("|"));
        if (hidden.length) params.set("rcshow", hidden.join("|"));
        const names = usernames.split("|").map((name) => name.trim()).filter(Boolean);
        if (names.length) params.set("exclude", `username=${names.join("|")}`);

        request.current?.abort();
        const controller = new AbortController();
        request.current = controller;
        setResult({ status: "loading" });

        try {
            const response = await fetch(`${API_URL}/global/users/top_editor_by_time/?${params}`, { signal: controller.signal });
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

    const checkboxes = (legend, options, selected, setSelected) => (
        <fieldset className="control-group">
            <legend className="label">{legend}</legend>
            {options.map(([value, label]) => (
                <label className="choice" key={value}>
                    <input type="checkbox" checked={selected.includes(value)} onChange={() => setSelected(toggle(selected, value))} />
                    {label}
                </label>
            ))}
        </fieldset>
    );

    const editors = result.status === "done" && Array.isArray(result.data.final_dataframe) ? result.data.final_dataframe : [];

    return (
        <div className="timeseries-block">
            <form className="article-card" onSubmit={handleSubmit}>
                <fieldset className="control-group">
                    <legend className="label">Period</legend>
                    {PERIODS.map(([value, label]) => (
                        <label className="choice" key={value}>
                            <input type="radio" name="todayPeriod" checked={timeSpan === value} onChange={() => setTimeSpan(value)} />
                            {label}
                        </label>
                    ))}
                </fieldset>

                <label className="control-group username-field">
                    <span className="label">Number of editors</span>
                    <input type="number" min="1" max="100" step="1" required value={editorNumber} onChange={(e) => setEditorNumber(e.target.value)} />
                </label>

                {checkboxes("Count (none ticked counts all)", CHANGE_TYPES, types, setTypes)}
                {checkboxes("Exclude", HIDDEN, hidden, setHidden)}

                <label className="control-group username-field">
                    <span className="label">Exclude usernames</span>
                    <input type="text" value={usernames} onChange={(e) => setUsernames(e.target.value)} placeholder="Separate several with |" />
                </label>

                <div className="actions">
                    <button type="submit" className="edit-button" disabled={result.status === "loading"}>Show top editors</button>
                </div>
            </form>

            {result.status === "loading" && <p>Loading top editors, this can take a while...</p>}
            {result.status === "error" && <p role="alert">Error: {result.error}</p>}
            {result.status === "done" && (
                editors.length === 0 ? (
                    <p>No edits found. Try a longer period or fewer exclusions.</p>
                ) : (
                    <div className="article-card">
                        <h3>Top {editors.length} for {formatPeriod(result.data.target_datetime, result.timeSpan)}</h3>
                        <p className="empty-state">{result.data.entry_amount.toLocaleString()} changes analysed today</p>
                        <ol className="top-editors-list">
                            {editors.map((editor, index) => (
                                <TopEditorCard key={editor.user} rank={index + 1} user={editor.user} edits={editor.edits} />
                            ))}
                        </ol>
                    </div>
                )
            )}
        </div>
    );
}

export default TopEditorsTodayBlock;