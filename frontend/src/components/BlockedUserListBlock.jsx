import React, { useEffect, useRef, useState } from "react";
import BlockedUserListCard from "./BlockedUserListCard";
import "./UserListBlock.css";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";
const PAGE_SIZE = 60;
const initialFilters = { users: "", ip: "", target: "", duration: "", from: "", to: "", direction: "older" };

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

const toParams = ({ users, ip, target, duration, from, to, direction }) => {
    const params = new URLSearchParams({ cycles: "1", direction });
    const names = users.split("|").map((name) => capitalize(name.trim())).filter(Boolean);
    if (names.length) params.set("users", names.join("|"));
    if (ip.trim()) params.set("ip", ip.trim());
    const show = [target, duration].filter(Boolean).join("|");
    if (show) params.set("show", show);
    if (from) params.set("start_time", `${from}T00:00:00Z`);
    if (to) params.set("end_time", `${to}T23:59:59Z`);
    return params;
};

function BlockedUserListBlock() {
    const [list, setList] = useState({ items: [], next: null, status: "loading" });
    const [page, setPage] = useState(0);
    const [draft, setDraft] = useState(initialFilters);
    const [applied, setApplied] = useState(initialFilters);
    const [formError, setFormError] = useState("");
    const request = useRef(null);

    const load = async (filters, previous = [], token = null, nextPage = 0) => {
        request.current?.abort();
        const controller = new AbortController();
        request.current = controller;
        setList({ items: previous, next: token, status: "loading" });

        const params = toParams(filters);
        if (token) params.set("bkcontinue", token);

        try {
            const response = await fetch(`${API_URL}/global/users/blocked/?${params}`, { signal: controller.signal });
            if (!response.ok) throw new Error("Request failed");
            const body = await response.json();
            if (!Array.isArray(body.data)) throw new Error("Unexpected response");

            const items = [...previous, ...body.data];
            setList({ items, next: body.bkcontinue, status: "done" });
            setPage(Math.min(nextPage, Math.max(Math.ceil(items.length / PAGE_SIZE) - 1, 0)));
        } catch (err) {
            if (err.name !== "AbortError") setList({ items: previous, next: token, status: "error" });
        }
    };

    useEffect(() => {
        load(initialFilters);
        return () => request.current?.abort();
    }, []);

    const { items, next, status } = list;
    const loading = status === "loading";
    const shown = items.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
    const onLastPage = (page + 1) * PAGE_SIZE >= items.length;

    const handleNext = () => {
        if (!onLastPage) setPage(page + 1);
        else load(applied, items, next, page + 1);
    };

    const search = (filters) => {
        setFormError("");
        setApplied(filters);
        setPage(0);
        load(filters);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (draft.users.trim() && draft.ip.trim()) return setFormError("Search by username or by IP, not both.");
        if (draft.from && draft.to && draft.from > draft.to) return setFormError("The end date must be after the start date.");
        search(draft);
    };

    const handleReset = () => {
        setDraft(initialFilters);
        search(initialFilters);
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setDraft((prev) => ({ ...prev, [name]: value }));
    };

    const input = (name, label, props) => (
        <label>
            {label}
            <input name={name} value={draft[name]} onChange={handleChange} {...props} />
        </label>
    );

    const select = (name, label, options) => (
        <label>
            {label}
            <select name={name} value={draft[name]} onChange={handleChange}>
                {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
            </select>
        </label>
    );

    return (
        <div className="user-list-block">
            <form className="user-controls" onSubmit={handleSubmit}>
                {input("users", "Username", { type: "text", placeholder: "Exact name" })}
                {input("ip", "IP or range", { type: "text", placeholder: "192.0.2.0/24" })}
                {select("target", "Target", [["", "Any"], ["account", "Accounts"], ["ip", "Single IPs"], ["range", "IP ranges"]])}
                {select("duration", "Duration", [["", "Any"], ["temp", "Temporary"], ["!temp", "Indefinite"]])}
                {input("from", "Blocked from (UTC)", { type: "date" })}
                {input("to", "Blocked to (UTC)", { type: "date" })}
                {select("direction", "Order", [["older", "Newest first"], ["newer", "Oldest first"]])}
                <button className="user-search">Search</button>
                <button type="button" className="user-reset" onClick={handleReset}>Reset</button>
            </form>
            {formError && <p className="user-message" role="alert">{formError}</p>}

            <div aria-live="polite">
                {loading && <p className="user-message">Loading...</p>}
                {status === "error" && <p className="user-message">Could not load blocked users. Try again.</p>}
                {status === "done" && items.length === 0 && <p className="user-message">No blocks found. Try fewer filters.</p>}
            </div>

            <div className="user-grid blocked-grid">
                {shown.map((block) => <BlockedUserListCard key={block.id} block={block} />)}
            </div>

            {items.length > 0 && (
                <div className="user-pages">
                    <button type="button" onClick={() => setPage(page - 1)} disabled={page === 0 || loading}>Previous</button>
                    <span>Page {page + 1}</span>
                    <button type="button" onClick={handleNext} disabled={loading || (onLastPage && !next)}>Next</button>
                </div>
            )}
        </div>
    );
}

export default BlockedUserListBlock;