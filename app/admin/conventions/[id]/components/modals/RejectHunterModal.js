"use client";

import { useState } from "react";
import { Modal } from "@/lib/modals/Modal";
import { LoadingDots } from "@/lib/ui/LoadingDots";
import { FormSubmission } from "@/lib/data_transfer/FormSubmission";
import { updatePlayerApproval, updatePlayerRejection } from "@/app/actions/player";
import { approvalStatuses } from "@/lib/constants";
import { Eyebrow } from "@/app/c/[conventionId]/player/[playerUid]/components/ui/Eyebrow";

export function RejectHunterModal({
    target,
    onClose,
    onRejected,
}) {
    const [reason, setReason] = useState(target?.reject_reason || "");
    const [error, setError] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    if (!target) {
        return null;
    }

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);
        setIsSubmitting(true);

        const { ok, error: submissionError } = await FormSubmission({
            data: { reason },
            validate: ({ reason: text }) => {
                if (!text || !text.trim()) {
                    return "Please provide a reason for rejecting this hunter.";
                }
                return null;
            },
            action: async () => {
                const trimmedReason = reason.trim();
                await updatePlayerRejection(target.id, trimmedReason);
                const updatedData = await updatePlayerApproval(
                    target.app_uid,
                    approvalStatuses.REJECTED
                );
                return updatedData?.[0] ?? {
                    ...target,
                    reject_reason: trimmedReason,
                    approved: approvalStatuses.REJECTED,
                };
            },
            onSuccess: (updatedTarget) => {
                if (onRejected) {
                    onRejected(updatedTarget);
                }
                onClose();
            },
            onError: (_err, message) => {
                setError(message);
            },
            logExecution: true,
            logPrefix: "RejectHunterModal",
        });

        if (!ok && submissionError) {
            setError(submissionError);
        }

        setIsSubmitting(false);
    };

    return (
        <Modal
            labelledBy="reject-hunter-title"
            onClose={onClose}
            backdropClassName="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            panelClassName="relative max-h-[86vh] w-full max-w-md overflow-y-auto rounded-3xl border border-parchment/10 bg-ink-light px-6 pb-6 pt-12"
            handleClassName=""
        >
            <div className="pt-1">
                <Eyebrow className="text-flare">Reject Submission</Eyebrow>
                <h2
                    id="reject-hunter-title"
                    className="mb-1 mt-0.5 font-display text-3xl text-parchment"
                >
                    Reject {target.character || target.name || "Hunter"}
                </h2>
                <p className="mb-4 font-body text-sm leading-relaxed text-parchment/75">
                    Provide a reason explaining why this hunter was rejected. This will be recorded for the player.
                </p>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label
                            htmlFor="reject-reason"
                            className="mb-1.5 block font-body text-xs font-semibold uppercase tracking-wider text-parchment/70"
                        >
                            Rejection Reasoning
                        </label>
                        <textarea
                            id="reject-reason"
                            name="reason"
                            rows={4}
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            disabled={isSubmitting}
                            placeholder="e.g., Photo is too blurry to identify costume, or character doesn't match convention guidelines..."
                            className="w-full resize-none rounded-xl border border-parchment/15 bg-ink px-3.5 py-2.5 font-body text-sm text-parchment placeholder:text-parchment/35 focus:border-flare/60 focus:outline-none focus:ring-2 focus:ring-flare/30 disabled:opacity-50"
                        />
                    </div>

                    {error && (
                        <p
                            role="alert"
                            className="rounded-xl border border-flare/30 bg-flare/10 px-3 py-2 font-body text-xs text-flare"
                        >
                            {error}
                        </p>
                    )}

                    <div className="flex items-center justify-end gap-3 pt-1">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={isSubmitting}
                            className="cursor-pointer rounded-xl border border-parchment/15 bg-ink px-4 py-2.5 font-body text-sm font-semibold text-parchment/80 transition hover:bg-parchment/10 hover:text-parchment disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="cursor-pointer rounded-xl bg-flare px-4 py-2.5 font-body text-sm font-bold text-ink transition hover:bg-flare/90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare/50 disabled:opacity-50"
                        >
                            {isSubmitting ? <>Rejecting<LoadingDots /></> : "Confirm Rejection"}
                        </button>
                    </div>
                </form>
            </div>
        </Modal>
    );
}