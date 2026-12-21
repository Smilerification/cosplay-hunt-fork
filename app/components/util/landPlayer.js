"use server";

import { cookies } from "next/headers";

function getCookieExpirationDate() {
    const now = new Date();
    const nextExpiration = new Date(now);

    nextExpiration.setHours(4, 0, 0, 0);

    if (now >= nextExpiration) {
        nextExpiration.setDate(nextExpiration.getDate() + 1);
    }

    return nextExpiration;
}

export async function landPlayer(conventionId, playerUid) {
    const cookieStore = await cookies();
    const expires = getCookieExpirationDate();

    const payload = JSON.stringify({
        uid: String(playerUid),
        cid: String(conventionId),
    });

    cookieStore.set("hunter_app_session", payload, {
        httpOnly: true,
        secure: false,
        sameSite: "lax",
        expires,
        path: "/",
    });

    const redirectUrl = `/c/${conventionId}/player/${playerUid}`;

    return redirectUrl;
}
