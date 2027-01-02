import React, { useEffect, useState } from "react";
import "./InfoBlock.css"

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

function InfoBlock({ title }){
    const [info, setInfo] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const controller = new AbortController();

        async function fetchInfo(){
            try{
                const response = await fetch(
                    `${API_URL}/article/${encodeURIComponent(title)}/info/`,
                    { signal: controller.signal }
                );
                if (!response.ok) throw new Error("Could not fetch article summary");

                const data = await response.json();
                setInfo(data);
            }catch(err){
                if (err.name !== "AbortError") setError(err.message);
            }finally{
                if (!controller.signal.aborted) setLoading(false);
            }
        }

        fetchInfo();
        return () => controller.abort();
    }, [title]);

    if (loading) return <p>Loading basic information...</p>
    if (error) return <p>Error: {error}</p>

    const formatDate = (date) => { return new Date(date).toLocaleString("en-GB");};
    const formatNumber = (number) => {return new Intl.NumberFormat().format(number);};

    return (
        <div className="article-card">
            <div className="header">
                <div>
                    <span className="subtitle">WIKIPEDIA ARTICLE</span>
                    <h1>{info.title}</h1>
                </div>
                <span className="page-id">
                    ID: {info.pageid}
                </span>
            </div>

            <div className="section">
                <h2>Article Information</h2>

                <div className="info-grid">
                    <div className="info-item">
                        <span className="label">Content Model</span>
                        <span className="value">{info.contentmodel}</span>
                    </div>

                    <div className="info-item">
                        <span className="label">Language</span>
                        <span className="value">{info.pagelanguage}</span>
                    </div>

                    <div className="info-item">
                        <span className="label">Article Length</span>
                        <span className="value">{formatNumber(info.length)} bytes</span>
                    </div>

                    <div className="info-item">
                        <span className="label">Last Updated</span>
                        <span className="value">{formatDate(info.touched)}</span>
                    </div>
                </div>
            </div>

            <div className="section">
                <h2>Protection</h2>

                {info.protection.length > 0 ? (
                    <div className="protection-list">
                        {info.protection.map((item, index) => (
                            <div className="protection-item" key={index}>
                                <div className="protection-header">
                                    <span className="protection-type">{item.type.toUpperCase()}</span>
                                    <span className="protection-level">{item.level}</span>
                                </div>

                                <div className="protection-expiry">Expiry: {item.expiry === "infinity" ? "Never" : formatDate(item.expiry)}</div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="empty-state">No protection applied</p>
                )}
            </div>

            <div className="section">
                <h2>Restriction Types</h2>

                <div className="tags">
                    {info.restrictiontypes.length > 0 ? (
                        info.restrictiontypes.map((type) => (<span className="tag" key={type}>{type}</span>
                        ))
                    ) : (
                        <span className="empty-state">None</span>
                    )}
                </div>
            </div>

            <div className="section">
                <h2>Watchlist Statistics</h2>

                <div className="info-grid">
                    <div className="info-item">
                        <span className="label">Watchers</span>
                        <span className="value">{formatNumber(info.watchers ?? 0)}</span>
                    </div>

                    <div className="info-item">
                        <span className="label">Visiting Watchers</span>
                        <span className="value">{formatNumber(info.visitingwatchers ?? 0)}</span>
                    </div>
                </div>
            </div>

            <div className="section url-section">
                <h2>Article URL</h2>

                <a href={info.fullurl} target="_blank" rel="noopener noreferrer">{info.fullurl}</a>
            </div>

            <div className="actions">
                <button className="edit-button" onClick={() => window.open(info.editurl, "_blank", "noopener,noreferrer")}>Edit Article ↗</button>
                <a className="view-button" href={info.canonicalurl} target="_blank" rel="noopener noreferrer"><p>View Article</p></a>
            </div>
        </div>
    );
}

export default InfoBlock;