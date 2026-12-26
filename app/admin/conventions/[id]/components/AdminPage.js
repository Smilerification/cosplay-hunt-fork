"use client";

import { useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { useAdminSession } from "@/hooks/useAdminSession";
import { usePolling } from "@/hooks/usePolling";
import { SubmissionList, ApprovalList } from "./PlayerLists";
import LeaderBoard from "./LeaderBoard";
import { ConventionInfo } from "./ConventionInfo";
import { loadAdminPlayers } from "@/app/actions/player";
import { approvalStatuses } from "@/lib/constants";
import { Modal } from "@/components/modals/Modal";
import { TargetInfoContent } from "@/components/hunters/TargetInfoModal";

export default function AdminDashboard({ convention }) {
  const conventionId = convention?.id;
  const { session, loading } = useAdminSession();
  const [players, setPlayers] = useState([]);
  const [tab, setTab] = useState("approval");
  const [selectedTarget, setSelectedTarget] = useState(null);

  const loadAll = useCallback(async () => {
    if (!conventionId) {
      return;
    }

    try {
      const loadedPlayers = await loadAdminPlayers(conventionId);

      // Missing when loading failed: keep showing the last data, the next poll tries again
      if (loadedPlayers) {
        setPlayers(loadedPlayers);
      }
    } catch (err) {
      console.error("❌ [AdminDashboard - loadAll] Unexpected error during fetch:", err);
    }
  }, [conventionId, session]);

  // All lists show the same players, which are loaded newest first
  const { approval, submissions, leaderBoard } = useMemo(
    () => ({
      approval: players.filter((player) => player.approved === approvalStatuses.PENDING),
      // Visible players first
      submissions: [...players].sort((a, b) => Number(a.invisible) - Number(b.invisible)),
      leaderBoard: players
        .filter((player) => player.approved === approvalStatuses.APPROVED)
        // Equal scores in the same order as on the big screen
        .sort((a, b) => b.score - a.score || a.created_at.localeCompare(b.created_at)),
    }),
    [players]
  );

  // Poll loadAll every 5000ms (5s) only when session exists, otherwise pass null to pause
  usePolling(loadAll, session && conventionId ? 5000 : null);

  if (loading || !session) {
    return <p className="text-parchment/50">Checking credentials…</p>;
  }

  if (!convention) {
    return <p className="text-parchment/50">Loading convention…</p>;
  }

  const tabs = [
    { id: "approval", label: `Approval (${approval.length})` },
    { id: "submissions", label: `Submissions (${submissions.length})` },
    { id: "leaderboard", label: `Leaderboard` },
    { id: "convention", label: `Convention` },
  ];

  const handleTabChange = (tabId) => {
    setTab(tabId);
  };

  const handleSelectPlayer = (player) => {
    setSelectedTarget(player);
  };

  const handleCloseModal = () => {
    setSelectedTarget(null);
  };

  const handleUpdateTarget = (updatedPlayer) => {
    setSelectedTarget(updatedPlayer);
  };

  return (
    <div>
      {/* Back Button Wrapper */}
      <div className="mt-4 mb-8">
        <Link href="/admin">
          <button type="button" className="btn-primary">
            ← Back to dashboard
          </button>
        </Link>
      </div>

      <p className="eyebrow mb-3">Admin · Convention</p>
      <h1 className="mb-8 text-4xl font-bold">{convention.name}</h1>

      <div className="mb-6 flex items-center border-b border-parchment/10 pb-4">
        {tabs.map((t, i) => (
          <div key={t.id} className="flex items-center">
            {i > 0 && (
              <span className="mx-4 text-parchment/20 select-none" aria-hidden="true">
                |
              </span>
            )}
            <button
              onClick={() => handleTabChange(t.id)}
              className={`font-mono text-xs uppercase tracking-wide ${tab === t.id ? "text-flare" : "text-parchment/50 hover:text-parchment"
                }`}
            >
              {t.label}
            </button>
          </div>
        ))}
      </div>

      {tab === "approval" && <ApprovalList submissions={approval} />}
      {tab === "submissions" && <SubmissionList submissions={submissions} />}
      {tab === "leaderboard" && (
        <LeaderBoard
          leaderBoard={leaderBoard}
          onSelectPlayer={handleSelectPlayer}
        />
      )}
      {tab === "convention" && <ConventionInfo convention={convention} />}

      {/* Display view */}
      <div className="mt-10 mb-4 border-t border-parchment/10 pt-4">
        <Link href={`/admin/conventions/${conventionId}/display`}>
          <button type="button" className="btn-primary">
            Switch to Display view
          </button>
        </Link>
      </div>

      {/* Target Info Modal for Admin */}
      {selectedTarget && (
        <TargetInfoContent
          target={selectedTarget}
          onClose={handleCloseModal}
          isAdmin={true}
          onUpdateTarget={handleUpdateTarget}
        />
      )}
    </div>
  );
}