"use client";

export default function LeaderBoard({
  leaderBoard = [],
  displayAmount,
  onSelectPlayer,
  textSize = "text-sm",
  isDisplay = false,
}) {
  const totalRows = displayAmount ? displayAmount : leaderBoard.length;

  if (totalRows === 0) {
    return <p className={`text-parchment/50 ${textSize}`}>No cosplay entries logged yet.</p>;
  }

  // Reserve room for the widest rank ("10.") so every name starts at the same x.
  const rankWidth = `${String(totalRows).length + 1}ch`;

  const rows = Array.from({ length: totalRows }, (_, index) => {
    return leaderBoard[index] || null;
  });

  return (
    <ul
      className={`card-shell bg-parchment/5 ${isDisplay
        ? "flex h-full min-h-0 w-full flex-col justify-between overflow-hidden px-4 py-[1.3vh]"
        : "max-h-96 p-4 space-y-2.5 overflow-y-auto"
        }`}
    >
      {rows.map((entry, index) => {
        const rank = index + 1;
        const isClickable = Boolean(entry && onSelectPlayer);

        return (
          <li
            key={entry?.id ?? `placeholder-${rank}`}
            onClick={() => isClickable && onSelectPlayer(entry)}
            className={`flex min-w-0 items-baseline gap-3 ${textSize} transition-colors ${isClickable
              ? "cursor-pointer hover:bg-parchment/10 rounded-lg p-1.5 -mx-1.5"
              : ""
              }`}
          >
            {/* Rank */}
            <span
              className="shrink-0 text-right font-mono font-bold text-flare"
              style={{ width: rankWidth }}
            >
              {rank}.
            </span>

            {/* Name as Character */}
            <span className="min-w-0 truncate font-mono">
              {entry ? (
                <>
                  <strong className="font-extrabold">{entry.name}</strong>{" "}
                  {!entry.invisible && (
                    <span className="text-parchment/65">as {entry.character}</span>
                  )}
                </>
              ) : null}
            </span>

            {/* Dotted Leader Line */}
            <span className="mb-1 min-w-4 flex-1 border-b-2 border-dotted border-parchment/30" />

            {/* Score */}
            <span className="shrink-0 font-mono font-extrabold text-flare tabular-nums">
              {entry ? entry.score : 0}
            </span>
          </li>
        );
      })}
    </ul>
  );
}