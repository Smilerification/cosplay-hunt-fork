import { createHmac, timingSafeEqual } from "crypto";

// Server only. The session cookie names the player, so it is signed: without
// the signature, anyone could change it to log in as somebody else.
export const HUNTER_SESSION_COOKIE = "hunter_app_session";

function sign(payload) {
    const secret = process.env.RECOVERY_SECRET;
    if (!secret) {
        throw new Error("RECOVERY_SECRET environment variable is missing.");
    }

    // The prefix keeps these signatures apart from the recovery codes, which use the same secret
    return createHmac("sha256", secret).update(`hunter-session:${payload}`).digest("base64url");
}

function isValidSignature(payload, signature) {
    const expected = Buffer.from(sign(payload));
    const received = Buffer.from(signature);
    return expected.length === received.length && timingSafeEqual(expected, received);
}

export function createHunterSessionValue({ uid, cid, expires }) {
    const payload = Buffer.from(
        JSON.stringify({ uid: String(uid), cid: String(cid), exp: expires.getTime() })
    ).toString("base64url");

    return `${payload}.${sign(payload)}`;
}

export function readHunterSession(cookieStore) {
    const [payload, signature] = cookieStore.get(HUNTER_SESSION_COOKIE)?.value?.split(".") ?? [];
    if (!payload || !signature || !isValidSignature(payload, signature)) return null;

    const { uid, cid, exp } = JSON.parse(Buffer.from(payload, "base64url").toString());
    return exp > Date.now() ? { uid, cid } : null;
}
