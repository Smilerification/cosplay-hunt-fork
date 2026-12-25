"use server";

import { randomUUID } from "crypto";
import { supabase } from "@/lib/supabaseServer";
import { requestFreshTargetAssignment } from "./target";
import { landPlayer } from "../components/util/landPlayer";
import { generateSeededRecoveryCode } from "@/lib/seededGeneration";
import { approvalStatuses, MAX_PHOTO_BYTES, MAX_PHOTO_MB } from "@/lib/constants";
import { detectPhotoFormat } from "@/lib/photoFormat";
import { UserFacingError, toActionFailure } from "@/lib/userFacingError";

function parseBooleanField(value) {
    return value === "true" || value === "on" || value === true;
}

function getTrimmedString(formData, key) {
    const val = formData.get(key);
    return typeof val === "string" ? val.trim() : "";
}

// Save player data
// Returns the player's page URL, or { ok: false, error } for expected failures
export async function createPlayer(conventionId, formData) {
    try {
        return await savePlayer(conventionId, formData);
    } catch (err) {
        return toActionFailure(err);
    }
}

async function savePlayer(conventionId, formData) {
    const name = getTrimmedString(formData, "name");
    const contact = getTrimmedString(formData, "contact");
    const description = getTrimmedString(formData, "description");
    const invisible = parseBooleanField(formData.get("invisible"));
    const character = getTrimmedString(formData, "character");
    const series = getTrimmedString(formData, "series");
    const photo = formData.get("photo");

    const hasPhoto = photo instanceof File && photo.size > 0;

    if (!name) {
        console.error("%c[createPlayer] Validation Failed: 'name' is missing");
        throw new UserFacingError("Please fill in all required fields.");
    }

    if (!invisible && (!hasPhoto || !character || !series)) {
        console.error("%c[createPlayer] Validation Failed: Visible player missing photo, character, or series", {
            hasPhoto,
            hasCharacter: Boolean(character),
            hasSeries: Boolean(series),
        });
        throw new UserFacingError("Please fill in all required fields.");
    }

    const appUid = randomUUID();
    const recoveryCode = generateSeededRecoveryCode(appUid);
    const photoPath = hasPhoto ? await createPlayerPhoto(appUid, photo) : null;

    const newRow = {
        convention_id: conventionId,
        app_uid: appUid,
        code: String(Math.ceil(Math.random() * 9999)).padStart(4, "0"),
        targets: "",
        created_at: new Date().toISOString(),
        name,
        contact,
        character,
        series,
        description,
        invisible,
        image_url: photoPath,
        recovery_code: recoveryCode,
        reject_reason: null,
    };

    const { error } = await supabase.from("players").insert(newRow);

    if (error) {
        console.error("%c[createPlayer] DB Insert Failed:", error);

        if (photoPath) {
            const { error: removeError } = await supabase.storage
                .from("hunter-photos")
                .remove([photoPath]);

            if (removeError) {
                console.error("%c[createPlayer] Rollback failed:", removeError);
            }
        }
        throw new UserFacingError("Could not create your player.");
    }

    await requestFreshTargetAssignment(conventionId, appUid);
    return await landPlayer(conventionId, appUid);
}

export async function createPlayerPhoto(playerUid, photo) {
    try {
        if (!playerUid || typeof playerUid !== "string") {
            throw new Error("Player UID is required.");
        }

        if (!(photo instanceof File) || photo.size === 0) {
            return null;
        }

        if (photo.size > MAX_PHOTO_BYTES) {
            throw new UserFacingError(`Your photo exceeds the maximum size (${MAX_PHOTO_MB} MB).`);
        }

        const arrayBuffer = await photo.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);

        const format = detectPhotoFormat(buffer);

        if (!format) {
            throw new UserFacingError("This photo could not be read. Please try another one.");
        }

        // Normalize path and MIME type server-side instead of trusting client inputs
        // Every upload gets its own path, so a replaced photo is never served from cache
        const photoPath = `${playerUid}-${Date.now()}.${format.extension}`;

        const { data: uploadData, error: uploadError } = await supabase.storage
            .from("hunter-photos")
            .upload(photoPath, buffer, {
                contentType: format.contentType,
                cacheControl: "3600",
                upsert: true,
            });

        if (uploadError) {
            console.error("❌ [createPlayerPhoto] Photo Upload Failed:", uploadError);
            throw new UserFacingError("Could not upload photo.");
        }

        return photoPath;
    } catch (err) {
        console.error(
            "❌ [createPlayerPhoto] Failed:",
            err
        );
        throw err;
    }
}

