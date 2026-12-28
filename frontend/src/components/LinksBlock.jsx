import React, { useEffect, useState } from "react";
import "./LinksBlock.css"
import InternalArticleLink from "./InternalArticleLink";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

function LinksBlock({ title }){
    const [links, setLinks] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const controller = new AbortController();

        async function fetchLinks(){
            try{
                const response = await fetch(
                    `${API_URL}/article/${encodeURIComponent(title)}/links/`,
                    { signal: controller.signal }
                );
                if (!response.ok) throw new Error("Could not fetch article's internal links");

                const data = await response.json();
                setLinks(data);
            }catch(err){
                if (err.name !== "AbortError") setError(err.message);
            }finally{
                if (!controller.signal.aborted) setLoading(false);
            }
        }

        fetchLinks();
        return () => controller.abort();
    }, [title]);

    if (loading) return <p>Loading internal article links...</p>
    if (error) return <p>Error: {error}</p>

    return (
        <div className="article-list-card">
            <div className="list-header">
                <div>
                    <span className="subtitle">INTERNAL WIKIPEDIA LINKS</span>
                    <h2>Articles</h2>
                </div>
                <span className="article-count">{links.length} results</span>
            </div>

            <div className="article-list-container">
                {links.length > 0 ? (
                    links.map((link, index) => (
                        <InternalArticleLink key={link.url || index} url={link.url} title={link.title} />))
                ) : (
                    <p className="empty-state">No internal links found</p>
                )}
            </div>
        </div>
    );
}

export default LinksBlock;