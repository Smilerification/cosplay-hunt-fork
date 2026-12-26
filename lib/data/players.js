import { supabase } from "@/lib/supabase/server";
import { removePlayerPhotoFromPath } from "@/lib/data/playerPhotos";
import { logDbError } from "@/lib/errors/dbErrors";

// Server only, and without any login check. Keep these out of "use server"
// files: everything exported there can be called by anyone.

export async function loadPlayerFromUid(playerUid) {
    const isArray = Array.isArray(playerUid);

    if (!playerUid || (isArray && playerUid.length === 0)) {
        return isArray ? [] : null;
    }

    let query = supabase.from("players").select("*");

    query = isArray
        ? query.in("app_uid", playerUid)
        : query.eq("app_uid", playerUid);

    const { data: players, error } = await query;

    if (error) {
        logDbError("[loadPlayerFromUid] Supabase Query Error", error);
        return isArray ? [] : null;
    }

    return isArray ? (players ?? []) : (players?.[0] ?? null);
}

// Not async, so that callers can still extend the query, for example with .single()
export function updatePlayerRow(playerUid, updates) {
    return supabase
        .from("players")
        .update(updates)
        .eq("app_uid", playerUid)
        .select();
}

export async function checkPlayerCode(conventionId, targetId, code) {
  const { data: matches, error } = await supabase
    .from("players")
    .select("*")
    .eq("convention_id", conventionId)
    .eq("app_uid", targetId)
    .eq("code", code);

  // Don't report a failed check as a wrong code
  if (error) {
    console.error("Failed to check player code:", error);
    throw new Error("Failed to check player code");
  }

  const isValid = matches?.length > 0;

  return isValid;
}

export async function getCurrentScore(conventionId, hunterId) {
  return new Promise(async (resolve) => {
    const { data } = await supabase
      .from("players")
      .select("score")
      .eq("convention_id", conventionId)
      .eq("app_uid", hunterId)
      .single();
    resolve(data?.score)
  })
}

export async function incrementScore(conventionId, hunterId, value) {
  return new Promise(async (resolve) => {
    const currentScore = await getCurrentScore(conventionId, hunterId);
    const newScore = currentScore + value;
    await supabase
      .from("players")
      .update({ "score": newScore })
      .eq("convention_id", conventionId)
      .eq("app_uid", hunterId);
    resolve(newScore);
  })

}

export async function removePlayers(conventionId) {
    try {
        // 1. Delete the players' photos
        const { data: players, error: loadError } = await supabase
            .from("players")
            .select("image_url")
            .eq("convention_id", conventionId);

        if (loadError) {
            logDbError("[removePlayers] Could not load players", loadError);
            return loadError;
        }

        const photoPromises = players
            .map((p) => p.image_url)
            .filter(Boolean)
            .map((photoPath) => removePlayerPhotoFromPath(photoPath));

        await Promise.all(photoPromises);

        // 2. Delete player rows from database
        const { error: deleteError } = await supabase
            .from("players")
            .delete()
            .eq("convention_id", conventionId);

        if (deleteError) {
            console.error("Failed to delete players:", deleteError.message);
        }

        return deleteError;
    } catch (err) {
        console.error("Error occurred in removePlayers:", err);
        return err;
    }
}
