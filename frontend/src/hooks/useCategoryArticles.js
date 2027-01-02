function useCategoryArticles(category) {
    return () => {
        const params = new URLSearchParams({ categories: category });
        window.open(`/articles?${params}`);
    };
}

export default useCategoryArticles;