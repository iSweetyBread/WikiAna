import React, { useEffect, useRef, useState } from "react";
import TopEditorCard from "./TopEditorCard";
import "./UserListBlock.css";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

function TopEditorListBlock() {
    const [limit, setLimit] = useState("10");
    const [list, setList] = useState({ status: "loading", items: [] });
    const request = useRef(null);

    const load = async (count) => {
        request.current?.abort();
        const controller = new AbortController();
        request.current = controller;
        setList({ status: "loading", items: [] });

        try {
            const response = await fetch(`${API_URL}/global/users/top_editor/?limit=${count}`, { signal: controller.signal });
            if (!response.ok) throw new Error("Request failed");
            const data = await response.json();
            if (!Array.isArray(data)) throw new Error("Unexpected response");
            setList({ status: "done", items: data });
        } catch (err) {
            if (err.name !== "AbortError") setList({ status: "error", items: [] });
        }
    };

    useEffect(() => {
        load("10");
        return () => request.current?.abort();
    }, []);

    const handleSubmit = (e) => {
        e.preventDefault();
        load(limit);
    };

    return (
        <div>
            <form className="user-controls" onSubmit={handleSubmit}>
                <label>
                    Number of editors
                    <input type="number" min="1" max="100" step="1" required value={limit} onChange={(e) => setLimit(e.target.value)} />
                </label>
                <button className="user-search">Show top editors</button>
            </form>

            <div aria-live="polite">
                {list.status === "loading" && <p className="user-message">Loading...</p>}
                {list.status === "error" && <p className="user-message">Could not load top editors. Try again.</p>}
                {list.status === "done" && list.items.length === 0 && <p className="user-message">No editors found.</p>}
            </div>

            <ol className="top-editors-list top-editor-results">
                {list.items.map((editor, index) => (
                    <TopEditorCard key={editor.username} rank={index + 1} user={editor.username} edits={editor.editcount} />
                ))}
            </ol>
        </div>
    );
}

export default TopEditorListBlock;