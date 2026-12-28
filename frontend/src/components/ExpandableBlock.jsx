import React, { useState } from "react";
import "./ExpandableBlock.css";

function ExpandableBlock({title, subtitle, ContentComponent, defaultExpanded=false, contentProps={}}){
    const [expanded, setExpanded] = useState(defaultExpanded);
    const [hasOpened, setHasOpened] = useState(defaultExpanded);

    const toggleExpanded = ()=>{
        if (!hasOpened) setHasOpened(true);
        setExpanded(prev => !prev);
    };

    return (
        <section className="expandable-block">
            <button className="expandable-header" onClick={toggleExpanded} type="button">
                <div className="expandable-heading">
                    <h2>{title}</h2>
                    <p>{subtitle}</p>
                </div>
                <span className="expandable-icon">{expanded ? "=" : "+"}</span>
            </button>
            {hasOpened && (
                <div className="expandable-content" hidden={!expanded}>
                    {ContentComponent && (
                        <ContentComponent {...contentProps} />
                    )}
                </div>
            )}
        </section>
    );
}

export default ExpandableBlock;