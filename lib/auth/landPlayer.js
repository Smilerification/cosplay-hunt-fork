import { cookies } from "next/headers";
import { createHunterSessionValue, HUNTER_SESSION_COOKIE } from "@/lib/auth/hunterSession";

function getCookieExpirationDate() {
    const now = new Date();
    const nextExpiration = new Date(now);

    nextExpiration.setHours(4, 0, 0, 0);

    if (now >= nextExpiration) {
        nextExpiration.setDate(nextExpiration.getDate() + 1);
    }

    return nextExpiration;
}

// Logs the player in and returns their page URL. Not a server action: anyone
// could then log in as any player. Check who it is before calling this.
export async function landPlayer(conventionId, playerUid) {
    const cookieStore = await cookies();
    const expires = getCookieExpirationDate();

    const session = createHunterSessionValue({
        uid: playerUid,
        cid: conventionId,
        expires,
    });

    cookieStore.set(HUNTER_SESSION_COOKIE, session, {
        httpOnly: true,
        secure: false,
        sameSite: "lax",
        expires,
        path: "/",
    });

    const redirectUrl = `/c/${conventionId}/player/${playerUid}`;

    return redirectUrl;
}
