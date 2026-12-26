"use client";

import { useState } from "react";
import { CenteredModal } from "@/components/modals/CenteredModal";
import { DeleteHunterPhotoModal } from "./DeleteHunterPhotoModal";

// ---------------------------------------------------------------------------
// Full-size photo preview modal with delete confirmation modal
// ---------------------------------------------------------------------------
export function PhotoModal({
    open = true,
    hunterUid,
    photoUrl,
    characterName,
    onClose,
    onPhotoDeleted,
}) {
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

    const handlePhotoDeleted = async () => {
        setShowDeleteConfirm(false);
        await onPhotoDeleted?.();
        onClose?.();
    };

    const headingText = characterName ? `${characterName} photo` : "Character photo";

    return (
        <>
            {open && photoUrl && (
                <CenteredModal
                    labelledBy="photo-modal-title"
                    onClose={() => {
                        onClose?.();
                    }}
                >
                    <h2 id="photo-modal-title" className="sr-only">
                        {headingText}
                    </h2>

                    <div className="flex max-h-[70vh] w-full items-center justify-center overflow-hidden rounded-xl">
                        <img
                            src={photoUrl}
                            alt={characterName || "Player photo"}
                            className="max-h-[70vh] w-auto max-w-full object-contain rounded-xl"
                        />
                    </div>

                    <div className="mt-4 flex w-full justify-end">
                        <button
                            type="button"
                            onClick={() => {
                                setShowDeleteConfirm(true);
                            }}
                            className="rounded-xl bg-red-600/80 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-600"
                        >
                            Delete my photo
                        </button>
                    </div>
                </CenteredModal>
            )}

            <DeleteHunterPhotoModal
                isOpen={showDeleteConfirm}
                hunterUid={hunterUid}
                onClose={() => setShowDeleteConfirm(false)}
                onDeleted={handlePhotoDeleted}
            />
        </>
    );
}