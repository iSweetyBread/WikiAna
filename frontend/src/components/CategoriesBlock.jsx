import React, { useEffect, useState } from "react";
import "./LinksBlock.css";
import ArticleCategoryLink from "./ArticleCategoryLink";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

function CategoriesBlock({ title }) {
    const [includeHidden, setIncludeHidden] = useState(false);
    const [result, setResult] = useState({ key: null, items: [], error: "" });
    const key = `${title}|${includeHidden}`;
    const loading = result.key !== key;

    useEffect(() => {
        const controller = new AbortController();

        async function fetchCategories() {
            try {
                const response = await fetch(
                    `${API_URL}/article/${encodeURIComponent(title)}/categories/?include_hidden=${includeHidden}`,
                    { signal: controller.signal }
                );
                if (!response.ok) throw new Error("Could not fetch article's categories");

                const data = await response.json();
                if (!Array.isArray(data)) throw new Error("Unexpected response");

                setResult({ key, items: data, error: "" });
            } catch (err) {
                if (err.name !== "AbortError") setResult({ key, items: [], error: err.message });
            }
        }

        fetchCategories();
        return () => controller.abort();
    }, [title, includeHidden, key]);

    return (
        <div className="article-list-card">
            <div className="list-header">
                <div>
                    <span className="subtitle">WIKIPEDIA CATEGORIES</span>
                    <h2>Categories</h2>
                </div>
                {!loading && !result.error && (
                    <span className="article-count">{result.items.length} results</span>
                )}
            </div>

            <label className="hidden-toggle">
                <input type="checkbox" checked={includeHidden} onChange={(e) => setIncludeHidden(e.target.checked)} />
                Include technical categories
            </label>

            <div className="article-list-container">
                {loading && <p>Loading categories...</p>}
                {!loading && result.error && <p>Error: {result.error}</p>}
                {!loading && !result.error && result.items.length === 0 && (
                    <p className="empty-state">No categories found</p>
                )}
                {!loading && result.items.map((item) => (
                    <ArticleCategoryLink key={item.title} category={item.title.replace(/^Category:/, "")} />
                ))}
            </div>
        </div>
    );
}

export default CategoriesBlock;