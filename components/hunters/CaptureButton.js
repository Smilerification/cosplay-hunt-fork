"use client";

import { Camera, Check } from "lucide-react";

export function CaptureButton({
    captured,
    onClick,
    onMouseDown,
    disabled = false,
    className = "",
    label = "Capture",
    capturedLabel = "Logged",
}) {
    const isCaptured = Boolean(captured);
    const isDisabled = isCaptured || disabled;

    return (
        <button
            type="button"
            onClick={onClick}
            onMouseDown={onMouseDown}
            disabled={isDisabled}
            className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 font-body text-[14.5px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-ink-light ${isCaptured
                    ? "cursor-default border border-sage/40 bg-sage/10 text-sage opacity-90"
                    : "cursor-pointer bg-flare text-ink hover:bg-flare-dim active:scale-[0.98] focus-visible:ring-flare/50 disabled:cursor-default disabled:opacity-45"
                } ${className}`}
        >
            {isCaptured ? (
                <>
                    <Check size={17} strokeWidth={2.25} />
                    <span>{capturedLabel}</span>
                </>
            ) : (
                <>
                    <Camera size={17} strokeWidth={2.25} />
                    <span>{label}</span>
                </>
            )}
        </button>
    );
}
