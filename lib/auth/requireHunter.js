import { cookies } from "next/headers";
import { readHunterSession } from "@/lib/auth/hunterSession";

/**
 * Stops anyone who isn't logged in as this Hunter. Every server action that
 * reads or changes a Hunter's own data must call this first: the browser sends
 * the IDs, so they can't be trusted.
 */
export async function requireHunter(hunterId, conventionId) {
    const session = readHunterSession(await cookies());

    if (!session || session.uid !== hunterId) {
        throw new Error("Hunter login required.");
    }
    if (conventionId !== undefined && session.cid !== conventionId) {
        throw new Error("Hunter login required for this convention.");
    }
}
