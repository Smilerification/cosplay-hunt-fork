import { MAX_PHOTO_BYTES, MAX_PHOTO_MB } from "@/lib/constants";
import { isNonEmptyFile } from "@/lib/forms/formFields";

const ACCEPTED_IMAGE_TYPES = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
]);

const ACCEPTED_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp"]);
const MAX_HEIGHT_PX = 1000;
const PHOTO_QUALITY = 0.85;

function getFileExtension(filename = "") {
    const parts = filename.toLowerCase().split(".");
    return parts.length > 1 ? parts.pop() : "";
}

function loadImageElement(file) {
    return new Promise((resolve, reject) => {
        const objectUrl = URL.createObjectURL(file);
        const img = new Image();

        img.onload = () => {
            URL.revokeObjectURL(objectUrl);
            resolve(img);
        };

        img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            reject(new Error("Could not decode image file."));
        };

        img.src = objectUrl;
    });
}

function canvasToBlob(canvas, type, quality) {
    return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

function hasTransparency(canvas, ctx) {
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    // Every fourth byte is the opacity of a pixel
    for (let i = 3; i < data.length; i += 4) {
        if (data[i] < 255) return true;
    }
    return false;
}

/**
 * Encodes as WebP, or as JPEG in browsers that cannot encode WebP. Safari does
 * not report this: it silently returns a PNG, so the result must be checked.
 * With keepTransparency, a transparent image becomes a PNG there instead.
 */
async function encodePhoto(canvas, ctx, quality, keepTransparency) {
    const webpBlob = await canvasToBlob(canvas, "image/webp", quality);
    if (webpBlob?.type === "image/webp") {
        return { blob: webpBlob, extension: "webp" };
    }

    if (keepTransparency && hasTransparency(canvas, ctx)) {
        const pngBlob = await canvasToBlob(canvas, "image/png");
        if (pngBlob?.type === "image/png") {
            return { blob: pngBlob, extension: "png" };
        }
    }

    // JPEG has no transparency, so put white behind the image
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const jpegBlob = await canvasToBlob(canvas, "image/jpeg", quality);
    if (jpegBlob?.type === "image/jpeg") {
        return { blob: jpegBlob, extension: "jpg" };
    }

    throw new Error("Could not convert your photo. Please try another one.");
}

/**
 * Validates that a file is a JPG, PNG, or WebP, resizes to max height 1000px,
 * and returns a WebP (or JPEG, if WebP is unavailable) File ready for upload.
 * Throws an error that can be shown to the user, also if the result is too large.
 * Set keepTransparency to get a PNG instead of a JPEG for transparent images.
 */
export async function preparePhotoForUpload(file, options = {}) {
    const {
        maxHeight = MAX_HEIGHT_PX,
        quality = PHOTO_QUALITY,
        keepTransparency = false,
    } = options;

    if (!isNonEmptyFile(file)) {
        throw new Error("Please select a valid image file.");
    }

    const mimeType = (file.type || "").toLowerCase();
    const ext = getFileExtension(file.name);

    if (!ACCEPTED_IMAGE_TYPES.has(mimeType) && !ACCEPTED_EXTENSIONS.has(ext)) {
        throw new Error("Only JPG, PNG, and WebP images are supported.");
    }

    const img = await loadImageElement(file);

    const scale = img.height > maxHeight ? maxHeight / img.height : 1;
    const targetWidth = Math.round(img.width * scale);
    const targetHeight = Math.round(img.height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
        throw new Error("Canvas 2D context is unavailable.");
    }

    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const { blob, extension } = await encodePhoto(canvas, ctx, quality, keepTransparency);

    if (blob.size > MAX_PHOTO_BYTES) {
        const sizeMb = (blob.size / (1024 * 1024)).toFixed(1);
        throw new Error(
            `This image is too large (${sizeMb} MB). The maximum size is ${MAX_PHOTO_MB} MB. Please upload a smaller one.`
        );
    }

    const baseName = (file.name || "photo").replace(/\.[^/.]+$/, "");
    return new File([blob], `${baseName}.${extension}`, {
        type: blob.type,
        lastModified: Date.now(),
    });
}