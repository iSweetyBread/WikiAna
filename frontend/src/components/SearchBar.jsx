import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./SearchBar.css";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

function SearchBar() {
    const [query, setQuery] = useState('');
    const [result, setResult] = useState({ query: '', items: [], error: '' });

    const navigate = useNavigate();
    const trimmed = query.trim();
    const isSearching = trimmed.length >= 2;
    const loading = isSearching && result.query !== trimmed;

    useEffect(() => {
        if (trimmed.length < 2) return;

        const controller = new AbortController();

        const timeout = setTimeout(async () => {
            try{
                const response = await fetch(
                    `${API_URL}/page_explorer/open_search/?search_query=${encodeURIComponent(trimmed)}`,
                    { signal: controller.signal }
                );

                if (!response.ok) throw new Error("Search request failed");

                const data = await response.json();
                if (!Array.isArray(data)) throw new Error("Unexpected response");

                setResult({ query: trimmed, items: data, error: '' });
            }catch(err){
                if (err.name !== "AbortError"){
                    setResult({ query: trimmed, items: [], error: "Could not retrieve suggestions" });
                }
            }
        }, 400);

        return () => {
            clearTimeout(timeout);
            controller.abort();
        };
    }, [trimmed]);

    const handleSuggestionClick = (suggestion) => {
        navigate(`/article/${encodeURIComponent(suggestion.title)}/info/`);
    };

    return (
        <div className="search-container">
            <input type="text" className="search-input" placeholder="Search..." value={query} onChange={(e) => setQuery(e.target.value)} />
            {isSearching && (
                <div className="suggestions-container">
                    {loading && 
                        <div className="suggestion-message">Searching...</div>
                    }
                    {!loading && result.error && 
                        <div className="suggestion-message">{result.error}</div>
                    }
                    {!loading && !result.error && result.items.length === 0 && (
                        <div className="suggestion-message">No results found</div>)
                    }
                    {!loading && result.items.map((suggestion) => (
                        <div key={suggestion.title} className="suggestion-item" onClick={() => handleSuggestionClick(suggestion)}>{suggestion.title}</div>
                    ))}
                </div>
            )}
        </div>
    );
}

export default SearchBar;