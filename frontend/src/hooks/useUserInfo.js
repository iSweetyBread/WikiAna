export default function useInternalArticleLinkInfo(username) {
    return async () => {
        try {
            window.open(`/user/${encodeURIComponent(username)}/info/`, "_blank", "noopener,noreferrer");
        } catch (err) {
            console.error(err);
        }
    };
}