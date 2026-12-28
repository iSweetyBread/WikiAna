import React, { useEffect, useState } from "react";
import "./ContributorsBlock.css"
import ContributorCard from "./ContributorCard";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

function ContributorsBlock({ title }) {
    const [contributors, setContributors] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const controller = new AbortController();

        async function fetchContributors() {
            try {
                const response = await fetch(
                    `${API_URL}/article/${encodeURIComponent(title)}/contributors/`,
                    { signal: controller.signal }
                );
                if (!response.ok) throw new Error("Could not fetch article's contributors");

                const data = await response.json();
                setContributors(data);
            } catch (err) {
                if (err.name !== "AbortError") setError(err.message);
            } finally {
                if (!controller.signal.aborted) setLoading(false);
            }
        }

        fetchContributors();
        return () => controller.abort();
    }, [title]);

    if (loading) return <p>Loading article contributors...</p>
    if (error) return <p>Error: {error}</p>

    return (
        <div className="contributors-list-card">
            <div className="list-header">
                <div>
                    <span className="subtitle">ARTICLE'S CONTRIBUTORS</span>
                    <h2>Contributors</h2>
                </div>
                <span className="contributors-count">Registered: {contributors.user_contribs.length} </span>
                <span className="contributors-count">Anonymous: {contributors.anon_contribs}</span>
            </div>

            <div className="contributors-list-container">
                {contributors.user_contribs.length > 0 ? (
                    contributors.user_contribs.map((contributor, index) => (
                        <ContributorCard key={contributor.userid || index} contrib_name={contributor.name} />))
                ) : (
                    <p className="empty-state">No contributors found found</p>
                )}
            </div>
        </div>
    );
}

export default ContributorsBlock;