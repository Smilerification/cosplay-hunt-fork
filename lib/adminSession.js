// The admin session lives in localStorage, which <img> requests can't send.
// We mirror its short-lived access token into a cookie for the photo route,
// which verifies it with Supabase before trusting it.
export const ADMIN_TOKEN_COOKIE = "admin_access_token";

// Browser only. Pass null to clear the cookie.
export function syncAdminTokenCookie(session) {
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    const maxAge = session
        ? Math.max(0, session.expires_at - Math.floor(Date.now() / 1000))
        : 0;

    document.cookie = `${ADMIN_TOKEN_COOKIE}=${session?.access_token ?? ""}; Path=/c; Max-Age=${maxAge}; SameSite=Strict${secure}`;
}

// Server only. Every Supabase Auth user is an Admin (see README).
export async function isAdminRequest(cookieStore, supabase) {
    const token = cookieStore.get(ADMIN_TOKEN_COOKIE)?.value;
    if (!token) return false;

    const { data, error } = await supabase.auth.getUser(token);
    return !error && Boolean(data?.user);
}
