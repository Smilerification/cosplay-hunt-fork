// Animated "", ".", "..", "..." for loading labels. All three dots always take up
// space and only switch their opacity, so the text next to them never moves.
export function LoadingDots() {
    return (
        <span className="loading-dots" aria-hidden="true">
            <span>.</span>
            <span>.</span>
            <span>.</span>
        </span>
    );
}
