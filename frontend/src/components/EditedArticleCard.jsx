import React from "react";
import "./ArticleCard.css";
import "./EditedArticleCard.css";
import useArticleInfo from "../hooks/useArticleInfo";

function EditedArticleCard({ rank, title, edits }) {
    const goGetInfo = useArticleInfo(title);
    const url = `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`;

    return (
        <li className="article-link">
            <span className="edited-rank">{rank}</span>
            <div className="article-title">
                {title}
                <span className="edited-count">{edits.toLocaleString()} {edits === 1 ? "edit" : "edits"}</span>
            </div>

            <div className="article-actions">
                <a className="view-button" href={url} target="_blank" rel="noopener noreferrer">Visit Article ↗</a>
                <button type="button" className="info-button" onClick={goGetInfo}>Get Info</button>
            </div>
        </li>
    );
}

export default EditedArticleCard;