import React from "react";
import { useParams } from "react-router-dom";
import ExpandableBlock from "../components/ExpandableBlock";
import "./ArticlePage.css";
import InfoBlock from "../components/InfoBlock";
import LinksBlock from "../components/LinksBlock";
import ContributorsBlock from "../components/ContributorsBlock";
import RevisionsBlock from "../components/RevisionsBlock";
import ViewsBlock from "../components/ViewsBlock";
import CategoriesBlock from "../components/CategoriesBlock";
import TimeSeriesBlock from "../components/TimeSeriesBlock";
import TopEditorsByTimeBlock from "../components/TopEditorsByTimeBlock";
import TopEditorsBlock from "../components/TopEditorsBlock";
import EditSizeBlock from "../components/EditSizeBlock";
import TargetChangesBlock from "../components/TargetChangesBlock";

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
    {
        id: "revisions",
        title: "Revision history",
        component: RevisionsBlock,
        defaultExpanded: false,
    },
    {
        id: "views",
        title: "Page views heatmap",
        component: ViewsBlock,
        defaultExpanded: false
    },
    {
        id: "categories",
        title: "Article categories",
        component: CategoriesBlock,
        defaultExpanded: false
    },
    {
        id: "timeseries",
        title: "Edits over time",
        component: TimeSeriesBlock,
        defaultExpanded: false,
    },
    {
        id: "top-editors",
        title: "Top editors by time",
        component: TopEditorsByTimeBlock,
        defaultExpanded: false,
    },
    {
        id: "top-editors-all",
        title: "Top editors",
        component: TopEditorsBlock,
        defaultExpanded: false,
    },
    {
        id: "edit-size",
        title: "Edit size analysis",
        component: EditSizeBlock,
        defaultExpanded: false,
    },
    {
        id: "target-changes",
        title: "Track text changes",
        component: TargetChangesBlock,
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