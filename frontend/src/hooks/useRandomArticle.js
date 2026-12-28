import { useNavigate } from "react-router-dom";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

export default function useRandomArticle(){
    const navigate = useNavigate();

    return async () => {
        try {
            const response = await fetch(`${API_URL}/page_explorer/random_page/`);
            if (!response.ok) throw new Error("Could not fetch random article");

            const article = await response.json();
            navigate(`/article/${encodeURIComponent(article.title)}/info/`);
        } catch (err) {
            console.error(err);
        }
    };
}