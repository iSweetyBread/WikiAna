import React, { useEffect, useRef, useState } from "react";
import RecentEditsChart from "../components/RecentEditsChart";
import EditedArticleCard from "../components/EditedArticleCard";
import "../components/InfoBlock.css";
import "../components/TimeSeriesBlock.css";
import "./RecentEdits.css";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const CHANGE_TYPES = [["edit", "page edits"], ["new", "new pages"], ["log", "log actions"], ["categorize", "category changes"], ["external", "Wikidata changes"]];
const HIDDEN = [["!bot", "bot edits"], ["!minor", "minor edits"], ["!anon", "logged-out edits"]];
const initialFilters = { span: "hour", limit: "10", types: ["edit", "new"], hidden: [], usernames: "" };

const toggle = (list, value) => list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

const toParams = ({ span, limit, types, hidden, usernames }) => {
    const params = new URLSearchParams({ time_span: span, limit });
    if (types.length) params.set("rctype", types.join("|"));
    if (hidden.length) params.set("rcshow", hidden.join("|"));
    const names = usernames.split("|").map((name) => name.trim()).filter(Boolean);
    if (names.length) params.set("exclude", `username=${names.join("|")}`);
    return params;
};

function RecentEdits() {
    const [filters, setFilters] = useState(initialFilters);
    const [result, setResult] = useState({ status: "loading" });
    const request = useRef(null);

    const load = async (selected) => {
        request.current?.abort();
        const controller = new AbortController();
        request.current = controller;
        setResult({ status: "loading" });

        try {
            const response = await fetch(`${API_URL}/global/edits/recent_group/?${toParams(selected)}`, { signal: controller.signal });
            if (!response.ok) throw new Error("Request failed");
            const data = await response.json();
            if (!data?.grouped || !data.top_edited) throw new Error("Unexpected response");
            setResult({ status: "done", data, span: selected.span });
        } catch (err) {
            if (err.name !== "AbortError") setResult({ status: "error" });
        }
    };

    useEffect(() => {
        load(initialFilters);
        return () => request.current?.abort();
    }, []);

    const handleSubmit = (e) => {
        e.preventDefault();
        load(filters);
    };

    const set = (key, value) => setFilters((prev) => ({ ...prev, [key]: value }));

    const checkboxes = (legend, key, options) => (
        <fieldset className="control-group">
            <legend className="label">{legend}</legend>
            {options.map(([value, label]) => (
                <label className="choice" key={value}>
                    <input type="checkbox" checked={filters[key].includes(value)} onChange={() => set(key, toggle(filters[key], value))} />
                    {label}
                </label>
            ))}
        </fieldset>
    );

    const rows = result.status === "done" ? result.data.grouped.final_dataframe ?? [] : [];
    const average = result.status === "done" ? result.data.grouped.dataframe_averages?.[`${result.span}_average`] : undefined;
    const top = result.status === "done" ? Object.entries(result.data.top_edited).sort((a, b) => b[1] - a[1]) : [];

    return (
        <main className="recent-edits-page timeseries-block">
            <h1>Today's edits</h1>

            <form className="article-card" onSubmit={handleSubmit}>
                <fieldset className="control-group">
                    <legend className="label">Group by</legend>
                    {["hour", "minute"].map((span) => (
                        <label className="choice" key={span}>
                            <input type="radio" name="recentSpan" checked={filters.span === span} onChange={() => set("span", span)} />
                            {span}
                        </label>
                    ))}
                </fieldset>
                <label className="control-group username-field">
                    <span className="label">Number of top articles</span>
                    <input type="number" min="1" max="100" step="1" required value={filters.limit} onChange={(e) => set("limit", e.target.value)} />
                </label>
                {checkboxes("Count (none ticked counts all)", "types", CHANGE_TYPES)}
                {checkboxes("Exclude", "hidden", HIDDEN)}
                <label className="control-group username-field">
                    <span className="label">Exclude usernames</span>
                    <input type="text" value={filters.usernames} onChange={(e) => set("usernames", e.target.value)} placeholder="Separate several with |" />
                </label>
                <div className="actions">
                    <button type="submit" className="edit-button" disabled={result.status === "loading"}>Update</button>
                </div>
            </form>

            {result.status === "loading" && <p>Loading today's edits, this can take a while...</p>}
            {result.status === "error" && <p role="alert">Could not load today's edits. Press Update to try again.</p>}

            {result.status === "done" && (
                <>
                    <section className="article-card">
                        <h2>Edits per {result.span} (UTC)</h2>
                        {rows.length === 0 ? <p>No edits found for these settings.</p> : (
                            <>
                                <RecentEditsChart rows={rows} />
                                <p>
                                    Total: <strong>{result.data.grouped.entry_amount.toLocaleString()}</strong>
                                    {average !== undefined && <>. Average per {result.span}: <strong>{Math.round(average).toLocaleString()}</strong></>}
                                </p>
                                <p className="empty-state">The latest {result.span} is still in progress.</p>
                            </>
                        )}
                    </section>

                    <section className="article-card">
                        <h2>Top {top.length} most edited articles today</h2>
                        {top.length === 0 ? <p>No articles found.</p> : (
                            <ol className="edited-list">
                                {top.map(([title, edits], index) => (
                                    <EditedArticleCard key={title} rank={index + 1} title={title} edits={edits} />
                                ))}
                            </ol>
                        )}
                    </section>
                </>
            )}
        </main>
    );
}

export default RecentEdits;