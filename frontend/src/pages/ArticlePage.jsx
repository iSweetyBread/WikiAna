import React from "react";
import { useParams } from "react-router-dom";
import ExpandableBlock from "../components/ExpandableBlock";
import "./ArticlePage.css";
import InfoBlock from "../components/InfoBlock";
import LinksBlock from "../components/LinksBlock";
import ContributorsBlock from "../components/ContributorsBlock";

const blocks = [
    {
        id: "info",
        title: "Basic information",
        component: InfoBlock,
        defaultExpanded: true,
    },
    {
        id: "links",
        title: "Internal article links",
        component: LinksBlock,
        defaultExpanded: false,
    },
    {
        id: "contributors",
        title: "Article contributors",
        component: ContributorsBlock,
        defaultExpanded: false,
    },
];

function ArticlePage() {
    const { title } = useParams();

    return (
        <div className="article-container">
            <header className="article-header">
                <h1>{title}</h1>
            </header>

            <div className="article-blocks">
                {blocks.map((block) => (
                    <ExpandableBlock key={`${title}-${block.id}`} title={block.title} ContentComponent={block.component} defaultExpanded={block.defaultExpanded} contentProps={{title}}/>
                ))}
            </div>
        </div>
    );
}

export default ArticlePage;