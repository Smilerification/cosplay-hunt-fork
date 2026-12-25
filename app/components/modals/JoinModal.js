"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createPlayer } from "@/app/actions/player";
import { MAX_PHOTO_BYTES, MAX_PHOTO_MB } from "@/lib/constants";
import { Modal } from "@/lib/modals/Modal";
import { LoadingDots } from "@/lib/ui/LoadingDots";
import { FormSubmission } from "@/lib/data_transfer/FormSubmission";
import { preparePhotoForUpload } from "@/lib/preparePhotoForUpload";

export default function JoinModal({ convention, onClose }) {
    const router = useRouter();
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const [preparingPhoto, setPreparingPhoto] = useState(false);
    const [form, setForm] = useState({
        name: "",
        contact: "",
        character: "",
        series: "",
        description: "",
        invisible: false,
        photo: null,
    });

    function updateForm(field, value) {
        setForm((prev) => ({ ...prev, [field]: value }));
    }

    async function handlePhotoChange(e) {
        const rawFile = e.target.files?.[0] ?? null;
        setError("");

        if (!rawFile) {
            updateForm("photo", null);
            return;
        }

        setPreparingPhoto(true);
        try {
            const photoFile = await preparePhotoForUpload(rawFile);

            if (photoFile.size > MAX_PHOTO_BYTES) {
                e.target.value = "";
                updateForm("photo", null);
                setError(
                    `Your photo is too large (${(photoFile.size / (1024 * 1024)).toFixed(1)} MB) and exceeds the maximum size (${MAX_PHOTO_MB} MB). Please upload a smaller photo.`
                );
                return;
            }

            updateForm("photo", photoFile);
        } catch (err) {
            e.target.value = "";
            updateForm("photo", null);
            setError(err?.message || "Invalid photo file.");
        } finally {
            setPreparingPhoto(false);
        }
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setError("");

        if (preparingPhoto) {
            setError("Please wait until your photo finishes processing.");
            return;
        }

        if (!form.invisible && !form.photo) {
            setError("Please upload a photo, or mark yourself as invisible.");
            return;
        }

        if (!form.invisible && form.photo && form.photo.size > MAX_PHOTO_BYTES) {
            setError(
                `Your photo is too large (${(form.photo.size / (1024 * 1024)).toFixed(1)} MB) and exceeds the maximum size (${MAX_PHOTO_MB} MB). Please upload a smaller photo.`
            );
            return;
        }

        setSaving(true);

        const payload = {
            name: form.name,
            contact: form.contact,
            description: form.description,
            invisible: form.invisible,
            ...(form.invisible
                ? {}
                : {
                    character: form.character,
                    series: form.series,
                    photo: form.photo,
                }),
        };

        const res = await FormSubmission({
            action: createPlayer,
            extraArgs: [convention.id],
            data: payload,
            logExecution: true,
            logPrefix: "handleSubmit",
        });

        if (!res.ok) {
            setError(res.error);
            setSaving(false);
            return;
        }

        if (typeof res.result === "string") {
            // Not window.location.assign: leaving the page here can cut off the
            // server action's response and flash Next's error screen.
            router.push(res.result);
            return;
        }


    }

    return (
        <Modal
            onClose={onClose}
            labelledBy="join-modal-title"
            handleClassName=""
            backdropClassName="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            panelClassName="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-black p-6 shadow-2xl sm:p-8"
        >
            <div className="mb-8 pr-8">
                <p className="eyebrow mb-2">Join the game</p>
                <h2 id="join-modal-title" className="font-display text-3xl font-bold">
                    Create your character
                </h2>
                <p className="mt-2 text-sm text-parchment/50">
                    Enter your cosplay details so other hunters can find you.
                </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
                <div className="rounded-lg border border-parchment/10 p-4">
                    <label htmlFor="invisible" className="flex cursor-pointer items-start gap-3">
                        <input
                            id="invisible"
                            type="checkbox"
                            checked={form.invisible}
                            onChange={(e) => {
                                const checked = e.target.checked;
                                updateForm("invisible", checked);
                                if (checked) updateForm("photo", null);
                            }}
                            className="mt-1 h-4 w-4"
                        />
                        <span>
                            <span className="block font-bold">Invisible</span>
                            <span className="mt-1 block text-sm text-parchment/50">
                                Hide my cosplay from the public hunt. If unchecked, you must provide a photo.
                            </span>
                        </span>
                    </label>
                </div>

                {!form.invisible && (
                    <>
                        <div className="grid gap-5 sm:grid-cols-2">
                            <div>
                                <label className="eyebrow mb-2 block" htmlFor="character">
                                    Character
                                </label>
                                <input
                                    id="character"
                                    className="field-input"
                                    type="text"
                                    placeholder="Character name"
                                    value={form.character}
                                    onChange={(e) => updateForm("character", e.target.value)}
                                    required
                                />
                            </div>
                            <div>
                                <label className="eyebrow mb-2 block" htmlFor="series">
                                    Series
                                </label>
                                <input
                                    id="series"
                                    className="field-input"
                                    type="text"
                                    placeholder="Anime, game, movie, etc."
                                    value={form.series}
                                    onChange={(e) => updateForm("series", e.target.value)}
                                    required
                                />
                            </div>
                        </div>

                        <div>
                            <label className="eyebrow mb-2 block" htmlFor="photo">
                                Upload Selfie
                            </label>
                            <input
                                id="photo"
                                type="file"
                                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                                disabled={saving || preparingPhoto}
                                onChange={handlePhotoChange}
                                required
                                className="block w-full rounded-lg border border-parchment/10 bg-parchment/5 p-3 text-sm text-parchment/70 file:mr-4 file:rounded-md file:border-0 file:bg-parchment/10 file:px-4 file:py-2 file:text-sm file:text-parchment disabled:opacity-50"
                            />
                            <p className="mt-2 text-xs text-parchment/40">
                                This photo will be shown to other players hunting for your character.
                            </p>
                        </div>
                    </>
                )}

                <div>
                    <label className="eyebrow mb-2 block" htmlFor="participant-name">
                        Nickname
                    </label>
                    <input
                        id="participant-name"
                        className="field-input"
                        type="text"
                        placeholder="Name on leaderboard"
                        value={form.name}
                        onChange={(e) => updateForm("name", e.target.value)}
                        required
                    />
                </div>

                <div>
                    <label className="eyebrow mb-2 block" htmlFor="participant-contact">
                        Socials
                    </label>
                    <input
                        id="participant-contact"
                        className="field-input"
                        type="text"
                        placeholder="Instagram, Discord, TikTok, E-mail, etc."
                        value={form.contact}
                        onChange={(e) => updateForm("contact", e.target.value)}
                    />
                </div>

                <div>
                    <label className="eyebrow mb-2 block" htmlFor="description">
                        Description
                    </label>
                    <textarea
                        id="description"
                        className="field-input"
                        rows={4}
                        placeholder="Anything else you'd like hunters to know..."
                        value={form.description}
                        onChange={(e) => updateForm("description", e.target.value)}
                    />
                </div>

                {error && <p className="text-sm text-flare">{error}</p>}

                <div className="flex flex-col-reverse gap-3 pt-3 sm:flex-row sm:justify-end">
                    <button type="button" className="btn-secondary" onClick={onClose}>
                        Cancel
                    </button>
                    <button
                        type="submit"
                        className="btn-primary disabled:opacity-50"
                        disabled={saving || preparingPhoto}
                    >
                        {saving ? <>Joining<LoadingDots /></> : preparingPhoto ? <>Processing photo<LoadingDots /></> : "Join The Game"}
                    </button>
                </div>
            </form>
        </Modal>
    );
}