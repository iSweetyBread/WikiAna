import { diffChars, diffWordsWithSpace } from "diff";

export const THRESHOLDS = { strict: 1.0, low: 0.9, medium: 0.8, high: 0.7 };
const CONTEXT = 40;

export function textsMatch(candidate, target, threshold, caseSensitive) {
    if (!caseSensitive) {
        candidate = candidate.toLowerCase();
        target = target.toLowerCase();
    }
    if (threshold >= 1) return candidate === target;

    const total = candidate.length + target.length;
    if (total === 0 || (2 * Math.min(candidate.length, target.length)) / total < threshold) return false;

    const common = diffChars(candidate, target)
        .filter((part) => !part.added && !part.removed)
        .reduce((sum, part) => sum + part.value.length, 0);
    return (2 * common) / total >= threshold;
}

export function getChanges(oldText, newText) {
    const parts = diffWordsWithSpace(oldText, newText, { timeout: 2000 });
    if (!parts) return null;

    const changes = [];
    let current = null;
    let gap = "";
    let position = 0;

    for (const part of parts) {
        if (part.added || part.removed) {
            if (!current) {
                current = { old: "", new: "", start: position, end: position };
            } else {
                current.old += gap;
                current.new += gap;
            }
            gap = "";
            if (part.removed) current.old += part.value;
            else current.new += part.value;
        } else if (current && !part.value.trim() && !part.value.includes("\n")) {
            gap = part.value;
        } else if (current) {
            changes.push(current);
            current = null;
            gap = "";
        }
        if (!part.removed) position += part.value.length;
        if (current && !gap) current.end = position;
    }
    if (current) changes.push(current);

    return changes.map((change) => ({
        ...change,
        before: newText.slice(Math.max(change.start - CONTEXT, 0), change.start),
        after: newText.slice(change.end, change.end + CONTEXT),
    }));
}

export function findChanges(oldText, newText, { target, replacement, threshold, changeThreshold, caseSensitive }) {
    if (threshold === "strict") {
        const has = caseSensitive ? oldText.includes(target) : oldText.toLowerCase().includes(target.toLowerCase());
        if (!has) return [];
    }
    const changes = getChanges(oldText, newText);
    return changes && changes.filter((change) =>
        textsMatch(change.old.trim(), target, THRESHOLDS[threshold], caseSensitive) &&
        (!replacement || textsMatch(change.new.trim(), replacement, THRESHOLDS[changeThreshold || threshold], caseSensitive))
    );
}