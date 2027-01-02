import React, { useEffect, useRef, useState } from "react";
import ArticleCard from "../components/ArticleCard";
import { useSearchParams } from "react-router-dom";
import "./ArticleList.css";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const cleanCategory = (value) => value.trim().replace(/^category:/i, "").trim();

function ArticleList() {
    const [draft, setDraft] = useState("");
    const [categories, setCategories] = useState([]);
    const [limit, setLimit] = useState("10");
    const [list, setList] = useState({ status: "idle", heading: "", items: [], error: "" });
    const request = useRef(null);
    const [searchParams] = useSearchParams();

    useEffect(() => () => request.current?.abort(), []);

    const loadArticles = async (url, params, heading) => {
        request.current?.abort();
        const controller = new AbortController();
        request.current = controller;
        setList({ status: "loading", heading, items: [], error: "" });

        try {
            const response = await fetch(
                `${API_URL}${url}?${params}`, 
                { signal: controller.signal }
            );
            if (!response.ok) throw new Error("Request failed");

            const data = await response.json();
            if (!Array.isArray(data)) throw new Error("Unexpected response");

            setList({ status: "done", heading, items: data, error: "" });
        } catch (err) {
            if (err.name !== "AbortError") {
                setList({ status: "error", heading, items: [], error: "Could not load articles. Try again." });
            }
        }
    };

    const withDraft = () => {
        const name = cleanCategory(draft);
        return name && !categories.includes(name) ? [...categories, name] : categories;
    };

    const addDraft = () => {
        setCategories(withDraft());
        setDraft("");
    };

    const handleKeyDown = (e) => {
        if (e.key === "Enter" && draft.trim()) {
            e.preventDefault();
            addDraft();
        }
    };

    const searchByCategories = (selected) => {
        const params = new URLSearchParams();
        selected.forEach((name) => params.append("categories", name));
        loadArticles("/page_explorer/by_categories/", params, `Articles in ${selected.join(", ")}`);
    };

    useEffect(() => {
        const fromUrl = searchParams.getAll("categories").map(cleanCategory).filter(Boolean);
        if (fromUrl.length === 0) return;
        setCategories(fromUrl);
        setDraft("");
        searchByCategories(fromUrl);
    }, [searchParams]);

    const handleSearch = (e) => {
        e.preventDefault();
        const selected = withDraft();
        if (selected.length === 0) return;
        addDraft();
        searchByCategories(selected);
    };


    const handleTop = (e) => {
        e.preventDefault();
        const params = new URLSearchParams({ limit });
        loadArticles('/page_explorer/top_pages/', params, `Top ${limit} articles`);
    };

    return (
        <main className="article-list-page">
            <h1>Explore articles</h1>

            <form className="category-form" onSubmit={handleSearch}>
                <input type="text" className="category-input" placeholder="Type a category and press Enter" value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={handleKeyDown}/>
                <button className="primary-button" disabled={!categories.length && !cleanCategory(draft)}>Search</button>
            </form>

            {categories.length > 0 && (
                <ul className="category-chips">
                    {categories.map((name) => (
                        <li key={name}>
                            <button type="button" onClick={() => setCategories(categories.filter((c) => c !== name))}>{name}<span>×</span></button>
                        </li>
                    ))}
                </ul>
            )}

            <form className="top-form" onSubmit={handleTop}>
                <label>
                    Number of articles
                    <input type="number" min="1" max="100" required value={limit} onChange={(e) => setLimit(e.target.value)} />
                </label>
                <button className="secondary-button">Show top articles</button>
            </form>

            <section className="article-results" aria-live="polite">
                {list.status === "idle" && (
                    <p className="results-message">Search by category or show the top articles.</p>
                )}
                {list.status !== "idle" && <h2>{list.heading}</h2>}
                {list.status === "loading" && <p className="results-message">Loading...</p>}
                {list.status === "error" && <p className="results-message">{list.error}</p>}
                {list.status === "done" && list.items.length === 0 && (
                    <p className="results-message">No articles found. Check the category spelling.</p>
                )}
                {list.items.map((article) => (
                    <ArticleCard key={article.pageid ?? article.title} title={article.title} count={article.count} />
                ))}
            </section>
        </main>
    );
}

export default ArticleList;