export default function useArticleInfo(title){
    return async () => {
        try{
            window.open(`/article/${encodeURIComponent(title)}/info/`, "_blank", "noopener,noreferrer");
        }catch(err){
            console.error(err);
        }
    };
}