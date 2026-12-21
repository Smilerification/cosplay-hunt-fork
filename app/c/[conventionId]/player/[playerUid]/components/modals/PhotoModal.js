"use client";

import { useState } from "react";
import { Modal } from "@/lib/modals/Modal";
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
                <Modal
                    labelledBy="photo-modal-title"
                    onClose={() => {
                        onClose?.();
                    }}
                    backdropClassName="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
                    panelClassName="relative max-h-[86vh] w-full max-w-md overflow-y-auto rounded-3xl border border-parchment/10 bg-ink-light px-6 py-5"
                    handleClassName=""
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
                </Modal>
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