"use client";

import Avatar from "@/app/c/[conventionId]/player/[playerUid]/components/ui/Avatar";

function getPlayerPhotoUrl(player, conventionId) {
    if (!player) return null;

    const uid = player.app_uid || player.uid;
    const cId = conventionId || player.convention_id;

    if (cId && uid) {
        return `/c/${cId}/player/${uid}/photo`;
    }

    return player.image_url || null;
}

export default function PlayerCard({ player, conventionId, align = "left" }) {
    if (!player) return <div className="w-full" />;

    const isInvisible = Boolean(player.invisible);
    const photoUrl = getPlayerPhotoUrl(player, conventionId);
    const isTarget = align === "right";

    const avatarStyle = {
        height: "clamp(110px, 19vh, 230px)",
        aspectRatio: "9 / 16",
    };

    const textBlock = (
        <div
            className={`flex min-w-0 flex-1 flex-col justify-center ${isTarget ? "items-start text-right" : "items-end text-left"
                }`}
        >
            <span
                className="w-full break-words font-extrabold leading-tight text-parchment"
                style={{ fontSize: "clamp(1.35rem, 1.9vw, 2.4rem)" }}
                title={player.name}
            >
                {player.name}
            </span>
            {!isInvisible && player.character && (
                <span
                    className="mt-0.5 w-full break-words font-medium leading-tight text-parchment/65"
                    style={{ fontSize: "clamp(1rem, 1.35vw, 1.7rem)" }}
                    title={`as ${player.character}`}
                >
                    as {player.character}
                </span>
            )}
        </div>

    );

    const avatarBlock = (
        <div className="shrink-0" style={avatarStyle}>
            <Avatar
                src={photoUrl}
                name={player.name}
                isInvisible={isInvisible}
                className="h-full w-full rounded-xl object-cover"
            />
        </div>
    );

    return (
        <div className="flex min-w-0 w-full items-center gap-4">
            {isTarget ? (
                <>
                    {textBlock}
                    {avatarBlock}
                </>
            ) : (
                <>
                    {avatarBlock}
                    {textBlock}
                </>
            )}
        </div>
    );
}
