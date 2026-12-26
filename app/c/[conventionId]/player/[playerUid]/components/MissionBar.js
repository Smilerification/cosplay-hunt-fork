"use client";

import { useEffect, useState } from "react";
import { UserRound, ChevronRight, Minus, Check, X } from "lucide-react";
import { approvalStatuses, approvalStatusLabels } from "@/lib/constants";
import { formatPlayerCode } from "@/lib/format/formatPlayerCode";
import Avatar from "@/components/ui/Avatar";

// ---------------------------------------------------------------------------
// Status badge configuration
// ---------------------------------------------------------------------------
const STATUS_STYLES = {
    [approvalStatuses.PENDING]: {
        label: "Pending approval",
        bg: "bg-amber-500",
        Icon: Minus,
    },
    [approvalStatuses.APPROVED]: {
        label: "Approved",
        bg: "bg-emerald-500",
        Icon: Check,
    },
    [approvalStatuses.REJECTED]: {
        label: "Rejected",
        bg: "bg-rose-500",
        Icon: X,
    },
};

// ---------------------------------------------------------------------------
// Top mission bar
// ---------------------------------------------------------------------------
export function MissionBar({ hunter, score, photoUrl, onOpenProfile }) {
    const [photoVersion, setPhotoVersion] = useState(0);

    useEffect(() => {
        setPhotoVersion((prev) => prev + 1);
    }, [photoUrl]);

    const isInvisible = Boolean(hunter?.invisible);
    const statusKey = hunter?.approved ?? approvalStatuses.PENDING;
    const status = STATUS_STYLES[statusKey] ?? STATUS_STYLES[approvalStatuses.PENDING];
    const StatusIcon = status.Icon;

    return (
        <header className="sticky top-0 z-30 flex items-center gap-2.5 border-b border-parchment/10 bg-ink/90 px-4 pb-2.5 pt-[calc(10px+env(safe-area-inset-top))] backdrop-blur-md">
            <button
                onClick={onOpenProfile}
                aria-label="Open your hunter profile"
                className="flex cursor-pointer items-center gap-2.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare/50"
            >
                <Avatar
                    key={`mission-avatar-${photoVersion}`}
                    src={isInvisible ? null : (photoUrl || null)}
                    name={isInvisible ? hunter?.name : hunter?.character}
                    className="h-9 w-9 rounded-full text-[11px]"
                />
                <span className="rounded-lg border border-parchment/10 bg-ink-light px-2.5 py-1 font-mono text-[15px] tracking-wide text-parchment">
                    Your code: {formatPlayerCode(hunter?.code)}
                </span>

                {/* Profile Status Indicator */}
                <span
                    title={status.label ?? approvalStatusLabels[statusKey]}
                    aria-label={status.label ?? approvalStatusLabels[statusKey]}
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-white shadow-sm ${status.bg}`}
                >
                    <StatusIcon size={12} strokeWidth={3} />
                </span>
            </button>

            <div className="ml-auto flex flex-col items-end leading-none">
                <span className="mb-0.5 font-mono text-[9.5px] uppercase tracking-widest text-parchment/50">
                    Score
                </span>
                <span className="font-mono text-xl text-sage">{score}</span>
            </div>

            <button
                onClick={onOpenProfile}
                aria-label="Your details"
                className="flex cursor-pointer items-center gap-0.5 rounded-full border border-parchment/10 bg-ink-light px-2.5 py-2 text-parchment focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare/50"
            >
                <UserRound size={16} strokeWidth={2.25} />
                <ChevronRight size={14} strokeWidth={2.25} />
            </button>
        </header>
    );
}