// Update player data
export async function updatePlayerPhoto(playerUid, photo) {
    try {
        if (!playerUid) {
            throw new Error("Player UID is required.");
        }

        if (!(photo instanceof File) || photo.size === 0) {
            return null;
        }

        const currentPlayer = await loadPlayerFromUid(playerUid);

        if (!currentPlayer) {
            throw new Error(`Player not found: ${playerUid}`);
        }

        // Upload first, so that a rejected photo leaves the current one in place
        const oldPhotoPath = currentPlayer.image_url;
        const newPhotoPath = await createPlayerPhoto(playerUid, photo);
        const pathChanged = newPhotoPath !== oldPhotoPath;

        const { data: updatedRows, error: updateError } = await supabase
            .from("players")
            .update({ image_url: newPhotoPath })
            .eq("app_uid", playerUid)
            .select();

        if (updateError) {
            console.error(`❌ [updatePlayerPhoto] DB Update Failed:`, updateError);
            if (pathChanged) {
                await deletePhotoFromStorage(newPhotoPath);
            }
            throw new UserFacingError("Could not save your new photo.");
        }

        // The upload already replaced the old file if the path is the same.
        // A failed delete is logged there and only leaves an unused file behind.
        if (oldPhotoPath && pathChanged) {
            await deletePhotoFromStorage(oldPhotoPath);
        }

        return newPhotoPath;
    } catch (err) {
        console.error(
            `❌ [updatePlayerPhoto] Failed:`,
            err
        );
        throw err;
    }
}

// Returns the updated player, or { ok: false, error } for expected failures
export async function updatePlayer(playerUid, formData) {
    try {
        if (!playerUid) {
            throw new Error("Player UID is required.");
        }

        const name = getTrimmedString(formData, "name");
        const invisible = parseBooleanField(formData.get("invisible"));
        const character = getTrimmedString(formData, "character");
        const series = getTrimmedString(formData, "series");
        const contact = getTrimmedString(formData, "contact");
        const description = getTrimmedString(formData, "description");
        const photo = formData.get("photo");

        if (!name) {
            throw new UserFacingError("Please fill in all required fields.");
        }

        const currentPlayer = await loadPlayerFromUid(playerUid);

        if (!currentPlayer) {
            throw new Error(`Player not found: ${playerUid}`);
        }

        const hasNewPhoto = photo instanceof File && photo.size > 0;
        const willHavePhoto = hasNewPhoto || Boolean(currentPlayer.image_url);

        if (!invisible && (!willHavePhoto || !character || !series)) {
            throw new UserFacingError("Please fill in all required fields.");
        }

        const updates = {
            name,
            invisible,
            character,
            series,
            contact,
            description,
            approved: approvalStatuses.PENDING,
        };

        if (hasNewPhoto) {
            const photoPath = await updatePlayerPhoto(playerUid, photo);
            if (photoPath) {
                updates.image_url = photoPath;
            }
        }

        const { data, error } = await supabase
            .from("players")
            .update(updates)
            .eq("app_uid", playerUid)
            .select();

        if (error) {
            console.error(`❌ [updatePlayer] DB Update Failed:`, {
                code: error.code,
                message: error.message,
                details: error.details,
                hint: error.hint,
            });
            throw new UserFacingError("Could not update player.");
        }

        const result = data?.[0] ?? null;
        return result;
    } catch (err) {
        console.error(
            `❌ [updatePlayer] Failed:`,
            err
        );
        return toActionFailure(err);
    }
}

export async function updatePlayerLastRefresh(playerUid, status) {
    const { data, error } = await supabase
        .from("players")
        .update({ last_refresh: status })
        .eq("app_uid", playerUid)
        .select();

    if (error) {
        console.error("%c[DB] Supabase update failed:", "color: #ef4444; font-weight: bold;", error);
        throw new Error(error.message);
    }

    return data;
}

export async function updatePlayerApproval(playerUid, status) {
    const updates = { approved: status };

    if (
        status === approvalStatuses.APPROVED ||
        status === approvalStatuses.PENDING
    ) {
        updates.reject_reason = null;
    }

    const { data, error } = await supabase
        .from("players")
        .update(updates)
        .eq("app_uid", playerUid)
        .select();

    if (error) throw new Error(error.message);
    return data;
}

