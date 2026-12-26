"use client";

import { PlayerName, PlayerPhoto } from "./PlayerCard";
import { formatTimeHHMMSS } from "@/lib/format/formatDateTime";

export default function LatestCapturesSection({
    currentHunters,
    currentTargets,
    latestCaptures,
    conventionId,
}) {
    return (
        <section className="flex h-full min-h-0 w-full flex-col">
            <p className="eyebrow mb-[1.5vh] shrink-0 text-center text-[clamp(1.75rem,2.4vw,2.75rem)] font-bold leading-none tracking-wide">
                Latest captures
            </p>
            {!Array.isArray(currentHunters) || currentHunters.length === 0 ? (
                <div className="flex flex-1 items-center justify-center">
                    <p className="text-2xl text-parchment/50">No recent captures yet.</p>
                </div>
            ) : (
                // Always three rows, so cards keep their size with fewer captures
                <div className="grid min-h-0 w-full flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[repeat(3,minmax(0,1fr))] gap-[1.8vh]">
                    {currentHunters.map((hunter, index) => {
                        const target = currentTargets?.[index];
                        const captureTime = latestCaptures?.[index]?.capture_time;
                        const formattedTime = captureTime
                            ? formatTimeHHMMSS(captureTime)
                            : "";

                        return (
                            <div
                                key={`capture-${index}`}
                                className="card-shell flex min-h-0 gap-4 bg-parchment/5 px-5 py-[2.2vh]"
                            >
                                <PlayerPhoto player={hunter} conventionId={conventionId} />

                                {/* Hunter on top, target at the bottom, so both names
                                    can run past the text in the middle */}
                                <div className="flex min-w-0 flex-1 flex-col justify-between">
                                    <PlayerName player={hunter} />

                                    <div className="text-center font-mono leading-tight">
                                        <p className="text-[min(1.35vw,2.4vh)] font-extrabold uppercase tracking-wider text-flare">
                                            has captured
                                        </p>
                                        <p className="mt-[0.4vh] text-[min(1.15vw,2.05vh)] font-semibold text-parchment/70 tabular-nums">
                                            at {formattedTime}
                                        </p>
                                    </div>

                                    <PlayerName player={target} align="right" />
                                </div>

                                <PlayerPhoto player={target} conventionId={conventionId} />
                            </div>
                        );
                    })}
                </div>
            )}
        </section>
    );
}
