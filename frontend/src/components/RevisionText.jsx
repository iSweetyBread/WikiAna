import React, { useEffect, useMemo, useRef, useState } from "react";
import { diffWordsWithSpace } from "diff";

function RevisionText({ text, previousText }) {
    const [open, setOpen] = useState(false);
    const [highlight, setHighlight] = useState(false);
    const preRef = useRef(null);
    const canCompare = previousText !== undefined;

    const parts = useMemo(() => {
        if (!open || !highlight || !canCompare || text === undefined) return null;
        return diffWordsWithSpace(previousText, text, { timeout: 3000 });
    }, [open, highlight, canCompare, previousText, text]);

    const changed = parts?.some((part) => part.added || part.removed);

    useEffect(() => {
        const first = preRef.current?.querySelector("ins, del");
        if (first) preRef.current.scrollTop = Math.max(first.offsetTop - 60, 0);
    }, [parts]);

    if (text === undefined) return (<p className="empty-state">Revision text is not available</p>);

    const renderPart = (part, index) => {
        if (part.added) return <ins key={index}>{part.value}</ins>;
        if (part.removed) return <del key={index}>{part.value}</del>;
        return part.value;
    };

    return (
        <div className="revision-text">
            <button type="button" className="export-button" aria-expanded={open} onClick={() => setOpen(!open)}>
                {open ? "Hide full text" : "Show full text"}
            </button>
            {open && (
                <>
                    <label className="history-toggle">
                        <input type="checkbox" checked={highlight && canCompare} disabled={!canCompare} onChange={(e) => setHighlight(e.target.checked)} />
                        Highlight changes
                    </label>
                    {!canCompare && <p className="empty-state">The previous version is not in these results, so changes can't be shown.</p>}
                    {parts === undefined && <p className="form-error">These versions differ too much to compare here.</p>}
                    {parts && !changed && <p className="empty-state">The text did not change in this revision.</p>}
                    <pre ref={preRef}>{parts ? parts.map(renderPart) : text}</pre>
                </>
            )}
        </div>
    );
}

export default RevisionText;