import { supabase } from "@/lib/supabaseServer";
import { logDbError } from "@/lib/logDbError";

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

// Remove player data
async function removePlayerPhotoFromPath(imagePath) {
    try {
        if (!imagePath) {
            return { data: null, storageError: null };
        }

        const storageError = await deletePhotoFromStorage(imagePath);
        const { data, error: updateError } = await supabase
            .from("players")
            .update({ image_url: null })
            .eq("image_url", imagePath)
            .select();

        if (updateError) {
            logDbError("[removePlayerPhotoFromPath] DB update failed", updateError);
            throw new Error(updateError.message);
        }

        return { data, storageError };
    } catch (err) {
        console.error(
            `❌ [removePlayerPhotoFromPath] Unhandled error:`,
            err
        );
        throw err;
    }
}

export async function deletePhotoFromStorage(imagePath) {
    try {
        if (!imagePath) {
            return null;
        }

        const { data, error } = await supabase.storage
            .from("hunter-photos")
            .remove([imagePath]);

        if (error) {
            console.error(`❌ [deletePhotoFromStorage] Failed to delete photo from storage:`, error.message);
            return error;
        }

        return null;
    } finally {
    }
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

// Remove capture data
export async function removeCaptures(conventionId) {
  const { error } = await supabase
    .from("captures")
    .delete()
    .eq("convention_id", conventionId);

  if (error) {
    console.error("Failed to delete captures:", error.message);
  }
  return error
}
