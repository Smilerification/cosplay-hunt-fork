import { MAX_PHOTO_BYTES, MAX_PHOTO_MB } from "@/lib/constants";
import { preparePhotoForUpload } from "@/lib/photos/preparePhotoForUpload";

/** Scales and converts a convention logo like a hunter photo, but keeps it transparent. */
export async function prepareLogoForUpload(file) {
    const logo = await preparePhotoForUpload(file, { keepTransparency: true });

    if (logo.size > MAX_PHOTO_BYTES) {
        throw new Error(`This logo is too large. The maximum size is ${MAX_PHOTO_MB} MB.`);
    }

    return logo;
}
