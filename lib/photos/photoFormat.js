/**
 * Detects the photo format from its leading bytes, because the file name and
 * MIME type sent by the browser cannot be trusted.
 *
 * @param {Uint8Array} bytes
 * @param {{ allowPng?: boolean }} [options] - PNG is only meant for logos
 * @returns {{ extension: string, contentType: string } | null} null if unsupported
 */
export function detectPhotoFormat(bytes, { allowPng = false } = {}) {
    if (!(bytes instanceof Uint8Array) || bytes.length < 12) {
        return null;
    }

    const matches = (signature, offset = 0) =>
        signature.every((byte, i) => bytes[offset + i] === byte);

    // "RIFF" <4-byte size> "WEBP"
    if (matches([0x52, 0x49, 0x46, 0x46]) && matches([0x57, 0x45, 0x42, 0x50], 8)) {
        return { extension: "webp", contentType: "image/webp" };
    }

    if (matches([0xff, 0xd8, 0xff])) {
        return { extension: "jpg", contentType: "image/jpeg" };
    }

    if (allowPng && matches([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
        return { extension: "png", contentType: "image/png" };
    }

    return null;
}
