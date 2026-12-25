"use client";

import { useState, useCallback, useEffect } from "react";
import Link from "next/link";
import { useAdminSession } from "@/lib/useAdminSession";
import { approvalStatuses, REFRESH_PERIOD } from "@/lib/constants";
import { usePolling } from "@/lib/usePolling";
import { loadCaptures } from "@/app/actions/target";
import { loadPlayers } from "@/app/actions/player";
import { formatCountdownHHMMSS } from "@/lib/formatDateTime";
import LeaderBoard from "../components/LeaderBoard";

import HowToPlaySection from "./components/HowToPlaySection";
import LatestCapturesSection from "./components/LatestCapturesSection";

export default function ConventionDisplayPage({ convention }) {
    const { session, loading } = useAdminSession();
    const conventionId = convention.id;

    const [leaderBoard, setLeaderBoard] = useState([]);
    const [latestCaptures, setCaptures] = useState([]);
    const [currentTargets, setTargets] = useState([]);
    const [currentHunters, setHunters] = useState([]);
    const [loadFailed, setLoadFailed] = useState(false);

    // Real-time Countdown State
    const [countdown, setCountdown] = useState("00:00:00");

    useEffect(() => {
        if (!convention?.end_date) return;

        const updateCountdown = () => {
            setCountdown(formatCountdownHHMMSS(convention.end_date));
        };

        updateCountdown();
        const interval = setInterval(updateCountdown, 1000);

        return () => clearInterval(interval);
    }, [convention?.end_date]);

    const loadAll = useCallback(async () => {
        if (!session || !conventionId) return;

        let players;
        let captures;
        try {
            [players, captures] = await Promise.all([
                loadPlayers(conventionId),
                loadCaptures(conventionId),
            ]);
        } catch (err) {
            console.error("[DisplayPage] Could not reach the server:", err);
        }

        // Both are empty lists when there is no data, and missing when loading failed.
        // Keep showing the last data then, the next poll tries again
        if (!players || !captures) {
            setLoadFailed(true);
            return;
        }

        const playerMap = new Map(players.map((player) => [player.app_uid, player]));
        const isApproved = (uid) =>
            playerMap.get(uid)?.approved === approvalStatuses.APPROVED;

        const leaderboard = players
            .filter((player) => player.approved === approvalStatuses.APPROVED)
            .sort((a, b) => b.score - a.score);

        // Only show captures where both the hunter and the target are approved
        const latestCaptures = captures
            .filter(
                (capture) =>
                    isApproved(capture.hunter_id) && isApproved(capture.target_id)
            )
            .sort((a, b) => new Date(b.capture_time) - new Date(a.capture_time))
            .slice(0, 3);

        setLeaderBoard(leaderboard);
        setCaptures(latestCaptures);
        setHunters(latestCaptures.map((capture) => playerMap.get(capture.hunter_id)));
        setTargets(latestCaptures.map((capture) => playerMap.get(capture.target_id)));
        setLoadFailed(false);
    }, [conventionId, session]);

    usePolling(loadAll, session ? REFRESH_PERIOD * 1000 : null);

    if (loading || !session) {
        return (
            <div className="flex h-dvh items-center justify-center p-[4vh]">
                <p className="text-xl text-parchment/50">Loading…</p>
            </div>
        );
    }

    return (
        <div className="relative flex h-dvh w-screen flex-col overflow-hidden px-[3.5vw] pt-[2.5vh] pb-[2vh]">
            <p className="eyebrow mb-[1vh] shrink-0 text-[clamp(2rem,3.6vw,3.75rem)] font-black leading-none text-white">
                Cosplay Hunt
            </p>

            <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,35fr)_minmax(0,65fr)]">
                {/* Left Column */}
                <section className="flex h-full min-h-0 min-w-0 flex-col pr-[1.6vw]">
                    <p className="eyebrow mb-[1.5vh] shrink-0 text-center text-[clamp(1.75rem,2.4vw,2.75rem)] font-bold leading-none tracking-wide">
                        Leaderboard
                    </p>

                    <div className="min-h-0 w-full flex-1 overflow-hidden">
                        <LeaderBoard
                            leaderBoard={leaderBoard}
                            displayAmount={10}
                            textSize="text-[min(1.35vw,2.4vh)] leading-tight"
                            isDisplay={true}
                        />
                    </div>

                    <div className="my-[3.5vh] shrink-0">
                        <HowToPlaySection />
                    </div>

                    {/* Countdown */}
                    <div className="card-shell shrink-0 bg-parchment/5 px-4 py-2 font-mono">
                        <p className="text-[min(0.85vw,1.5vh)] font-bold uppercase tracking-[0.25em] text-flare">
                            Time remaining
                        </p>
                        <p className="text-right text-[min(4.2vw,7.5vh)] font-black leading-none tracking-wider text-parchment/75 tabular-nums">
                            {countdown}
                        </p>
                    </div>
                </section>

                {/* Right Column */}
                <div className="h-full min-h-0 min-w-0 border-l border-parchment/15 pl-[1.6vw]">
                    <LatestCapturesSection
                        currentHunters={currentHunters}
                        currentTargets={currentTargets}
                        latestCaptures={latestCaptures}
                        conventionId={conventionId}
                    />
                </div>
            </div>

            {loadFailed && (
                <p
                    role="alert"
                    className="fixed bottom-2 right-4 z-10 rounded-lg border border-flare/30 bg-ink px-3 py-1.5 font-mono text-xs text-flare"
                >
                    Could not load the latest data. Trying again…
                </p>
            )}

            {/* Return Link */}
            <Link
                href={`/admin/conventions/${conventionId}`}
                className="fixed right-4 top-2 z-10 font-mono text-xs text-parchment/50 transition-colors hover:text-parchment"
            >
                ← Return
            </Link>
        </div>
    );
}
