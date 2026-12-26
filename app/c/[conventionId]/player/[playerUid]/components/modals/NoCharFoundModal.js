"use client";

import { Modal } from "@/components/modals/Modal";

// ---------------------------------------------------------------------------
// No character found — user caught all currently available characters
// ---------------------------------------------------------------------------
export function NoCharFoundModal({ onClose }) {
  return (
    <Modal labelledBy="no-char-found-title" onClose={onClose}>
      <h2
        id="no-char-found-title"
        className="mb-3 mt-0.5 pr-9 font-display text-4xl text-parchment"
      >
        No characters left!
      </h2>
      <p className="font-sans text-sm leading-relaxed text-parchment/80">
        It looks like you have exhausted the current target pool, well done!
        Come back and try to refresh in a bit to see if any new cosplayers
        appeared on site!
      </p>
    </Modal>
  );
}