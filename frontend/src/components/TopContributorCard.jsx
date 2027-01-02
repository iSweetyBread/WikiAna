import React from "react";
import "./ContributorCard.css";
import "./TopContributorCard.css";
import useUserInfo from "../hooks/useUserInfo";

function TopContributorCard({ rank, user, usertype, edits }) {
    const goGetInfo = useUserInfo(user);

    return (
        <li className="contributor-card">
            <span className="contributor-rank">{rank}</span>
            <div className="contributor-title">{user}</div>
            <span className={`contributor-type ${usertype}`}>{usertype}</span>
            <span className="contributor-edits">{edits.toLocaleString()} {edits === 1 ? "edit" : "edits"}</span>

            <div className="contributor-actions">
                <button type="button" className="info-button" onClick={goGetInfo}>Get Info</button>
            </div>
        </li>
    );
}

export default TopContributorCard;