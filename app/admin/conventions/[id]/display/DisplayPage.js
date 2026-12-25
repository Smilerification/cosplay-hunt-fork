"use client";

import { useState, useCallback, useEffect } from "react";
import Link from "next/link";
import { useAdminSession } from "@/lib/useAdminSession";
import { approvalStatuses, REFRESH_PERIOD } from "@/lib/constants";
import { usePolling } from "@/lib/usePolling";
import { loadCaptures } from "@/app/actions/target";
import { loadPlayers, loadPlayerFromUid } from "@/app/actions/player";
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

        const players = await loadPlayers(conventionId);
        // Loading failed: keep showing the previous data until the next poll
        if (!players) return;

        const playerMap = new Map(
            players.map((p) => [p.app_uid || p.uid, p])
        );
        const leaderboard = players
            .filter((player) => player.approved === approvalStatuses.APPROVED)
            .sort((a, b) => b.score - a.score);

        const captures = await loadCaptures(conventionId);
        if (!captures) return;

        const isApproved = (uid) =>
            playerMap.get(uid)?.approved === approvalStatuses.APPROVED;
        // Only show captures where both the hunter and the target are approved
        const approvedCaptures = captures.filter(
            (capture) =>
                isApproved(capture.hunter_id) && isApproved(capture.target_id)
        );
        const latestCaptures = approvedCaptures
            .sort((a, b) => new Date(b.capture_time) - new Date(a.capture_time))
            .slice(0, 3);

        const hunterIds = latestCaptures?.map((c) => c.hunter_id) ?? [];
        const targetIds = latestCaptures?.map((c) => c.target_id) ?? [];

        const fetchedHunters = await loadPlayerFromUid(hunterIds);
        const fetchedTargets = await loadPlayerFromUid(targetIds);

        const uniqueHunters = Array.isArray(fetchedHunters)
            ? fetchedHunters
            : fetchedHunters
                ? [fetchedHunters]
                : [];
        const uniqueTargets = Array.isArray(fetchedTargets)
            ? fetchedTargets
            : fetchedTargets
                ? [fetchedTargets]
                : [];

        const hunters = hunterIds.map(
            (id) =>
                uniqueHunters.find((player) => (player.app_uid || player.uid) === id) ||
                null
        );

        const targets = targetIds.map(
            (id) =>
                uniqueTargets.find((player) => (player.app_uid || player.uid) === id) ||
                null
        );

        setLeaderBoard(Array.isArray(leaderboard) ? leaderboard : []);
        setCaptures(Array.isArray(latestCaptures) ? latestCaptures : []);
        setHunters(Array.isArray(hunters) ? hunters : hunters ? [hunters] : []);
        setTargets(Array.isArray(targets) ? targets : targets ? [targets] : []);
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
