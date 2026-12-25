// Photo route URL that changes whenever the player's photo does, so an open page
// loads the new photo instead of reusing the old one. Needs a player with image_url.
export function getVersionedPhotoUrl(player, conventionId = player?.convention_id) {
    if (!conventionId || !player?.app_uid || !player.image_url) {
        return null;
    }

    const version = encodeURIComponent(player.image_url);
    return `/c/${conventionId}/player/${player.app_uid}/photo?v=${version}`;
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
    const conventionId = target.convention_id || target.conventionId;
    const playerUid = target.app_uid || target.appUid;

    if (conventionId && playerUid) {
        const generatedUrl = `/c/${conventionId}/player/${playerUid}/photo`;
        return generatedUrl;
    }

    // 3. Fall back to image_url if it's already an absolute or valid relative path
    if (target.image_url) {
        return target.image_url;
    }

    return null;
}