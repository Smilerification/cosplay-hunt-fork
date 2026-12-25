"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { Modal } from "@/lib/modals/Modal";
import ConfirmationModal from "@/lib/modals/ConfirmationModal";
import { LoadingDots } from "@/lib/ui/LoadingDots";
import { FormSubmission } from "@/lib/data_transfer/FormSubmission";
import { updatePlayer, updatePlayerApproval } from "@/app/actions/player";
import { InputRow } from "@/lib/visual/InputRow";
import Avatar from "../ui/Avatar";
import { PhotoModal } from "./PhotoModal";
import { DeleteHunterPhotoModal } from "./DeleteHunterPhotoModal";
import { approvalStatuses } from "@/lib/constants";
import { preparePhotoForUpload } from "@/lib/preparePhotoForUpload";

function withCacheBust(url, version) {
    if (!url || url.startsWith("blob:") || url.startsWith("data:")) {
        return url;
    }
    const separator = url.includes("?") ? "&" : "?";
    return `${url}${separator}v=${version}`;
}

function stripCacheBust(url) {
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

export function EditProfileModal({
    hunter,
    photoUrl,
    noticeMessage = "",
    forceVisible = false,
    onClose,
    onPhotoDeleted,
    onProfileUpdated,
}) {
    const [currentHunter, setCurrentHunter] = useState(hunter);
    const [isInvisible, setIsInvisible] = useState(
        forceVisible ? false : Boolean(hunter?.invisible)
    );
    const [activeNotice, setActiveNotice] = useState(noticeMessage);
    const [showPhotoModal, setShowPhotoModal] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [showUpdateConfirm, setShowUpdateConfirm] = useState(false);
    const [pendingForm, setPendingForm] = useState(null);
    const [selectedPhotoUrl, setSelectedPhotoUrl] = useState(photoUrl || null);
    const [formVersion, setFormVersion] = useState(0);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [preparedPhotoFile, setPreparedPhotoFile] = useState(null);
    const [preparingPhoto, setPreparingPhoto] = useState(false);

    useEffect(() => {
        setCurrentHunter(hunter);
        setIsInvisible(forceVisible ? false : Boolean(hunter?.invisible));
    }, [hunter, forceVisible]);

    useEffect(() => {
        setActiveNotice(noticeMessage);
    }, [noticeMessage]);

    useEffect(() => {
        setSelectedPhotoUrl(photoUrl || null);
    }, [photoUrl]);

    useEffect(() => {
        if (!selectedPhotoUrl?.startsWith("blob:")) return;
        return () => {
            URL.revokeObjectURL(selectedPhotoUrl);
        };
    }, [selectedPhotoUrl]);

    const hasPhoto = Boolean(selectedPhotoUrl);
    const avatarName =
        isInvisible && !hasPhoto
            ? currentHunter?.name
            : currentHunter?.character || currentHunter?.name;

    const handlePhotoChange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setError("");
        setPreparingPhoto(true);

        try {
            const photoFile = await preparePhotoForUpload(file);
            setPreparedPhotoFile(photoFile);

            const blobUrl = URL.createObjectURL(photoFile);
            setSelectedPhotoUrl(blobUrl);
        } catch (err) {
            e.target.value = "";
            setPreparedPhotoFile(null);
            setError(err?.message || "Invalid photo file.");
        } finally {
            setPreparingPhoto(false);
        }
    };

    const handleRemovePhotoClick = () => {
        if (!selectedPhotoUrl) return;
        setShowDeleteConfirm(true);
    };

    const handlePhotoDeleted = async () => {
        setPreparedPhotoFile(null);
        setSelectedPhotoUrl(null);
        setIsInvisible(true);
        setCurrentHunter((prev) => (prev ? { ...prev, invisible: true, image_url: null } : prev));
        setFormVersion((prev) => prev + 1);

        if (onPhotoDeleted) {
            await onPhotoDeleted();
        }
    };

    function handleFormSubmit(e) {
        e.preventDefault();
        setError("");

        if (preparingPhoto) {
            setError("Please wait until your photo finishes processing.");
            return;
        }

        setPendingForm({
            formData: new FormData(e.currentTarget),
            photoPreviewUrl: selectedPhotoUrl,
        });
        setShowUpdateConfirm(true);
    }

    async function handleSubmit(e) {
        e?.preventDefault?.();
        if (!pendingForm?.formData) {
            return;
        }

        setSaving(true);
        setError("");

        const { formData, photoPreviewUrl } = pendingForm;

        // Replace raw file in FormData with the converted File if present
        if (preparedPhotoFile) {
            formData.set("photo", preparedPhotoFile, preparedPhotoFile.name);
        }

        const playerUid = currentHunter?.app_uid ?? hunter?.app_uid;
        const uploadedFile = formData.get("photo");
        const hasUploadedFile = uploadedFile instanceof File && uploadedFile.size > 0;

        const res = await FormSubmission({
            action: updatePlayer,
            extraArgs: [playerUid],
            formData,
            onSuccess: async (updatedPlayer) => {
                let approvalData = null;

                if (playerUid) {
                    const res = await updatePlayerApproval(
                        playerUid,
                        approvalStatuses.PENDING
                    );
                    approvalData = res?.[0] ?? null;
                }

                const nextInvisible =
                    typeof approvalData?.invisible === "boolean"
                        ? approvalData.invisible
                        : typeof updatedPlayer?.invisible === "boolean"
                            ? updatedPlayer.invisible
                            : formData.get("invisible") === "on";

                const nextApproved =
                    approvalData?.approved ??
                    updatedPlayer?.approved ??
                    approvalStatuses.PENDING;

                const nextRejectReason =
                    approvalData && "reject_reason" in approvalData
                        ? approvalData.reject_reason
                        : null;

                const nextHunter = updatedPlayer
                    ? {
                        ...currentHunter,
                        ...updatedPlayer,
                        ...approvalData,
                        approved: nextApproved,
                        reject_reason: nextRejectReason,
                        invisible: nextInvisible,
                    }
                    : {
                        ...currentHunter,
                        ...(approvalData || {}),
                        name: formData.get("name") ?? currentHunter?.name,
                        contact: formData.get("contact") ?? currentHunter?.contact,
                        description: formData.get("description") ?? currentHunter?.description,
                        invisible: nextInvisible,
                        character: formData.get("character") ?? currentHunter?.character,
                        series: formData.get("series") ?? currentHunter?.series,
                        approved: nextApproved,
                        reject_reason: nextRejectReason,
                    };

                const version = Date.now();
                const routeCandidate =
                    stripCacheBust(photoUrl) ||
                    (photoPreviewUrl && !photoPreviewUrl.startsWith("blob:")
                        ? stripCacheBust(photoPreviewUrl)
                        : null);

                const baseUrl =
                    hasUploadedFile && photoPreviewUrl?.startsWith("blob:")
                        ? photoPreviewUrl
                        : routeCandidate || photoPreviewUrl || photoUrl;

                const nextPhotoUrl = withCacheBust(baseUrl, version);

                setCurrentHunter(nextHunter);
                setIsInvisible(Boolean(nextHunter?.invisible));
                if (nextPhotoUrl) {
                    setSelectedPhotoUrl(nextPhotoUrl);
                }

                onProfileUpdated?.(nextHunter, nextPhotoUrl, version);
            },
            onError: (err) => {
                console.error(
                    `%c[EditProfileModal] updatePlayer failed:`,
                    "color: #ef4444; font-weight: bold;",
                    err
                );
            },
        });

        setSaving(false);

        if (!res.ok) {
            setError(res.error);
            return;
        }

        setPreparedPhotoFile(null);
        setActiveNotice("");
        setShowUpdateConfirm(false);
        setPendingForm(null);
    }

    return (
        <Modal
            labelledBy="profile-edit-title"
            onClose={() => {
                onClose?.();
            }}
            backdropClassName="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            panelClassName="relative max-h-[86vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-parchment/10 bg-ink-light px-6 py-5"
            handleClassName=""
        >
            <h2 id="profile-edit-title" className="font-display text-2xl text-parchment mb-2">
                Edit Profile
            </h2>

            {activeNotice && (
                <p
                    role="alert"
                    className="mb-4 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2.5 font-body text-sm text-amber-200"
                >
                    {activeNotice}
                </p>
            )}

            <form key={formVersion} onSubmit={handleFormSubmit}>
                <div className="grid w-full min-h-0 grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
                    <section className="flex min-h-0 min-w-0 h-full w-full flex-col items-center justify-between gap-4 p-1 text-center">
                        <div className="flex min-h-0 w-full flex-1 items-center justify-center">
                            {hasPhoto ? (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowPhotoModal(true);
                                    }}
                                    className="group flex w-full flex-col items-center gap-1.5 rounded-2xl transition-transform active:scale-95 focus:outline-none focus:ring-2 focus:ring-parchment/50"
                                >
                                    <Avatar
                                        src={selectedPhotoUrl}
                                        name={avatarName}
                                        className="w-full aspect-square cursor-pointer rounded-2xl text-lg transition-opacity group-hover:opacity-90"
                                    />
                                    <span className="font-body text-xs text-parchment/60 group-hover:text-parchment/85">
                                        Click to expand photo
                                    </span>
                                </button>
                            ) : (
                                <Avatar
                                    src={null}
                                    name={avatarName}
                                    className="w-full aspect-square rounded-2xl text-lg"
                                />
                            )}
                        </div>

                        <div className="w-full shrink-0 text-left">
                            <label className="eyebrow mb-2 block" htmlFor="photo">
                                Change photo
                            </label>
                            <div className="flex items-center gap-2">
                                <input
                                    id="photo"
                                    name="photo"
                                    type="file"
                                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                                    disabled={saving || preparingPhoto}
                                    onChange={handlePhotoChange}
                                    className="block w-full rounded-lg border border-parchment/10 bg-parchment/5 p-2 text-sm text-parchment/70 file:mr-3 file:rounded-md file:border-0 file:bg-parchment/10 file:px-3 file:py-1.5 file:text-sm file:text-parchment disabled:opacity-50"
                                    required={!isInvisible && !selectedPhotoUrl}
                                />
                                <button
                                    type="button"
                                    aria-label="Delete photo"
                                    disabled={!selectedPhotoUrl || saving}
                                    onClick={handleRemovePhotoClick}
                                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-600/80 text-white transition hover:bg-red-600 active:scale-95 disabled:opacity-40"
                                >
                                    <X size={20} strokeWidth={3} />
                                </button>
                            </div>
                        </div>
                    </section>

                    <section className="flex h-full w-full flex-col justify-center py-2">
                        <div className="w-full">
                            <span className="eyebrow mb-2 block">Hunter Details</span>
                            <dl className="grid w-full grid-cols-[max-content_minmax(0,1fr)]">
                                <InputRow
                                    label="Nickname"
                                    value={currentHunter?.name}
                                    name="name"
                                    placeholder="Name on leaderboard"
                                    required={true}
                                />
                                <InputRow
                                    label="Socials"
                                    value={currentHunter?.contact}
                                    name="contact"
                                    placeholder="@handle or contact"
                                />
                                <InputRow
                                    label="About"
                                    value={currentHunter?.description}
                                    name="description"
                                    placeholder="Short bio"
                                    type="textarea"
                                />
                                <InputRow
                                    label="Invisible"
                                    value={isInvisible}
                                    name="invisible"
                                    type="checkbox"
                                    onChange={(e) => {
                                        setIsInvisible(e.target.checked);
                                    }}
                                />
                                <InputRow
                                    label="Character"
                                    value={currentHunter?.character}
                                    name="character"
                                    placeholder="Character name"
                                    required={!isInvisible}
                                />
                                <InputRow
                                    label="Series"
                                    value={currentHunter?.series}
                                    name="series"
                                    placeholder="Anime, game, movie, etc."
                                    required={!isInvisible}
                                />
                            </dl>
                        </div>
                    </section>
                </div>

                <div className="mt-8 mb-2 flex flex-wrap items-center justify-center gap-4">
                    <button
                        type="button"
                        onClick={() => {
                            onClose?.();
                        }}
                        className="btn-secondary px-4 py-2 text-sm"
                        disabled={saving}
                    >
                        Cancel
                    </button>
                    <button type="submit" className="btn-primary px-5 py-2.5 text-sm" disabled={saving}>
                        {saving ? <>Saving<LoadingDots /></> : "Submit changes"}
                    </button>
                </div>
            </form>

            {/* Update Confirmation Modal */}
            <ConfirmationModal
                isOpen={showUpdateConfirm}
                onClose={() => {
                    if (saving) return;
                    setShowUpdateConfirm(false);
                    setError("");
                }}
                onConfirm={handleSubmit}
                title="Confirm Profile Changes"
                description="Are you sure that you want to change your profile data? Your profile will have to be reapproved by staff."
                confirmLabel="Yes, I understand"
                loadingLabel="Saving"
                variant="primary"
                isLoading={saving}
                error={error}
            />

            {/* Full Photo Modal */}
            <PhotoModal
                open={showPhotoModal}
                hunterUid={currentHunter?.app_uid}
                photoUrl={selectedPhotoUrl}
                characterName={currentHunter?.character}
                onClose={() => {
                    setShowPhotoModal(false);
                }}
                onPhotoDeleted={handlePhotoDeleted}
            />

            {/* Delete Photo Confirmation Modal */}
            <DeleteHunterPhotoModal
                isOpen={showDeleteConfirm}
                hunterUid={currentHunter?.app_uid}
                onClose={() => {
                    setShowDeleteConfirm(false);
                }}
                onDeleted={handlePhotoDeleted}
            />
        </Modal>
    );
}