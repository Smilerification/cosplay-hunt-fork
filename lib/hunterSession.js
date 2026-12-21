export function readHunterSession(cookieStore) {
    const raw = cookieStore.get("hunter_app_session")?.value;
    if (!raw) return null;

    try {
        const parsed = JSON.parse(raw);
        if (
            typeof parsed?.uid === "string" &&
            parsed.uid.length > 0 &&
            typeof parsed?.cid === "string" &&
            parsed.cid.length > 0
        ) {
            return { uid: parsed.uid, cid: parsed.cid };
        }
        return null;
    } catch {
        return null;
    }
}