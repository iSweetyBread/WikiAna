import React from "react";
import "./InternalArticleLink.css";
import useCategoryArticles from "../hooks/useCategoryArticles";

function ArticleCategoryLink({ category }) {
    const goToArticleList = useCategoryArticles(category);

    return (
        <div className="article-link">
            <div className="article-title">{category}</div>

            <div className="article-actions">
                <button type="button" className="info-button" onClick={goToArticleList}>Browse Category</button>
            </div>
        </div>
    );
}

export default ArticleCategoryLink;