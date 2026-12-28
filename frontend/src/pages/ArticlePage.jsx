import React from "react";
import { useParams } from "react-router-dom";
import ExpandableBlock from "../components/ExpandableBlock";
import "./ArticlePage.css";
import InfoBlock from "../components/InfoBlock";

const blocks = [
    {
        id: "info",
        title: "Basic information",
        component: InfoBlock,
        defaultExpanded: true,
    },
];

function ArticlePage() {
    const { title } = useParams();

    console.log(title)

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