import React from "react";
import "./ArticleCard.css";
import useArticleInfo from "../hooks/useArticleInfo";

function ArticleCard({ title, count }) {
    const goGetInfo = useArticleInfo(title);
    const url = `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`;

    return (
        <div className="article-link">
            <div className="article-title">
                {title}
                {count !== undefined && (
                    <span className="article-views">{count.toLocaleString()} views</span>
                )}
            </div>

            <div className="article-actions">
                <a className="view-button" href={url} target="_blank" rel="noopener noreferrer">Visit Article ↗</a>
                <button type="button" className="info-button" onClick={goGetInfo}>Get Info</button>
            </div>
        </div>
    );
}

export default ArticleCard;