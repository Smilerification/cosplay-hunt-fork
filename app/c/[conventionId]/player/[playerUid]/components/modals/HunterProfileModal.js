"use client";

import { useEffect, useState } from "react";
import { Eyebrow } from "../ui/Eyebrow";
import Avatar from "../ui/Avatar";
import { Modal } from "@/lib/modals/Modal";
import { ErrorBubble } from "@/lib/ui/ErrorBubble";
import { updatePlayerVisibility } from "@/app/actions/player";
import { DetailRow } from "../ui/DetailedRow";
import ConfirmationModal from "@/lib/modals/ConfirmationModal";
import { EditProfileModal } from "./EditProfileModal";
import { approvalStatuses } from "@/lib/constants";

export function HunterProfileContent({
    hunter,
    score,
    photoUrl,
    onClose,
    onPhotoDeleted,
    onProfileUpdated,
}) {
    const [currentHunter, setCurrentHunter] = useState(hunter);
    const [showConfirm, setShowConfirm] = useState(false);
    const [isUpdating, setIsUpdating] = useState(false);
    const [currentPhotoUrl, setCurrentPhotoUrl] = useState(photoUrl || null);
    const [photoVersion, setPhotoVersion] = useState(0);
    const [editModalConfig, setEditModalConfig] = useState({
        open: false,
        message: "",
        uncheckInvisible: false,
    });

    useEffect(() => {
        setCurrentHunter(hunter);
    }, [hunter]);

    useEffect(() => {
        setCurrentPhotoUrl(photoUrl || null);
        setPhotoVersion((prev) => prev + 1);
    }, [photoUrl]);

    const isInvisible = Boolean(currentHunter?.invisible);
    const isRejected = currentHunter?.approved === approvalStatuses.REJECTED;
    const rejectReason = currentHunter?.reject_reason?.trim() || null;

    const handleProfileUpdated = (updatedPlayer, nextPhotoUrl, version) => {
        const nextApproved = updatedPlayer?.approved ?? approvalStatuses.PENDING;
        const mergedHunter = {
            ...currentHunter,
            ...updatedPlayer,
            approved: nextApproved,
            reject_reason:
                nextApproved === approvalStatuses.REJECTED
                    ? updatedPlayer?.reject_reason ?? currentHunter?.reject_reason ?? null
                    : null,
            invisible:
                typeof updatedPlayer?.invisible === "boolean"
                    ? updatedPlayer.invisible
                    : isInvisible,
        };

        setCurrentHunter(mergedHunter);

        if (nextPhotoUrl !== undefined) {
            setCurrentPhotoUrl(nextPhotoUrl);
        }

        setPhotoVersion(version ?? Date.now());
        onProfileUpdated?.(mergedHunter, nextPhotoUrl, version);
    };

    const handlePhotoDeletedInternal = async () => {
        setCurrentPhotoUrl(null);
        setCurrentHunter((prev) =>
            prev ? { ...prev, invisible: true, image_url: null } : prev
        );
        setPhotoVersion((prev) => prev + 1);

        if (onPhotoDeleted) {
            await onPhotoDeleted();
        }
    };

    const updateVisibilityStatus = async (status) => {
        if (!currentHunter?.app_uid || isUpdating) {
            return;
        }

        setIsUpdating(true);

        try {
            await updatePlayerVisibility(currentHunter.app_uid, status);
            const updatedHunter = { ...currentHunter, invisible: status };
            setCurrentHunter(updatedHunter);
            setShowConfirm(false);
            onProfileUpdated?.(updatedHunter, currentPhotoUrl, Date.now());
        } catch (err) {
            console.error(
                "%c[HunterProfileContent] Failed to update status:",
                "color: #ef4444; font-weight: bold;",
                err
            );
        } finally {
            setIsUpdating(false);
        }
    };

    const hasRequiredVisibleFields = Boolean(
        (currentHunter?.image_url || currentPhotoUrl) &&
        currentHunter?.character?.trim() &&
        currentHunter?.series?.trim()
    );

    const handleTurnVisibleClick = () => {
        if (!hasRequiredVisibleFields) {
            setEditModalConfig({
                open: true,
                message: "Fill in the required fields to make your profile visible",
                uncheckInvisible: true,
            });
            return;
        }

        setShowConfirm(true);
    };

    return (
        <>
            <Modal
                labelledBy="hunter-profile-title"
                onClose={onClose}
                backdropClassName="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
                panelClassName="relative max-h-[86vh] w-full max-w-md overflow-y-auto rounded-3xl border border-parchment/10 bg-ink-light px-6 py-5"
                handleClassName=""
            >
                <div className="mb-3.5 flex items-center gap-3.5 pr-8">
                    {!isInvisible && currentPhotoUrl ? (
                        <Avatar
                            key={`hunter-avatar-visible-${photoVersion}`}
                            src={currentPhotoUrl}
                            name={currentHunter?.character}
                            className="h-16 w-16 rounded-2xl text-lg"
                        />
                    ) : (
                        <Avatar
                            key={`hunter-avatar-hidden-${photoVersion}`}
                            src={null}
                            name={currentHunter?.name}
                            className="h-16 w-16 rounded-2xl text-lg"
                        />
                    )}

                    <div>
                        <Eyebrow>
                            {isInvisible ? "Invisible" : currentHunter?.series || "Active"}
                        </Eyebrow>
                        <h2
                            id="hunter-profile-title"
                            className="font-display text-[28px] leading-tight text-parchment"
                        >
                            {isInvisible ? currentHunter?.name : currentHunter?.character}
                        </h2>
                    </div>
                </div>

                {isRejected && (
                    <ErrorBubble
                        title="Profile rejected"
                        subtitle="Your profile will not show up for other Hunters. Edit your profile to request a review."
                        message={
                            rejectReason
                                ? `Reason: ${rejectReason}`
                                : "No reason provided."
                        }
                        className="mb-3 mt-2"
                    />
                )}

                {currentHunter?.description && (
                    <p className="mb-4 font-body text-[15px] italic leading-relaxed text-parchment/90">
                        &ldquo;{currentHunter.description}&rdquo;
                    </p>
                )}

                <dl className="divide-y divide-parchment/10 border-t border-parchment/10">
                    <DetailRow label="Hunter" value={currentHunter?.name} />
                    <DetailRow
                        label="Code"
                        value={
                            currentHunter?.code
                                ? String(currentHunter.code).padStart(4, "0")
                                : "----"
                        }
                    />
                    <DetailRow label="Score" value={score} />
                    <DetailRow label="Contact" value={currentHunter?.contact || "—"} />
                </dl>

                <div className="mb-4 mt-10 flex flex-wrap items-center justify-center gap-10 border-parchment/10">
                    <button
                        type="button"
                        onClick={() =>
                            setEditModalConfig({
                                open: true,
                                message: "",
                                uncheckInvisible: false,
                            })
                        }
                        className="btn-secondary px-4 py-2 text-sm"
                    >
                        Edit profile
                    </button>

                    {!isInvisible ? (
                        <button
                            type="button"
                            disabled={isUpdating}
                            className="btn-primary px-5 py-2.5 text-sm disabled:opacity-50"
                            onClick={() => setShowConfirm(true)}
                        >
                            Go invisible
                        </button>
                    ) : (
                        <button
                            type="button"
                            disabled={isUpdating}
                            className="btn-primary px-5 py-2.5 text-sm disabled:opacity-50"
                            onClick={handleTurnVisibleClick}
                        >
                            Turn visible
                        </button>
                    )}
                </div>
            </Modal>

            {/* Visibility Confirmation Modal */}
            <ConfirmationModal
                isOpen={showConfirm}
                onClose={() => {
                    if (!isUpdating) setShowConfirm(false);
                }}
                onConfirm={() => updateVisibilityStatus(!isInvisible)}
                title={isInvisible ? "Turn visible?" : "Go invisible?"}
                description={
                    isInvisible
                        ? "Are you sure you want to become visible again?"
                        : "Are you sure you want to go invisible? Other Hunters will not be able to see your profile until you turn visible again."
                }
                confirmLabel="Yes, I understand"
                cancelLabel="No, take me back!"
                isLoading={isUpdating}
                variant={isInvisible ? "primary" : "danger"}
            />

            {/* Edit Profile Modal */}
            {editModalConfig.open && (
                <EditProfileModal
                    hunter={currentHunter}
                    photoUrl={currentPhotoUrl}
                    noticeMessage={editModalConfig.message}
                    forceVisible={editModalConfig.uncheckInvisible}
                    onClose={() =>
                        setEditModalConfig({
                            open: false,
                            message: "",
                            uncheckInvisible: false,
                        })
                    }
                    onPhotoDeleted={handlePhotoDeletedInternal}
                    onProfileUpdated={handleProfileUpdated}
                />
            )}
        </>
    );
}