export async function updatePlayerRejection(playerUid, message) {
    const { data, error } = await supabase
        .from("players")
        .update({ reject_reason: message })
        .eq("id", playerUid)
        .select();

    if (error) throw new Error(error.message);
    return data;
}

export async function updatePlayerVisibility(playerUid, status) {
    try {
        const { data, error } = await supabase
            .from("players")
            .update({ invisible: status })
            .eq("app_uid", playerUid)
            .select();

        if (error) {
            console.error(`❌ [updatePlayerVisibility] DB update failed:`, {
                code: error.code,
                message: error.message,
                details: error.details,
                hint: error.hint,
            });
            throw new Error(error.message);
        }

        return data;
    } finally {
    }
}

// Remove player data
export async function removePlayerPhotoFromPath(imagePath) {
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
            console.error(`❌ [removePlayerPhotoFromPath] DB update failed:`, {
                code: updateError.code,
                message: updateError.message,
                details: updateError.details,
                hint: updateError.hint,
            });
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

export async function removePlayerPhotoFromUid(playerUid) {
    try {
        // 1. Load player record
        const player = await loadPlayerFromUid(playerUid);
        const imagePath = player?.image_url;

        // 2. Delete file from Supabase Storage
        const storageError = await deletePhotoFromStorage(imagePath);

        // 3. Clear image_url in Supabase DB
        const { data, error: updateError } = await supabase
            .from("players")
            .update({ image_url: null })
            .eq("app_uid", playerUid)
            .select()
            .single();

        if (updateError) {
            console.error(`❌ [removePlayerPhotoFromUid] DB update failed:`, {
                code: updateError.code,
                message: updateError.message,
                details: updateError.details,
                hint: updateError.hint,
            });
            throw new Error(updateError.message);
        }

        return { data, storageError };
    } catch (err) {
        console.error(`❌ [removePlayerPhotoFromUid] Unhandled error:`, err);
        throw err;
    }
}

async function deletePhotoFromStorage(imagePath) {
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
        // 1. loadPlayers returns an array directly
        const players = await loadPlayers(conventionId);

        if (Array.isArray(players) && players.length > 0) {
            const photoPromises = players
                .map((p) => p.image_url)
                .filter(Boolean)
                .map((photoPath) => removePlayerPhotoFromPath(photoPath));

            await Promise.all(photoPromises);
        }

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

// Load player data
export async function loadPlayers(conventionId) {
    const { data: players, error } = await supabase
        .from("players")
        .select("*")
        .eq("convention_id", conventionId);

    if (error) {
        console.error("Supabase Query Error:", error);
    }

    return players;
}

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
        console.error("❌ [loadPlayerFromUid] Supabase Query Error:", {
            code: error.code,
            message: error.message,
            details: error.details,
            hint: error.hint,
        });
        return isArray ? [] : null;
    }

    return isArray ? (players ?? []) : (players?.[0] ?? null);
}

// Load player UID from recovery code
export async function loadPlayerFromRecovery(recoveryCode) {
    const { data: player, error } = await supabase
        .from("players")
        .select("app_uid")
        .eq("recovery_code", recoveryCode)
        .single();

    if (error || !player?.app_uid) {
        console.error("Supabase Query Error:", error);
        throw new Error("Invalid recovery code.");
    }

    return player.app_uid;
}

export async function loadPlayerFromPhoto(photoPath) {
    const { data: player, error } = await supabase
        .from("players")
        .select("app_uid")
        .eq("image_url", photoPath)
        .single();

    if (error) {
        console.error("Supabase Query Error:", error);
    }

    return player.app_uid;
}

export async function loadPlayerLists(conventionId) {
    return await Promise.all([
        supabase.from("players").select("*").eq("convention_id", conventionId).eq("approved", approvalStatuses.PENDING).order("created_at", { ascending: false }),
        supabase.from("players").select("*").eq("convention_id", conventionId).order("invisible", { ascending: true }).order("created_at", { ascending: false }),
        supabase.from("players").select("*").eq("convention_id", conventionId).eq("approved", approvalStatuses.APPROVED).order("score", { ascending: false }),
    ]);
}