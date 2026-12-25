"use client";

import { useState } from "react";
import { approvalStatusLabels } from "@/lib/constants";
import { formatDateTime } from "@/lib/formatDateTime";
import { getVersionedPhotoUrl } from "@/lib/getPhotoUrl";
import { TargetInfoContent } from "@/app/c/[conventionId]/player/[playerUid]/components/modals/TargetInfoModal";

// Helper to construct full target object with computed photo URL
function normalizeTarget(item) {
  return {
    ...item,
    photoUrl: getVersionedPhotoUrl(item),
  };
}

// Clickable list of players that opens the admin details of the selected player.
// Use renderDetails to show more about each player behind their name.
function PlayerList({ players, emptyMessage, renderDetails, closeOnAction = false }) {
  const [selectedTarget, setSelectedTarget] = useState(null);

  if (players.length === 0) {
    return <p className="text-sm text-parchment/50">{emptyMessage}</p>;
  }

  return (
    <>
      <ul className="card-shell max-h-96 space-y-2 overflow-y-auto bg-parchment/5">
        {players.map((player) => (
          <li
            key={player.id}
            onClick={() => setSelectedTarget(normalizeTarget(player))}
            className="flex cursor-pointer justify-between border-b border-parchment/10 pb-2 text-sm transition-colors hover:bg-parchment/5 last:border-0"
          >
            <span>
              <strong>{player.name}</strong>{" "}
              <span className="text-parchment/60">
                {!player.invisible ? ` as ${player.character}` : " (Invisible)"}
              </span>{" "}
              {renderDetails?.(player)}
            </span>
            <span className="font-mono text-[10px] text-parchment/30">
              Created at {formatDateTime(player.created_at)}
            </span>
          </li>
        ))}
      </ul>

      {/* Target Info Modal */}
      {selectedTarget && (
        <TargetInfoContent
          target={selectedTarget}
          onClose={() => setSelectedTarget(null)}
          isAdmin={true}
          closeOnAction={closeOnAction}
        />
      )}
    </>
  );
}

export function SubmissionList({ submissions }) {
  const getStatusBadgeClass = (status) => {
    switch (status) {
      case "APPROVED":
        return "bg-sage/20 text-sage border-sage/40";
      case "REJECTED":
        return "bg-flare/20 text-flare border-flare/40";
      case "PENDING":
      default:
        return "bg-amber-500/15 text-amber-300 border-amber-500/30";
    }
  };

  return (
    <PlayerList
      players={submissions}
      emptyMessage="No cosplay entries logged yet."
      renderDetails={(player) => (
        <>
          <span className="text-parchment/60">[score: {player.score}]</span>{" "}
          <span
            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${getStatusBadgeClass(
              approvalStatusLabels[player.approved]
            )}`}
          >
            {approvalStatusLabels[player.approved] || player.approved || "Pending"}
          </span>
        </>
      )}
    />
  );
}

export function ApprovalList({ submissions }) {
  return (
    <PlayerList
      players={submissions}
      emptyMessage="No hunters need to be approved."
      closeOnAction={true}
    />
  );
}