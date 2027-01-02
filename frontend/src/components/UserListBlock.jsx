import React, { useEffect, useRef, useState } from "react";
import UserListCard from "./UserListCard";
import "./UserListBlock.css";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";
const PAGE_SIZE = 60;
const BATCH_SIZE = 500;
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const GROUPS = ["sysop", "bureaucrat", "bot", "checkuser", "rollbacker", "patroller", "extendedconfirmed", "autoreviewer"];
const RIGHTS = ["block", "delete", "protect", "rollback", "patrol", "move", "upload"];

const initialFilters = { prefix: "", group: "", right: "", active: false };

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

function UserListBlock() {
    const [draft, setDraft] = useState(initialFilters);
    const [list, setList] = useState({ filters: initialFilters, users: [], hasMore: false, status: "loading" });
    const [page, setPage] = useState(0);
    const request = useRef(null);

    const load = async (filters, previous = [], nextPage = 0) => {
        request.current?.abort();
        const controller = new AbortController();
        request.current = controller;
        setList({ filters, users: previous, hasMore: previous.length > 0, status: "loading" });

        const params = new URLSearchParams({ cycles: "1", auprefix: filters.prefix });
        if (filters.group) params.set("augroup", filters.group);
        if (filters.right) params.set("aurights", filters.right);
        if (filters.active) params.set("auactiveusers", "true");
        const last = previous[previous.length - 1];
        if (last) params.set("aufrom", last.name);

        try {
            const response = await fetch(`${API_URL}/global/users/all/?${params}`, { signal: controller.signal });
            if (!response.ok) throw new Error("Request failed");
            const batch = await response.json();
            if (!Array.isArray(batch)) throw new Error("Unexpected response");

            const fresh = batch.filter((user) => user.userid !== last?.userid);
            const users = [...previous, ...fresh];
            setList({ filters, users, hasMore: batch.length >= BATCH_SIZE, status: "done" });
            setPage(Math.min(nextPage, Math.max(Math.ceil(users.length / PAGE_SIZE) - 1, 0)));
        } catch (err) {
            if (err.name !== "AbortError") {
                setList({ filters, users: previous, hasMore: previous.length > 0, status: "error" });
            }
        }
    };

    useEffect(() => {
        load(initialFilters);
        return () => request.current?.abort();
    }, []);

    const search = (filters) => {
        const prefix = capitalize(filters.prefix.trim());
        if (!prefix) return;
        const next = { ...filters, prefix, right: filters.right.trim() };
        setDraft(next);
        setPage(0);
        load(next);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        search(draft);
    };

    const handleChange = (e) => {
        const { name, type, value, checked } = e.target;
        setDraft((prev) => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
    };

    const { users, status, hasMore, filters } = list;
    const loading = status === "loading";
    const shown = users.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
    const onLastPage = (page + 1) * PAGE_SIZE >= users.length;

    const handleNext = () => {
        if (!onLastPage) setPage(page + 1);
        else load(filters, users, page + 1);
    };

    return (
        <div className="user-list-block">
            <form className="user-controls" onSubmit={handleSubmit}>
                <label>
                    Name starts with
                    <input type="text" name="prefix" required value={draft.prefix} onChange={handleChange} />
                </label>
                <label>
                    Group
                    <select name="group" value={draft.group} onChange={handleChange}>
                        <option value="">Any</option>
                        {GROUPS.map((group) => <option key={group} value={group}>{group}</option>)}
                    </select>
                </label>
                <label>
                    Right
                    <input type="text" name="right" list="user-rights" placeholder="Any" value={draft.right} onChange={handleChange} />
                </label>
                <datalist id="user-rights">
                    {RIGHTS.map((right) => <option key={right} value={right} />)}
                </datalist>
                <label className="user-active">
                    <input type="checkbox" name="active" checked={draft.active} onChange={handleChange} />
                    Active only
                </label>
                <button className="user-search">Search</button>
            </form>

            <div className="user-letters">
                {LETTERS.map((letter) => (
                    <button key={letter} type="button" aria-pressed={filters.prefix === letter} onClick={() => search({ ...draft, prefix: letter })}>
                        {letter}
                    </button>
                ))}
            </div>

            <div aria-live="polite">
                {loading && <p className="user-message">Loading...</p>}
                {status === "error" && <p className="user-message">Could not load users. Try again.</p>}
                {status === "done" && users.length === 0 && <p className="user-message">No users found. Try another prefix or fewer filters.</p>}
            </div>

            <div className="user-grid">
                {shown.map((user) => <UserListCard key={user.userid} user={user} />)}
            </div>

            {users.length > 0 && (
                <div className="user-pages">
                    <button type="button" onClick={() => setPage(page - 1)} disabled={page === 0 || loading}>Previous</button>
                    <span>Page {page + 1}</span>
                    <button type="button" onClick={handleNext} disabled={loading || (onLastPage && !hasMore)}>Next</button>
                </div>
            )}
        </div>
    );
}

export default UserListBlock;