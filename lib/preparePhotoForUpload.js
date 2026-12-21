const ACCEPTED_IMAGE_TYPES = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
]);

const ACCEPTED_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp"]);
const MAX_HEIGHT_PX = 1000;
const WEBP_QUALITY = 0.85;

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

export async function isWebpBuffer(buffer) {
    if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
        return false;
    }

    const hasRiffHeader =
        buffer[0] === 0x52 &&
        buffer[1] === 0x49 &&
        buffer[2] === 0x46 &&
        buffer[3] === 0x46;

    const hasWebpSignature =
        buffer[8] === 0x57 &&
        buffer[9] === 0x45 &&
        buffer[10] === 0x42 &&
        buffer[11] === 0x50;

    return hasRiffHeader && hasWebpSignature;
}

/**
 * Validates that a file is a JPG, PNG, or WebP, resizes to max height 1000px,
 * and returns a WebP File ready for upload.
 */
export async function preparePhotoForUpload(file, options = {}) {
    const {
        maxHeight = MAX_HEIGHT_PX,
        quality = WEBP_QUALITY,
    } = options;

    if (!(file instanceof File) || file.size === 0) {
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

    const webpBlob = await new Promise((resolve, reject) => {
        canvas.toBlob(
            (blob) => {
                if (!blob) {
                    reject(new Error("Failed to convert image to WebP."));
                    return;
                }
                resolve(blob);
            },
            "image/webp",
            quality
        );
    });

    const baseName = (file.name || "photo").replace(/\.[^/.]+$/, "");
    return new File([webpBlob], `${baseName}.webp`, {
        type: "image/webp",
        lastModified: Date.now(),
    });
}