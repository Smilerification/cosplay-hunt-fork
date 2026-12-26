"use client";

import { Modal } from "@/components/modals/Modal";

/**
 * Modal in the middle of the screen, without the drag handle.
 *
 * @param {string} [backdropClassName] Stacking order and darkness of the backdrop
 * @param {string} [panelClassName] Width and padding of the panel
 */
export function CenteredModal({
    backdropClassName = "z-[60] bg-black/70",
    panelClassName = "max-w-md px-6 py-5",
    ...modalProps
}) {
    return (
        <Modal
            {...modalProps}
            backdropClassName={`fixed inset-0 flex items-center justify-center p-4 backdrop-blur-sm ${backdropClassName}`}
            panelClassName={`relative max-h-[86vh] w-full overflow-y-auto rounded-3xl border border-parchment/10 bg-ink-light ${panelClassName}`}
            handleClassName=""
        />
    );
}
