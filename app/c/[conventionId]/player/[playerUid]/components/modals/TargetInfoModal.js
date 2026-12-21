"use client";

import { useEffect, useState } from "react";
import { Eyebrow } from "../ui/Eyebrow";
import { Modal } from "@/lib/modals/Modal";
import { ErrorBubble } from "@/lib/ui/ErrorBubble";
import { initialsFor } from "../utils/hunterUtils";
import { approvalStatusLabels, approvalStatuses } from "@/lib/constants";
import { updatePlayerApproval } from "@/app/actions/player";
import { CaptureButton } from "./CaptureModal";
import { DetailRow } from "../ui/DetailedRow";
import { formatNumber } from "@/lib/formatNumber";
import { getPhotoUrl } from "@/lib/getPhotoUrl";
import { RejectHunterModal } from "@/app/admin/conventions/[id]/components/modals/RejectHunterModal";

// ---------------------------------------------------------------------------
// Modal contents
// ---------------------------------------------------------------------------
export function TargetInfoContent({
    target,
    onClose,
    isAdmin = false,
    closeOnAction = false,
    captured = false,
    onOpenCapture,
    onUpdateTarget,
}) {
    const photoUrl = getPhotoUrl(target);

    const [errored, setErrored] = useState(false);
    const [currentApprovedStatus, setCurrentApprovedStatus] = useState(target?.approved);
    const [currentRejectReason, setCurrentRejectReason] = useState(target?.reject_reason || null);
    const [isUpdating, setIsUpdating] = useState(false);
    const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);

    useEffect(() => {
        setErrored(false);
        setCurrentApprovedStatus(target?.approved);
        setCurrentRejectReason(target?.reject_reason || null);
        setIsRejectModalOpen(false);
    }, [target?.app_uid, target?.approved, target?.reject_reason, photoUrl]);

    if (!target) {
        return null;
    }

    const showImage = Boolean(photoUrl) && !errored;
    const isRejected = currentApprovedStatus === approvalStatuses.REJECTED;
    const rejectReason = currentRejectReason?.trim() || null;

    const handleCaptureClick = () => {
        if (onOpenCapture && target) {
            onClose();
            onOpenCapture(target);
        }
    };

    const updateApprovalStatus = async (status) => {
        if (!target?.app_uid) {
            return;
        }

        setIsUpdating(true);

        try {
            const data = await updatePlayerApproval(target.app_uid, status);

            setCurrentApprovedStatus(status);

            if (
                status === approvalStatuses.APPROVED ||
                status === approvalStatuses.PENDING
            ) {
                setCurrentRejectReason(null);
            }

            if (onUpdateTarget && data?.[0]) {
                onUpdateTarget(data[0]);
            }

            if (closeOnAction) {
                onClose();
            }
        } catch (err) {
            console.error(
                "%c[TargetInfoContent] Failed to update status:",
                "color: #ef4444; font-weight: bold;",
                err
            );
        } finally {
            setIsUpdating(false);
        }
    };

    const handleHunterRejected = (updatedTarget) => {
        setCurrentApprovedStatus(approvalStatuses.REJECTED);
        setCurrentRejectReason(updatedTarget?.reject_reason || null);

        if (onUpdateTarget && updatedTarget) {
            onUpdateTarget(updatedTarget);
        }

        if (closeOnAction) {
            onClose();
        }
    };

    return (
        <>
            <Modal
                labelledBy="target-info-title"
                onClose={onClose}
                backdropClassName="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
                panelClassName="relative max-h-[86vh] w-full max-w-md overflow-y-auto rounded-3xl border border-parchment/10 bg-ink-light px-6 pb-5 pt-12"
                handleClassName=""
            >
                <div className="pt-1">
                    <div className="mb-4 flex aspect-[16/11] w-full items-center justify-center overflow-hidden rounded-2xl bg-ink">
                        {showImage ? (
                            <img
                                src={photoUrl}
                                alt={target.character || "Target"}
                                onError={() => setErrored(true)}
                                className="max-h-full max-w-full object-contain"
                            />
                        ) : (
                            <span className="font-mono text-4xl text-parchment/40">
                                {initialsFor(target.character || target.name)}
                            </span>
                        )}
                    </div>

                    <Eyebrow>{target.series || "Unknown series"}</Eyebrow>
                    <h2
                        id="target-info-title"
                        className="mb-1 mt-0.5 font-display text-4xl text-parchment"
                    >
                        {target.character || "Unidentified Cosplayer"}
                    </h2>

                    {isAdmin && isRejected && (
                        <ErrorBubble
                            title="Rejection Reason"
                            message={rejectReason || "No reason provided."}
                            className="mb-3 mt-2"
                        />
                    )}

                    {target.description && (
                        <p className="mb-4 font-body text-[15px] italic leading-relaxed text-parchment/90">
                            &ldquo;{target.description}&rdquo;
                        </p>
                    )}

                    {/* ---------------------------------------------------- */}
                    {/* SHIELDED ADMIN DATA                                   */}
                    {/* ---------------------------------------------------- */}
                    {isAdmin ? (
                        <div className="mt-4 border-t border-parchment/10 pt-2">
                            <Eyebrow className="mb-1 text-flare">Admin Details</Eyebrow>
                            <dl className="divide-y divide-parchment/10">
                                <DetailRow label="Player Name" value={target.name || "—"} />
                                <DetailRow
                                    label="Code"
                                    value={target?.code ? String(target.code).padStart(4, "0") : "----"}
                                />
                                <DetailRow label="Contact" value={target.contact || "—"} />
                                <DetailRow
                                    label="Visibility"
                                    value={target.invisible ? "Invisible" : "Visible"}
                                />
                                <DetailRow
                                    label="Approval"
                                    value={approvalStatusLabels[currentApprovedStatus] || "-"}
                                />
                                <DetailRow
                                    label="Recovery code"
                                    value={target?.recovery_code ? formatNumber(target.recovery_code) : "-"}
                                />
                            </dl>

                            {/* Approval Buttons */}
                            <div className="flex items-center justify-center gap-3 pt-2">
                                <button
                                    type="button"
                                    disabled={isUpdating}
                                    onClick={() => setIsRejectModalOpen(true)}
                                    className="flex-1 cursor-pointer rounded-xl border border-flare/30 bg-flare/10 px-4 py-2.5 font-body text-sm font-semibold text-flare transition-all hover:bg-flare hover:text-ink active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare/50"
                                >
                                    Reject
                                </button>

                                <button
                                    type="button"
                                    disabled={isUpdating}
                                    onClick={() => updateApprovalStatus(approvalStatuses.APPROVED)}
                                    className="flex-1 cursor-pointer rounded-xl bg-sage px-4 py-2.5 font-body text-sm font-bold text-ink transition-all hover:bg-sage/90 hover:shadow-lg hover:shadow-sage/10 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage/50"
                                >
                                    Approve
                                </button>
                            </div>
                        </div>
                    ) : (
                        /* ---------------------------------------------------- */
                        /* PUBLIC INSTRUCTIONS                                  */
                        /* ---------------------------------------------------- */
                        <div className="mt-3 space-y-4">
                            <p className="font-body text-sm leading-relaxed text-parchment/80">
                                See if you can spot {target.character || "this cosplayer"}! Once you
                                find them, ask for their 4-digit code to score points!
                            </p>

                            <CaptureButton
                                captured={captured}
                                onClick={handleCaptureClick}
                            />
                        </div>
                    )}
                </div>
            </Modal>

            {isAdmin && isRejectModalOpen && (
                <RejectHunterModal
                    target={{ ...target, reject_reason: currentRejectReason }}
                    onClose={() => setIsRejectModalOpen(false)}
                    onRejected={handleHunterRejected}
                />
            )}
        </>
    );
}
