import React from "react";
import "./InternalArticleLink.css"
import useArticleInfo from "../hooks/useArticleInfo";

function InternalArticleLink({ title, url }){
    const goGetInfo = useArticleInfo(title);

    return (
        <div className="article-link">
            <div className="article-title">{title}</div>

            <div className="article-actions">
                <a className="view-button" href={url} target="_blank" rel="noopener noreferrer">Visit Article ↗</a>
                <button className="info-button" onClick={goGetInfo}>Get Info</button>
            </div>
        </div>
    );
}

export default InternalArticleLink;