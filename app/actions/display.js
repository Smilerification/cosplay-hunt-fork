"use server";

import { supabase } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { approvalStatuses } from "@/lib/constants";
import { logDbError } from "@/lib/errors/dbErrors";

const CAPTURED_PLAYER_FIELDS = "app_uid, name, character, invisible, image_url, approved";

// Load only what the big screen shows: the top players and the latest captures.
// Returns null when loading failed. One action, as the browser runs actions one by one.
export async function loadDisplayData(conventionId, { topPlayers, latestCaptures }) {
    await requireAdmin();

    const [playersRes, capturesRes] = await Promise.all([
        supabase
            .from("players")
            .select("id, name, character, invisible, score")
            .eq("convention_id", conventionId)
            .eq("approved", approvalStatuses.APPROVED)
            .order("score", { ascending: false })
            // Keeps equal scores in the same order on every refresh
            .order("created_at", { ascending: true })
            .limit(topPlayers),
        // Only captures where both the hunter and the target are approved
        supabase
            .from("captures")
            .select(
                `id, capture_time,
                hunter:players!hunter_id!inner(${CAPTURED_PLAYER_FIELDS}),
                target:players!target_id!inner(${CAPTURED_PLAYER_FIELDS})`
            )
            .eq("convention_id", conventionId)
            .eq("hunter.approved", approvalStatuses.APPROVED)
            .eq("target.approved", approvalStatuses.APPROVED)
            .order("capture_time", { ascending: false })
            .limit(latestCaptures),
    ]);

    const error = playersRes.error || capturesRes.error;
    if (error) {
        logDbError("[loadDisplayData] Could not load the display data", error);
        return null;
    }

    return { leaderBoard: playersRes.data, latestCaptures: capturesRes.data };
}
