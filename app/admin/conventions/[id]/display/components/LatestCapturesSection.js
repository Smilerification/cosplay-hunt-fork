"use client";

import PlayerCard from "./PlayerCard";
import { formatTimeHHMMSS } from "@/lib/formatDateTime";

export default function LatestCapturesSection({
    currentHunters,
    currentTargets,
    latestCaptures,
    conventionId,
}) {
    return (
        <section className="flex h-full min-h-0 w-full flex-col items-center pl-10 text-center">
            <p
                className="eyebrow mb-3 shrink-0 font-bold tracking-wide pb-4"
                style={{ fontSize: "clamp(1.75rem, 2.4vw, 2.75rem)" }}
            >
                Latest captures
            </p>
            <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
                {!Array.isArray(currentHunters) || currentHunters.length === 0 ? (
                    <div className="flex flex-1 items-center justify-center">
                        <p className="text-2xl text-parchment/50">No recent captures yet.</p>
                    </div>
                ) : (
                    currentHunters.map((hunter, index) => {
                        const target = currentTargets?.[index];
                        const captureTime = latestCaptures?.[index]?.capture_time;
                        const formattedTime = captureTime
                            ? formatTimeHHMMSS(captureTime)
                            : "";

                        return (
                            <div
                                key={`capture-${index}`}
                                className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-5 rounded-xl border border-parchment/10 bg-parchment/5 px-5 py-3"
                            >
                                {/* Hunter: Photo outer-left, Name inner-right */}
                                <PlayerCard
                                    player={hunter}
                                    conventionId={conventionId}
                                    align="left"
                                />

                                {/* Middle Capture Badge */}
                                <div className="flex shrink-0 flex-col items-center px-3 font-mono uppercase">
                                    <span
                                        className="font-extrabold tracking-wider text-flare"
                                        style={{ fontSize: "clamp(1.05rem, 1.35vw, 1.7rem)" }}
                                    >
                                        has captured
                                    </span>
                                    <span
                                        className="mt-1 font-semibold normal-case tracking-normal text-parchment/70 tabular-nums"
                                        style={{ fontSize: "clamp(0.95rem, 1.15vw, 1.45rem)" }}
                                    >
                                        at {formattedTime}
                                    </span>
                                </div>

                                {/* Target: Name inner-left, Photo outer-right */}
                                <PlayerCard
                                    player={target}
                                    conventionId={conventionId}
                                    align="right"
                                />
                            </div>
                        );
                    })
                )}
            </div>
        </section>
    );
}
