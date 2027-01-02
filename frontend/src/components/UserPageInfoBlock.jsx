import React, { useEffect, useState } from "react";
import "./InfoBlock.css";
import "./UserInfoBlock.css";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

async function fetchJson(url, signal, errorMessage) {
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error(errorMessage);
    return response.json();
}

const formatDate = (date) => (date ? new Date(date).toLocaleString("en-GB") : "Unknown");
const formatNumber = (number) => new Intl.NumberFormat().format(number);

const formatExpiry = (expiry) => {
    if (expiry === "infinity") return "Never expires";
    const label = new Date(expiry) < new Date() ? "Expired" : "Expires";
    return `${label}: ${formatDate(expiry)}`;
};

function UserPageInfoBlock({ username }) {
    const [info, setInfo] = useState(null);
    const [languages, setLanguages] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        const baseUrl = `${API_URL}/user/${encodeURIComponent(username)}`;

        async function fetchUser() {
            setLoading(true);
            setError(null);

            try {
                const [infoData, languageData] = await Promise.all([
                    fetchJson(`${baseUrl}/info/`, signal, "Could not fetch user information"),
                    fetchJson(`${baseUrl}/languages/`, signal, "Could not fetch languages").catch(() => null),
                ]);

                if (signal.aborted) return;
                setInfo(infoData);
                setLanguages(Array.isArray(languageData) ? languageData : null);
            } catch (err) {
                if (err.name !== "AbortError") setError(err.message);
            } finally {
                if (!signal.aborted) setLoading(false);
            }
        }

        fetchUser();
        return () => controller.abort();
    }, [username]);

    if (loading) return <p>Loading basic information...</p>;
    if (error) return <p>Error: {error}</p>;

    if ("missing" in info || "invalid" in info) return <p>User not found.</p>;

    const memberships = info.groupmemberships ?? [];
    const implicitGroups = info.implicitgroups ?? [];
    const rights = info.rights ?? [];
    const emailable = "emailable" in info && info.emailable !== false;

    return (
        <div className="article-card">
            <div className="header">
                <div>
                    <span className="subtitle">WIKIPEDIA USER</span>
                    <h1>{info.name}</h1>
                </div>
                <span className="page-id">ID: {info.userid}</span>
            </div>

            <div className="section">
                <h2>User Information</h2>

                <div className="info-grid">
                    <div className="info-item">
                        <span className="label">Edit Count</span>
                        <span className="value">{formatNumber(info.editcount ?? 0)}</span>
                    </div>

                    <div className="info-item">
                        <span className="label">Registered</span>
                        <span className="value">{formatDate(info.registration)}</span>
                    </div>

                    <div className="info-item">
                        <span className="label">Gender</span>
                        <span className="value">{!info.gender || info.gender === "unknown" ? "Not specified" : info.gender}</span>
                    </div>

                    <div className="info-item">
                        <span className="label">Accepts Email</span>
                        <span className="value">{emailable ? "Yes" : "No"}</span>
                    </div>
                </div>
            </div>

            <div className="section">
                <h2>Languages</h2>

                {languages === null ? (
                    <p className="empty-state">Language information could not be loaded.</p>
                ) : languages.length === 0 ? (
                    <p className="empty-state">This user has not declared any language proficiency.</p>
                ) : (
                    <ul className="language-list">
                        {languages.map(({ lang, prof }) => (
                            <li className="language-item" key={`${lang}-${prof}`}>
                                <span className="value">{lang}</span>
                                <span className="tag">{prof}</span>
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            <div className="section">
                <h2>User Groups</h2>

                {memberships.length > 0 ? (
                    <div className="protection-list">
                        {memberships.map((membership) => (
                            <div className="protection-item" key={membership.group}>
                                <div className="protection-header">
                                    <span className="protection-level">{membership.group}</span>
                                </div>
                                <div className="protection-expiry">{formatExpiry(membership.expiry)}</div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="empty-state">No assigned groups</p>
                )}
            </div>

            <div className="section">
                <h2>Automatic Groups</h2>

                <div className="tags">
                    {implicitGroups.length > 0 ? (
                        implicitGroups.map((group) => (
                            <span className="tag" key={group}>{group === "*" ? "everyone" : group}</span>
                        ))
                    ) : (
                        <span className="empty-state">None</span>
                    )}
                </div>
            </div>

            <div className="section">
                <h2>Rights</h2>

                {rights.length > 0 ? (
                    <details className="rights">
                        <summary>Show all {rights.length} rights</summary>
                        <div className="tags">
                            {rights.map((right) => (
                                <span className="tag" key={right}>{right}</span>
                            ))}
                        </div>
                    </details>
                ) : (
                    <p className="empty-state">None</p>
                )}
            </div>
        </div>
    );
}

export default UserPageInfoBlock;