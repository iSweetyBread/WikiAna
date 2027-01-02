import React, { useState } from "react";
import useUserInfo from "../hooks/useUserInfo";
import "./UserListCard.css";
import "./BlockedUserListCard.css";

const FLAGS = {
    partial: "Partial block",
    nocreate: "Account creation disabled",
    autoblock: "Autoblock enabled",
    noemail: "Email disabled",
    anononly: "Logged-out users only",
    automatic: "Automatic block",
    allowusertalk: "Can edit own talk page",
    hidden: "Username hidden",
};

const formatDate = (date) => {
    if (!date) return "Unknown";
    if (date === "infinity") return "Never";
    return `${new Date(date).toLocaleString("en-GB", { timeZone: "UTC" })} UTC`;
};

const toText = (html) => new DOMParser().parseFromString(html, "text/html").body.textContent;

function BlockedUserListCard({ block }) {
    const [open, setOpen] = useState(false);
    const goGetInfo = useUserInfo(block.user);

    const reason = block.parsedreason ? toText(block.parsedreason) : block.reason;
    const flags = Object.keys(FLAGS).filter((key) => key in block).map((key) => FLAGS[key]);
    const { pages = [], namespaces = [], actions = [] } = block.restrictions ?? {};

    const details = [
        ["Reason", reason || "Not given"],
        ["Blocked by", block.by ?? "Hidden"],
        ["Duration", block["duration-l10n"]],
        ["Flags", flags.join(", ")],
        ["IP range", block.rangestart && `${block.rangestart} to ${block.rangeend}`],
        ["Restricted pages", pages.map((page) => page.title).join(", ")],
        ["Restricted namespaces", namespaces.join(", ")],
        ["Restricted actions", actions.join(", ")],
        ["Block ID", block.id],
    ].filter(([, value]) => value);

    return (
        <div className="user-card blocked-card">
            <div className="blocked-card-top">
                <div className="user-card-text">
                    <div className="user-card-name">{block.user ?? "Hidden or automatic block"}</div>
                    <div className="user-card-meta">
                        {block.userid > 0 && <span>ID {block.userid}</span>}
                        <span>Blocked {formatDate(block.timestamp)}</span>
                        <span>Expires: {formatDate(block.expiry)}</span>
                    </div>
                </div>
                {block.userid > 0 && (
                    <button type="button" className="user-card-button" onClick={goGetInfo}>Get Info</button>
                )}
            </div>

            <button type="button" className="blocked-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
                {open ? "Hide block details" : "Show block details"}
            </button>

            {open && (
                <dl className="blocked-details">
                    {details.map(([label, value]) => (
                        <div key={label}>
                            <dt>{label}</dt>
                            <dd>{value}</dd>
                        </div>
                    ))}
                </dl>
            )}
        </div>
    );
}

export default BlockedUserListCard;