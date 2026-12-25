"use client";

import { useState, useEffect } from "react";
import { RefreshCcw } from "lucide-react";
import { NR_TARGETS, REFRESH_COOLDOWN_MILLISECONDS, REFRESH_COOLDOWN_MINUTES } from "@/lib/constants";
import { performCapture, refreshTargets } from "@/app/actions/target";

// UI Components & Cards
import { MissionBar } from "./MissionBar";
import { TargetCard } from "./components/cards/TargetCard";
import { RequestNewTargetCard } from "./components/cards/RequestNewTargetCard";

// Modals & Shells
import { TargetInfoContent } from "./components/modals/TargetInfoModal";
import { CaptureModal } from "./components/modals/CaptureModal";
import { HunterProfileContent } from "./components/modals/HunterProfileModal";
import { NoCharFoundModal } from "./components/modals/NoCharFoundModal";
import ConfirmationModal from "@/lib/modals/ConfirmationModal";
import { ErrorBubble } from "@/lib/ui/ErrorBubble";

import { useRouter } from "next/navigation";
import { approvalStatuses } from "@/lib/constants";

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
export default function HunterPage({ convention, hunter, targets }) {
  const router = useRouter();
  const [currentHunter, setCurrentHunter] = useState(hunter);
  const [infoTargetId, setInfoTargetId] = useState(null);
  const [captureTarget, setCaptureTarget] = useState(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [capturedIds, setCapturedIds] = useState(() => new Set());
  const [score, setScore] = useState(hunter?.score ?? 0);
  const [isInvisible, setIsInvisible] = useState(Boolean(hunter?.invisible));
  const [currentTargets, setCurrentTargets] = useState(targets);
  const [showNoCharFoundModal, setShowNoCharFoundModal] = useState(false);
  const [refreshAll, setRefreshAll] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState("");
  const [hunterPhotoUrl, setHunterPhotoUrl] = useState(
    convention?.id && hunter?.app_uid
      ? `/c/${convention.id}/player/${hunter.app_uid}/photo`
      : null
  );

  useEffect(() => {
    setCurrentHunter(hunter);
    setIsInvisible(Boolean(hunter?.invisible));
  }, [hunter]);

  useEffect(() => {
    setHunterPhotoUrl(
      convention?.id && hunter?.app_uid
        ? `/c/${convention.id}/player/${hunter.app_uid}/photo`
        : null
    );
  }, [convention?.id, hunter?.app_uid]);

  // Sync visibility state if hunter prop updates externally
  useEffect(() => {
    setIsInvisible(Boolean(hunter?.invisible));
  }, [hunter?.invisible]);

  // Last refresh according to the server, which enforces the cooldown
  const [lastRefreshTime, setLastRefreshTime] = useState(
    hunter?.last_refresh ? new Date(hunter.last_refresh).getTime() : null
  );

  // Track remaining seconds for cooldown countdown
  const [timeLeftSeconds, setTimeLeftSeconds] = useState(0);

  // Sync state if hunter prop updates externally
  useEffect(() => {
    if (hunter?.last_refresh) {
      const parsedTime = new Date(hunter.last_refresh).getTime();
      setLastRefreshTime(parsedTime);
    }
  }, [hunter?.last_refresh]);

  // Countdown timer effect
  useEffect(() => {
    if (!lastRefreshTime) {
      setTimeLeftSeconds(0);
      return;
    }

    const calculateTimeLeft = () => {
      const now = Date.now();
      const nextAvailableTime = lastRefreshTime + REFRESH_COOLDOWN_MILLISECONDS;
      const diffMs = nextAvailableTime - now;
      const computedSeconds = diffMs <= 0 ? 0 : Math.ceil(diffMs / 1000);

      if (diffMs <= 0) {
        setTimeLeftSeconds(0);
      } else {
        setTimeLeftSeconds(computedSeconds);
      }
    };

    calculateTimeLeft(); // Run immediately

    const interval = setInterval(calculateTimeLeft, 1000);

    return () => {
      clearInterval(interval);
    };
  }, [lastRefreshTime]);

  // Helper to format remaining seconds as MM:SS
  const formatCountdown = (totalSeconds) => {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  };

  async function handleCaptureSuccess(conventionId, hunterId, targetId) {
    const startTime = performance.now();

    try {
      // 1. Destructure targets (full DB array) and score
      const { targets, score, error } = await performCapture(
        conventionId,
        hunterId,
        targetId
      );

      const duration = (performance.now() - startTime).toFixed(2);

      if (error) {
        console.error(`[handleCaptureSuccess] performCapture failed (${duration}ms):`, error);
        return;
      }

      // 2. Mark target as captured in local tracking set
      setCapturedIds((prev) => new Set(prev).add(targetId));

      // 3. Update score state
      setScore(score);

      // 4. Overwrite local UI state with exact DB target order
      setCurrentTargets(targets);

    } catch (err) {
      console.error("[handleCaptureSuccess] Unexpected exception thrown:", err);
    }
  }

  async function handleTargetRefresh(conventionId, hunterId) {
    setIsRefreshing(true);
    setRefreshAll(null);
    setRefreshError("");

    try {
      const result = await refreshTargets(conventionId, hunterId);

      // Also when refused, so the countdown shows the time that is really left
      setLastRefreshTime(new Date(result.lastRefresh).getTime());

      if (result.ok) {
        setCurrentTargets(result.targets);
      } else {
        setRefreshError(result.error);
      }
    } catch (error) {
      console.error("[handleTargetRefresh] Refresh failed:", error);
      setRefreshError("Something went wrong, please try again.");
    } finally {
      setIsRefreshing(false);
    }
  }

  const handlePhotoDeleted = () => {
    setHunterPhotoUrl(null);
    setIsInvisible(true);
    setCurrentHunter((prev) => (prev ? { ...prev, invisible: true, image_url: null } : null));
  };

  const handleProfileUpdated = (updatedPlayer, nextPhotoUrl) => {
    setCurrentHunter((prev) => {
      if (!prev && !updatedPlayer) return null;
      return {
        ...prev,
        ...updatedPlayer,
        approved: updatedPlayer?.approved ?? approvalStatuses.PENDING,
        invisible:
          typeof updatedPlayer?.invisible === "boolean"
            ? updatedPlayer.invisible
            : prev?.invisible,
      };
    });

    if (typeof updatedPlayer?.invisible === "boolean") {
      setIsInvisible(updatedPlayer.invisible);
    }

    if (nextPhotoUrl) {
      setHunterPhotoUrl(nextPhotoUrl);
    }

    // Re-sync Next.js server cache with the updated DB row
    router.refresh();
  };

  const resolvedHunter = currentHunter
    ? { ...currentHunter, invisible: isInvisible }
    : null;

  const isCooldownActive = timeLeftSeconds > 0;
  const isRefreshDisabled = isCooldownActive || isRefreshing;
  const currentInfoTarget = currentTargets.find((t) => t?.app_uid === infoTargetId);

  if (!hunter) {
    return (
      <div className="bg-grain flex items-center justify-center bg-ink bg-repeat px-10 text-center">
        <p className="font-body text-parchment/60">
          No hunter profile found for this device. Check in at the
          registration desk to get your badge and target list.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-grain relative mx-auto max-w-[560px] bg-ink bg-repeat font-body text-parchment">
      <MissionBar
        hunter={resolvedHunter}
        score={score}
        photoUrl={hunterPhotoUrl}
        onOpenProfile={() => setProfileOpen(true)}
      />

      <main className="pb-1 pt-4.5">
        <ul
          role="list"
          className="m-0 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-2.5 pt-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {isRefreshing ? (
            <div className="w-full flex flex-col items-center justify-center p-8 space-y-3 min-h-[200px]">
              <div className="w-8 h-8 border-4 border-gray-300 border-t-blue-600 rounded-full animate-spin" />
              <p className="text-sm font-medium text-gray-600">Waiting for new targets...</p>
            </div>
          ) : (
            <>
              {/* Render assigned target cards */}
              {currentTargets.map((target, i) => (
                <TargetCard
                  key={`${target.app_uid}-${i}`}
                  target={target}
                  captured={capturedIds.has(target.app_uid)}
                  onOpenInfo={setInfoTargetId}
                  onOpenCapture={setCaptureTarget}
                />
              ))}

              {/* Render a single Request New Target card if under max targets limit */}
              {currentTargets.length < NR_TARGETS && (
                <RequestNewTargetCard
                  conventionId={convention?.id}
                  hunterId={hunter?.app_uid}
                  onNewTargets={setCurrentTargets}
                  onNoCharFound={setShowNoCharFoundModal}
                />
              )}
            </>
          )}
        </ul>

        <button
          onClick={() => {
            if (!isRefreshDisabled) {
              setRefreshAll(true);
            }
          }}
          disabled={isRefreshDisabled}
          className={`flex w-[70%] mx-auto items-center justify-center gap-3 rounded-xl border py-3 font-body text-[14.5px] font-semibold transition-all ${isRefreshDisabled
            ? "border-subtle/30 bg-ink/50 text-parchment/40 cursor-not-allowed opacity-60"
            : "border-subtle bg-ink text-subtle hover:bg-subtle/10 cursor-pointer"
            }`}
        >
          <RefreshCcw size={17} strokeWidth={2.25} className={isRefreshDisabled ? "opacity-40" : ""} />
          {isCooldownActive ? formatCountdown(timeLeftSeconds) : "Request new targets"}
        </button>

        <ErrorBubble message={refreshError} className="mx-4 mt-3" />
      </main>

      {infoTargetId && currentInfoTarget && (
        <TargetInfoContent
          target={currentInfoTarget}
          captured={capturedIds.has(currentInfoTarget.app_uid)}
          onOpenCapture={setCaptureTarget}
          onClose={() => setInfoTargetId(null)}
        />
      )}

      <CaptureModal
        open={Boolean(captureTarget)}
        conventionId={convention.id}
        hunter={resolvedHunter}
        target={captureTarget}
        onClose={() => setCaptureTarget(null)}
        onSuccess={handleCaptureSuccess}
      />

      {profileOpen && (
        <HunterProfileContent
          hunter={resolvedHunter}
          score={score}
          photoUrl={hunterPhotoUrl}
          onClose={() => setProfileOpen(false)}
          onPhotoDeleted={handlePhotoDeleted}
          onProfileUpdated={handleProfileUpdated}
        />
      )}

      {showNoCharFoundModal && (
        <NoCharFoundModal onClose={() => setShowNoCharFoundModal(false)} />
      )}

      <ConfirmationModal
        isOpen={Boolean(refreshAll)}
        onClose={() => setRefreshAll(false)}
        onConfirm={() => handleTargetRefresh(convention.id, hunter.app_uid)}
        isLoading={isRefreshing}
        title="Refresh entire pool?"
        description={`Are you sure you want to refresh your entire pool? You can only do this once every ${REFRESH_COOLDOWN_MINUTES} minutes!`}
        cancelLabel="No, I want to keep hunting my current list!"
        confirmLabel="Yes, I understand"
        variant="danger"
      />
    </div>
  );
}