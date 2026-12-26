"use server";

import { randomUUID } from "crypto";
import { supabase } from "@/lib/supabaseServer";
import { fillTargetList } from "./target";
import { landPlayer } from "@/lib/landPlayer";
import { generateSeededRecoveryCode } from "@/lib/seededGeneration";
import { approvalStatuses, MAX_PHOTO_BYTES, MAX_PHOTO_MB } from "@/lib/constants";
import { detectPhotoFormat } from "@/lib/photoFormat";
import { UserFacingError, toActionFailure } from "@/lib/userFacingError";
import { getTrimmedString, isNonEmptyFile } from "@/lib/formFields";
import { logDbError } from "@/lib/logDbError";
import { requireAdmin } from "@/lib/requireAdmin";
import { requireHunter } from "@/lib/requireHunter";
import { deletePhotoFromStorage, loadPlayerFromUid } from "@/lib/playerData";

function parseBooleanField(value) {
    return value === "true" || value === "on" || value === true;
}

// The profile fields that a player fills in, both when joining and when editing
function readPlayerFields(formData) {
    return {
        name: getTrimmedString(formData, "name"),
        contact: getTrimmedString(formData, "contact"),
        description: getTrimmedString(formData, "description"),
        invisible: parseBooleanField(formData.get("invisible")),
        character: getTrimmedString(formData, "character"),
        series: getTrimmedString(formData, "series"),
    };
}

// Not async, so that callers can still extend the query, for example with .single()
function updatePlayerRow(playerUid, updates) {
    return supabase
        .from("players")
        .update(updates)
        .eq("app_uid", playerUid)
        .select();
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
    const playerFields = readPlayerFields(formData);
    const { name, invisible, character, series } = playerFields;
    const photo = formData.get("photo");

    const hasPhoto = isNonEmptyFile(photo);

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
        ...playerFields,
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

    // Log in before picking targets, as only the player can fill their own list
    const playerPage = await landPlayer(conventionId, appUid);

    try {
        await fillTargetList(conventionId, appUid);
    } catch (err) {
        // The player exists already, and can request targets on their own page
        console.error("[createPlayer] Could not assign the first targets:", err);
    }

    return playerPage;
}

// Log in with a recovery code
// Returns the player's page URL, or { ok: false, error } for expected failures
export async function recoverPlayer(conventionId, recoveryCode) {
    const { data: player, error } = await supabase
        .from("players")
        .select("app_uid")
        .eq("convention_id", conventionId)
        .eq("recovery_code", recoveryCode)
        .maybeSingle();

    if (error) {
        logDbError("[recoverPlayer] Could not check the recovery code", error);
        return { ok: false, error: "Something went wrong. Please try again." };
    }
    if (!player) {
        return { ok: false, error: "Invalid recovery code." };
    }

    return await landPlayer(conventionId, player.app_uid);
}

async function createPlayerPhoto(playerUid, photo) {
    try {
        if (!playerUid || typeof playerUid !== "string") {
            throw new Error("Player UID is required.");
        }

        if (!isNonEmptyFile(photo)) {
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
async function updatePlayerPhoto(playerUid, photo) {
    try {
        if (!playerUid) {
            throw new Error("Player UID is required.");
        }

        if (!isNonEmptyFile(photo)) {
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

        const { data: updatedRows, error: updateError } = await updatePlayerRow(playerUid, {
            image_url: newPhotoPath,
        });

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

        await requireHunter(playerUid);

        const playerFields = readPlayerFields(formData);
        const { name, invisible, character, series } = playerFields;
        const photo = formData.get("photo");

        if (!name) {
            throw new UserFacingError("Please fill in all required fields.");
        }

        const currentPlayer = await loadPlayerFromUid(playerUid);

        if (!currentPlayer) {
            throw new Error(`Player not found: ${playerUid}`);
        }

        const hasNewPhoto = isNonEmptyFile(photo);
        const willHavePhoto = hasNewPhoto || Boolean(currentPlayer.image_url);

        if (!invisible && (!willHavePhoto || !character || !series)) {
            throw new UserFacingError("Please fill in all required fields.");
        }

        const updates = {
            ...playerFields,
            approved: approvalStatuses.PENDING,
            reject_reason: null,
        };

        if (hasNewPhoto) {
            const photoPath = await updatePlayerPhoto(playerUid, photo);
            if (photoPath) {
                updates.image_url = photoPath;
            }
        }

        const { data, error } = await updatePlayerRow(playerUid, updates);

        if (error) {
            logDbError("[updatePlayer] DB Update Failed", error);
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

export async function updatePlayerApproval(playerUid, status) {
    await requireAdmin();

    const updates = { approved: status };

    if (
        status === approvalStatuses.APPROVED ||
        status === approvalStatuses.PENDING
    ) {
        updates.reject_reason = null;
    }

    const { data, error } = await updatePlayerRow(playerUid, updates);

    if (error) throw new Error(error.message);
    return data;
}

export async function updatePlayerRejection(playerUid, message) {
    await requireAdmin();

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
        await requireHunter(playerUid);

        const { data, error } = await updatePlayerRow(playerUid, { invisible: status });

        if (error) {
            logDbError("[updatePlayerVisibility] DB update failed", error);
            throw new Error(error.message);
        }

        return data;
    } finally {
    }
}

// Remove player data
export async function removePlayerPhotoFromUid(playerUid) {
    try {
        await requireHunter(playerUid);

        // 1. Load player record
        const player = await loadPlayerFromUid(playerUid);
        const imagePath = player?.image_url;

        // 2. Delete file from Supabase Storage
        const storageError = await deletePhotoFromStorage(imagePath);

        // 3. Clear image_url in Supabase DB
        const { data, error: updateError } = await updatePlayerRow(playerUid, {
            image_url: null,
        }).single();

        if (updateError) {
            logDbError("[removePlayerPhotoFromUid] DB update failed", updateError);
            throw new Error(updateError.message);
        }

        return { data, storageError };
    } catch (err) {
        console.error(`❌ [removePlayerPhotoFromUid] Unhandled error:`, err);
        throw err;
    }
}

// Load player data
export async function loadPlayers(conventionId) {
    await requireAdmin();

    const { data: players, error } = await supabase
        .from("players")
        .select("*")
        .eq("convention_id", conventionId);

    if (error) {
        console.error("Supabase Query Error:", error);
    }

    return players;
}

export async function loadPlayerLists(conventionId) {
    await requireAdmin();

    return await Promise.all([
        supabase.from("players").select("*").eq("convention_id", conventionId).eq("approved", approvalStatuses.PENDING).order("created_at", { ascending: false }),
        supabase.from("players").select("*").eq("convention_id", conventionId).order("invisible", { ascending: true }).order("created_at", { ascending: false }),
        supabase.from("players").select("*").eq("convention_id", conventionId).eq("approved", approvalStatuses.APPROVED).order("score", { ascending: false }),
    ]);
}