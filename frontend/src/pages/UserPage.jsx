import React from "react";
import { useParams } from "react-router-dom";
import ExpandableBlock from "../components/ExpandableBlock";
import "./ArticlePage.css";
import UserInfoBlock from "../components/UserPageInfoBlock";

const blocks = [
    {
        id: "info",
        title: "Basic information",
        component: UserInfoBlock,
        defaultExpanded: true,
    },
];

function UserPage() {
    const { username } = useParams();

    return (
        <div className="article-container">
            <header className="article-header">
                <h1>{username}</h1>
            </header>

            <div className="article-blocks">
                {blocks.map((block) => (
                    <ExpandableBlock key={`${username}-${block.id}`} title={block.title} ContentComponent={block.component} defaultExpanded={block.defaultExpanded} contentProps={{ username }} />
                ))}
            </div>
        </div>
    );
}

export default UserPage;