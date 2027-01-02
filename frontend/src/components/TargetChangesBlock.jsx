import React, { useEffect, useRef, useState } from "react";
import { THRESHOLDS, findChanges } from "./textChanges";
import "./InfoBlock.css";
import "./RevisionsBlock.css";
import "./TargetChangesBlock.css";
import DatePicker from "react-datepicker";
import { format, parse } from "date-fns";
import "react-datepicker/dist/react-datepicker.css";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";
const PAGE_SIZE = 20;

const toTimestamp = (date, time) => {
    const full = !time ? "00:00:00" : time.length === 5 ? `${time}:00` : time;
    return `${date}T${full}Z`;
};
const formatDate = (date) => `${new Date(date).toLocaleString("en-GB", { timeZone: "UTC" })} UTC`;

const initialForm = {target: "", replacement: "", threshold: "strict", changeThreshold: "", caseSensitive: true, fullHistory: false, startDate: "", startTime: "", endDate: "", endTime: "",};

function TargetChangesBlock({ title }) {
    const [form, setForm] = useState(initialForm);
    const [result, setResult] = useState({ status: "idle", items: [] });
    const [visible, setVisible] = useState(PAGE_SIZE);
    const request = useRef(null);
    const [highlightStart, setHighlightStart] = useState(false);
    const startRef = useRef(null);

    useEffect(() => () => request.current?.abort(), []);

    const setField = (name, value) => {
        setForm((prev) => ({ ...prev, [name]: value }));
        if (name === "startDate" || (name === "fullHistory" && value)) setHighlightStart(false);
    };

    const handleChange = (e) => {
        const { name, type, value, checked } = e.target;
        setField(name, type === "checkbox" ? checked : value);
    };

    const handleSearch = async (e) => {
        e.preventDefault();
        if (!form.fullHistory && !form.startDate) {
            setHighlightStart(true);
            startRef.current?.setFocus();
            return;
        }
        request.current?.abort();

        const fail = (error) => setResult({ status: "error", items: [], error });
        const search = { ...form, target: form.target.trim(), replacement: form.replacement.trim() };
        if (!search.target) return fail("Enter the text to track.");

        const params = new URLSearchParams();
        if (!form.fullHistory) {
            const start = toTimestamp(form.startDate, form.startTime);
            params.set("start_time", start);
            if (form.endDate) {
                const end = toTimestamp(form.endDate, form.endTime);
                if (end < start) return fail("The end must be after the start.");
                params.set("end_time", end);
            }
        }

        const controller = new AbortController();
        request.current = controller;
        setResult({ status: "loading", items: [] });
        setVisible(PAGE_SIZE);

        try {
            const response = await fetch(
                `${API_URL}/article/${encodeURIComponent(title)}/revisions/?${params}`,
                { signal: controller.signal }
            );
            if (!response.ok) throw new Error("Could not fetch revisions");
            const revisions = await response.json();
            if (!Array.isArray(revisions)) throw new Error("Unexpected response");

            revisions.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
            const textById = new Map(revisions.map((r) => [r.revid, r["*"]]));
            const items = [];
            let skipped = 0;

            for (let i = 0; i < revisions.length; i++) {
                await new Promise((resolve) => setTimeout(resolve));
                if (controller.signal.aborted) return;

                const revision = revisions[i];
                const newText = revision["*"];
                const oldText = revision.parentid === 0 ? "" : textById.get(revision.parentid);
                const changes = oldText === undefined || newText === undefined ? null : findChanges(oldText, newText, search);

                if (!changes) skipped++;
                else if (changes.length > 0) items.push({ revision, changes });

                if (i % 10 === 0) setResult({ status: "loading", items: [], progress: `${i + 1} of ${revisions.length}` });
            }

            setResult({ status: "done", items: items.reverse(), checked: revisions.length - skipped, skipped });
        } catch (err) {
            if (err.name !== "AbortError") fail(err.message);
        }
    };

    const textField = (name, label) => (
        <label className="track-field">
            <span className="label">{label}</span>
            <input type="text" name={name} value={form[name]} onChange={handleChange} />
        </label>
    );

    const selectField = (name, label, emptyOption) => (
        <label className="track-field">
            <span className="label">{label}</span>
            <select name={name} value={form[name]} onChange={handleChange}>
                {emptyOption && <option value="">{emptyOption}</option>}
                {Object.keys(THRESHOLDS).map((key) => <option key={key} value={key}>{key}</option>)}
            </select>
        </label>
    );

    const checkbox = (name, label) => (
        <label className="history-toggle">
            <input type="checkbox" name={name} checked={form[name]} onChange={handleChange} />
            {label}
        </label>
    );

    const dateRow = (label, dateName, timeName, extra = {}) => (
        <fieldset className="date-field" disabled={form.fullHistory}>
            <legend className="label">{label} (UTC)</legend>
            <DatePicker selected={form[dateName] ? parse(form[dateName], "yyyy-MM-dd", new Date()) : null} onChange={(date) => setField(dateName, date ? format(date, "yyyy-MM-dd") : "")} dateFormat="dd/MM/yyyy" placeholderText="dd/mm/yyyy" autoComplete="off" disabled={form.fullHistory} {...extra} />
            <input type="text" name={timeName} value={form[timeName]} onChange={handleChange} placeholder="hh:mm:ss" pattern="([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?" title="24-hour time" />
        </fieldset>
    );

    return (
        <div className="revisions-block">
            <form className="article-card" onSubmit={handleSearch}>
                <div className="track-fields">
                    {textField("target", "Text that was changed")}
                    {selectField("threshold", "Match")}
                    {textField("replacement", "Changed into (optional)")}
                    {selectField("changeThreshold", "Match", "same as above")}
                </div>
                {checkbox("caseSensitive", "Case sensitive")}
                <div className="date-fields track-dates">
                    {dateRow("Start", "startDate", "startTime", { ref: startRef, className: highlightStart ? "highlight" : "" })}
                    {dateRow("End", "endDate", "endTime")}
                </div>
                {checkbox("fullHistory", "Full revision history")}
                <div className="actions">
                    <button type="submit" className="edit-button">Find changes</button>
                </div>
            </form>

            {result.status === "loading" && <p>{result.progress ? `Comparing revision ${result.progress}...` : "Loading revisions..."}</p>}
            {result.status === "error" && <p className="form-error" role="alert">{result.error}</p>}
            {result.status === "done" && (
                <p>
                    {result.items.length} matching revisions out of {result.checked} compared.
                    {result.skipped > 0 && ` ${result.skipped} could not be compared.`}
                </p>
            )}

            {result.items.slice(0, visible).map(({ revision, changes }) => (
                <div className="article-card" key={revision.revid}>
                    <div className="header">
                        <div>
                            <h2 className="revision-date">{formatDate(revision.timestamp)}</h2>
                            <span className="subtitle">{revision.user ?? "Hidden author"}</span>
                        </div>
                        <span className="page-id">ID: {revision.revid}</span>
                    </div>
                    {revision.comment && <p className="value">{revision.comment}</p>}
                    {changes.map((change) => (
                        <p className="track-change" key={change.start}>
                            {change.before}
                            <del>{change.old}</del>
                            <ins>{change.new}</ins>
                            {change.after}
                        </p>
                    ))}
                </div>
            ))}

            {visible < result.items.length && (
                <button type="button" className="export-button" onClick={() => setVisible(visible + PAGE_SIZE)}>Show more</button>
            )}
        </div>
    );
}

export default TargetChangesBlock;