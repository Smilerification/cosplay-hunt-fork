"use client";

import Avatar from "@/app/c/[conventionId]/player/[playerUid]/components/ui/Avatar";

function getPlayerPhotoUrl(player, conventionId) {
    // Without a photo URL, the avatar falls back to the player's initials
    if (!player || player.invisible) return null;

    const uid = player.app_uid || player.uid;
    const cId = conventionId || player.convention_id;

    if (cId && uid) {
        return `/c/${cId}/player/${uid}/photo`;
    }

    return player.image_url || null;
}

export function PlayerPhoto({ player, conventionId }) {
    return (
        <div className="aspect-[10/13] h-full shrink-0">
            {player && (
                <Avatar
                    src={getPlayerPhotoUrl(player, conventionId)}
                    name={player.name}
                    className="h-full w-full rounded-xl text-[min(3.4vw,6vh)] font-bold"
                />
            )}
        </div>
    );
}

// Single-line name and character, cut off with "…" at 3/4 of the available width.
export function PlayerName({ player, align = "left" }) {
    // Keep the slot so the text in the middle of the card stays centred
    if (!player) return <div />;

    return (
        <div
            className={`max-w-[75%] ${align === "right" ? "self-end text-right" : "self-start"}`}
        >
            <p
                className="truncate text-[min(1.9vw,3.4vh)] font-extrabold leading-tight text-parchment"
                title={player.name}
            >
                {player.name}
            </p>
            {!player.invisible && player.character && (
                <p
                    className="truncate font-mono text-[min(1.25vw,2.2vh)] font-bold leading-tight text-amber-500/80"
                    title={player.character}
                >
                    {player.character}
                </p>
            )}
        </div>
    );
}
