"use client";

import { useState } from "react";
import ConfirmationModal from "@/lib/modals/ConfirmationModal";
import { updatePlayerVisibility, removePlayerPhotoFromUid } from "@/app/actions/player";

export function DeleteHunterPhotoModal({
    isOpen,
    hunterUid,
    onClose,
    onDeleted,
}) {
    const [isDeleting, setIsDeleting] = useState(false);

    const handleDeletePhoto = async () => {
        if (!hunterUid) {
            return;
        }

        setIsDeleting(true);

        try {
            await removePlayerPhotoFromUid(hunterUid);
            await updatePlayerVisibility(hunterUid, true);

            await onDeleted?.();
            onClose?.();
        } catch (err) {
            console.error(
                `%c[DeleteHunterPhotoModal] Failed to delete photo:`,
                "color: #ef4444; font-weight: bold;",
                err
            );
        } finally {
            setIsDeleting(false);
        }
    };

    return (
        <ConfirmationModal
            isOpen={isOpen}
            onClose={() => {
                if (!isDeleting) onClose?.();
            }}
            onConfirm={handleDeletePhoto}
            title="Delete your photo?"
            description="Are you sure you want to delete your photo? It is currently not possible to reupload a photo, so you will be put in invisible mode."
            confirmLabel="Yes, delete it"
            cancelLabel="No, keep photo"
            isLoading={isDeleting}
            variant="danger"
        />
    );
}