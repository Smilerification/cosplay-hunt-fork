"use client";

export function ErrorBubble({
    title,
    subtitle,
    message,
    children,
    className = "",
}) {
    const content = children ?? message;

    if (!content) {
        return null;
    }

    return (
        <div
            role="alert"
            className={`rounded-xl border border-flare/30 bg-flare/10 px-3.5 py-2.5 ${className}`.trim()}
        >
            {title && (
                <p className="font-body text-[11px] font-semibold uppercase tracking-wider text-flare">
                    {title}
                </p>
            )}
            {subtitle && (
                <p className="mt-0.5 font-body text-xs font-medium text-parchment/60">
                    {subtitle}
                </p>
            )}
            <div className={`${title || subtitle ? "mt-0.5" : ""} font-body text-sm leading-relaxed text-parchment/90`.trim()}>
                {content}
            </div>
        </div>
    );
}
