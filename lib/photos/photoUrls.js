/** URL of the route that serves a player's photo, or null if an ID is missing. */
export function getPhotoRoute(conventionId, playerUid) {
    if (!conventionId || !playerUid) {
        return null;
    }

    return `/c/${conventionId}/player/${playerUid}/photo`;
}

// Photo route URL that changes whenever the player's photo does, so an open page
// loads the new photo instead of reusing the old one. Needs a player with image_url.
export function getVersionedPhotoUrl(player, conventionId = player?.convention_id) {
    const photoRoute = getPhotoRoute(conventionId, player?.app_uid);

    if (!photoRoute || !player.image_url) {
        return null;
    }

    const version = encodeURIComponent(player.image_url);
    return `${photoRoute}?v=${version}`;
}

export function getPhotoUrl(target) {
    if (!target) {
        return null;
    }

    // 1. If target already has an explicit photo route or relative path provided by parent
    if (target.photoUrl) {
        return target.photoUrl;
    }

    // 2. Build route URL if target has convention_id and app_uid / id
    const photoRoute = getPhotoRoute(
        target.convention_id || target.conventionId,
        target.app_uid || target.appUid
    );

    if (photoRoute) {
        return photoRoute;
    }

    // 3. Fall back to image_url if it's already an absolute or valid relative path
    if (target.image_url) {
        return target.image_url;
    }

    return null;
}

/** Adds a version to a photo URL, so the browser loads it again. */
export function withCacheBust(url, version) {
    if (!url || url.startsWith("blob:") || url.startsWith("data:")) {
        return url;
    }
    const separator = url.includes("?") ? "&" : "?";
    return `${url}${separator}v=${version}`;
}

/** Removes the version that withCacheBust added. */
export function stripCacheBust(url) {
    if (!url || url.startsWith("blob:") || url.startsWith("data:")) {
        return url;
    }
    return url
        .replace(/([?&])v=\d+(&|$)/, (_, prefix, suffix) => {
            if (prefix === "?" && suffix === "&") return "?";
            if (prefix === "&") return suffix;
            return "";
        })
        .replace(/\?$/, "");
}
