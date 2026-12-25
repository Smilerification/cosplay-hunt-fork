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
        const playerMap = new Map(
            (players || []).map((p) => [p.app_uid || p.uid, p])
        );
        const leaderboard = players
            .filter((player) => player.approved === approvalStatuses.APPROVED)
            .sort((a, b) => b.score - a.score);

        const captures = await loadCaptures(conventionId);
        const approvedCaptures = (captures || []).filter((capture) => {
            const hunter = playerMap.get(capture.hunter_id);
            return hunter && hunter.approved === approvalStatuses.APPROVED;
        });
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
            <p className="eyebrow mb-2 shrink-0 text-center text-[clamp(2rem,3.6vw,3.75rem)] font-black leading-none">
                Cosplay Hunt
            </p>

            <div className="grid min-h-0 flex-1 grid-cols-2 gap-0">
                {/* Left Column */}
                <section className="flex h-full min-h-0 w-full flex-col border-r border-gray-700 pr-8 text-center">
                    <p
                        className="eyebrow mb-3 shrink-0 font-bold tracking-wide pb-4"
                        style={{ fontSize: "clamp(1.75rem, 2.4vw, 2.75rem)" }}
                    >
                        Leaderboard
                    </p>

                    <div className="min-h-0 w-full flex-1 overflow-hidden">
                        <LeaderBoard
                            leaderBoard={leaderBoard}
                            displayAmount={10}
                            textSize="text-[clamp(0.95rem,1.35vw,1.65rem)] leading-snug"
                            isDisplay={true}
                        />
                    </div>

                    <div className="mt-3 shrink-0">
                        <HowToPlaySection />
                    </div>
                </section>

                {/* Right Column */}
                <div className="flex h-full min-h-0 min-w-0 w-full flex-col pl-8">
                    <LatestCapturesSection
                        currentHunters={currentHunters}
                        currentTargets={currentTargets}
                        latestCaptures={latestCaptures}
                        conventionId={conventionId}
                    />
                </div>
            </div>

            {/* Display-Sized Countdown Footer */}
            <div className="mt-2 shrink-0 border-t-2 border-gray-700 bg-black/40 py-2 text-center">
                <div className="flex flex-col items-center justify-center">
                    <span className="font-mono text-xs font-bold uppercase tracking-[0.25em] text-amber-500/80">
                        TIME REMAINING
                    </span>
                    <span className="font-mono text-[clamp(2.75rem,7.5vh,6.25rem)] font-black leading-none tracking-wider text-white tabular-nums drop-shadow-[0_4px_12px_rgba(0,0,0,0.8)]">
                        {countdown}
                    </span>
                </div>
            </div>

            {/* Return Link */}
            <Link
                href={`/admin/conventions/${conventionId}`}
                className="fixed bottom-3 left-20 z-10 font-mono text-xs text-parchment/50 transition-colors hover:text-parchment"
            >
                ← Return
            </Link>
        </div>
    );
}
