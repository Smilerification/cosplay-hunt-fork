import { preparePhotoForUpload } from "@/lib/photos/preparePhotoForUpload";

/** Scales and converts a convention logo like a hunter photo, but keeps it transparent. */
export function prepareLogoForUpload(file) {
    return preparePhotoForUpload(file, { keepTransparency: true });
}
