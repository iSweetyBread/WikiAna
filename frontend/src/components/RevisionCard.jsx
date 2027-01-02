import React, { useState } from "react";
import RevisionText from "./RevisionText";

const formatDate = (date) => `${new Date(date).toLocaleString("en-GB", { timeZone: "UTC" })} UTC`;
const formatNumber = (number) => new Intl.NumberFormat().format(number);

const getAccountType = (revision) => {
    if ("temp" in revision) return "Temporary account";
    if ("anon" in revision) return "Anonymous";
    return "Registered";
};

function RevisionCard({ revision, previousText }) {
    const [open, setOpen] = useState(false);

    const fields = [
        ["Author", revision.user ?? "Hidden"],
        ["Account type", "userhidden" in revision ? "Hidden" : getAccountType(revision)],
        ["User ID", revision.userid ?? "Hidden"],
        ["Size", revision.size !== undefined ? `${formatNumber(revision.size)} bytes` : "Unknown"],
        ["Parent revision", revision.parentid || "None (page created)"],
        ["Content model", revision.contentmodel ?? "Unknown"],
        ["Format", revision.contentformat ?? "Unknown"],
        ["SHA-1", revision.sha1 ?? "Hidden"],
    ];

    return (
        <div className="article-card">
            <div className="header">
                <div>
                    <span className="subtitle">REVISION</span>
                    <h2 className="revision-date">{formatDate(revision.timestamp)}</h2>
                </div>
                <span className="page-id">ID: {revision.revid}</span>
            </div>

            <button type="button" className="export-button card-toggle" onClick={() => setOpen(!open)}>
                {open ? "Hide details" : "Show details"}
            </button>

            {open &&
                <>
                    <div className="section">
                        <div className="info-grid">
                            {fields.map(([label, value]) => (
                                <div className="info-item" key={label}>
                                    <span className="label">{label}</span>
                                    <span className="value">{value}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="section">
                        <h2>Comment</h2>
                        {revision.comment ? (
                            <p className="value">{revision.comment}</p>
                        ) : (
                            <p className="empty-state">{"commenthidden" in revision ? "Hidden" : "No comment"}</p>
                        )}
                    </div>

                    <div className="section">
                        <h2>Tags</h2>
                        <div className="tags">
                            {revision.tags?.length > 0 ? (
                                revision.tags.map((tag) => <span className="tag" key={tag}>{tag}</span>)
                            ) : (
                                <span className="empty-state">None</span>
                            )}
                        </div>
                    </div>

                    <RevisionText text={revision["*"]} previousText={previousText} />
                </>
            }
        </div>
    );
}

export default RevisionCard;