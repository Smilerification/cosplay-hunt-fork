import { supabase } from "@/lib/supabase/server";
import { MAX_PHOTO_BYTES, MAX_PHOTO_MB } from "@/lib/constants";
import { logDbError } from "@/lib/errors/dbErrors";
import { UserFacingError } from "@/lib/errors/userFacingError";
import { isNonEmptyFile } from "@/lib/forms/formFields";
import { detectPhotoFormat } from "@/lib/photos/photoFormat";

// Server only, and without any login check. Keep these out of "use server"
// files: everything exported there can be called by anyone.

export async function createPlayerPhoto(playerUid, photo) {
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
