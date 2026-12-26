"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
    formatTextDate,
    formatCompactTime,
    getCountdownParts,
} from "@/lib/format/formatDateTime";

export default function HeroSection({ convention, hunter, serverNow, onJoinClick, onOpenRecoveryModal }) {
    const [imgError, setImgError] = useState(false);

    const formattedDate = formatTextDate(convention?.start_date);
    const startTime = formatCompactTime(convention?.start_date);
    const endTime = formatCompactTime(convention?.end_date);

    // Start from the server time so the first render already shows the correct state
    const [now, setNow] = useState(serverNow);
    const wasCountingDownRef = useRef(false);
    const hasReloadedRef = useRef(false);

    useEffect(() => {
        if (!convention?.start_date) return;

        const targetMs = new Date(convention.start_date).getTime();
        if (Number.isNaN(targetMs)) return;

        const initialNow = Date.now();
        setNow(initialNow);

        if (initialNow < targetMs) {
            wasCountingDownRef.current = true;
        }

        const intervalId = setInterval(() => {
            const current = Date.now();
            setNow(current);

            if (current >= targetMs) {
                clearInterval(intervalId);

                if (wasCountingDownRef.current && !hasReloadedRef.current) {
                    hasReloadedRef.current = true;
                    window.location.reload();
                }
            }
        }, 1000);

        return () => clearInterval(intervalId);
    }, [convention?.start_date]);

    const countdown = getCountdownParts(convention?.start_date, now);

    const handleJoinClick = (e) => {
        if (onJoinClick) {
            onJoinClick(e);
        }
    };

    return (
        <section className="relative flex min-h-[65vh] items-center justify-center overflow-hidden px-4 py-12 sm:min-h-[70vh] sm:px-6 sm:py-16">
            {/* Background */}
            <div className="absolute inset-0">
                <div className="flex h-full w-full items-center justify-center bg-parchment/5">
                    {convention?.id && convention?.logo_url && !imgError && (
                        <img
                            src={`/c/${convention.id}/logo`}
                            alt={convention?.name || ""}
                            onError={() => setImgError(true)}
                            className="h-full w-full object-cover opacity-20 sm:h-auto sm:w-4/5 sm:object-contain sm:opacity-30"
                        />
                    )}
                </div>
                <div className="absolute inset-0 bg-black/65" />
            </div>

            {/* Content */}
            <div className="relative z-10 mx-auto w-full max-w-4xl text-center">
                {/* Grouped metadata with tighter mobile spacing */}
                <div className="mb-6 space-y-1.5 sm:mb-8 sm:space-y-3">
                    <p className="eyebrow text-base sm:text-lg">
                        {convention?.name}
                        {convention?.theme && `: ${convention.theme}`}
                    </p>

                    <p className="eyebrow text-xs text-white sm:text-sm">
                        {formattedDate} {startTime} - {endTime}
                    </p>
                    <p className="eyebrow text-xs text-white sm:text-sm">
                        {convention?.venue}
                    </p>
                </div>

                <h1 className="font-display text-5xl font-bold leading-tight tracking-tight sm:text-7xl md:text-8xl">
                    Cosplay Hunt
                </h1>

                <p className="mx-auto mt-4 max-w-md text-base text-parchment/80 sm:mt-6 sm:max-w-2xl sm:text-xl">
                    Find the characters. Meet the cosplayers. Complete the Hunt.
                </p>

                {!countdown.isStarted ? (
                    <div className="mt-8 sm:mt-10">
                        <p className="eyebrow mb-2 text-xs sm:mb-4 sm:text-sm">
                            Starts In
                        </p>
                        <p
                            className="font-mono text-2xl font-bold tracking-normal text-white tabular-nums sm:text-5xl sm:tracking-wider md:text-6xl"
                            aria-live="polite"
                        >
                            {countdown.formatted}
                        </p>
                    </div>
                ) : !hunter ? (
                    <div className="flex flex-col items-center">
                        <button
                            type="button"
                            className="btn-primary mt-8 w-full max-w-xs px-8 py-3.5 text-base sm:mt-10 sm:w-auto sm:py-4 sm:text-lg"
                            onClick={handleJoinClick}
                        >
                            Join The Game
                        </button>

                        <p className="mx-auto mt-4 max-w-md text-xs text-gray-400 sm:max-w-2xl sm:text-sm">
                            Lost your account? Visit our stand{convention?.stand_location && ` (${convention.stand_location})`} and{" "}
                            <button
                                type="button"
                                className="text-primary underline hover:opacity-80"
                                onClick={onOpenRecoveryModal}
                            >
                                click here
                            </button>!
                        </p>
                    </div>
                ) : (
                    <div className="flex flex-col items-center">
                        <p className="mx-auto mt-5 max-w-2xl text-base text-parchment/80 sm:mt-6 sm:text-xl">
                            Welcome back, {hunter.name}
                        </p>
                        <Link
                            href={`/c/${convention.id}/player/${hunter.app_uid}`}
                            className="btn-primary mt-8 inline-block w-full max-w-xs px-8 py-3.5 text-base sm:mt-10 sm:w-auto sm:py-4 sm:text-lg"
                        >
                            Go to my targets
                        </Link>
                    </div>
                )}
            </div>
        </section>
    );
}
