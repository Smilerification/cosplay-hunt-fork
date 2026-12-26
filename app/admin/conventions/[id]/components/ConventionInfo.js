"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatDateTime } from "@/lib/format/formatDateTime";
import Avatar from "@/components/ui/Avatar";
import { X } from "lucide-react";
import { InputRow } from "@/components/ui/InputRow";
import ConfirmationModal from "@/components/modals/ConfirmationModal";
import { removeConventionLogo, updateConvention } from "@/app/actions/convention";
import { FormSubmission } from "@/lib/forms/FormSubmission";
import { prepareLogoForUpload } from "@/lib/photos/prepareLogoForUpload";

export function ConventionInfo({ convention }) {
    const [form, setForm] = useState({
        name: convention?.name || "",
        start_date: convention?.start_date || "",
        end_date: convention?.end_date || "",
        theme: convention?.theme || "",
        venue: convention?.venue || "",
        address: convention?.address || "",
        stand_location: convention?.stand_location || "",
        logo: convention?.logo_url || null,
    });

    const router = useRouter();
    const [saving, setSaving] = useState(false);
    const [preparingLogo, setPreparingLogo] = useState(false);
    const [logoToDelete, setLogoToDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [error, setError] = useState("");
    const [logoVersion, setLogoVersion] = useState(0);
    const [hasLogo, setHasLogo] = useState(
        Boolean(convention?.logo_url && convention.logo_url.trim() !== "")
    );

    const avatarSrc = `/c/${convention?.id}/logo?v=${logoVersion}`;

    function updateForm(field, value) {
        setForm((prev) => ({ ...prev, [field]: value }));
    }

    async function handlePhotoChange(e) {
        const input = e.target;
        const file = input.files?.[0] ?? null;
        setError("");
        updateForm("logo", null);

        if (!file) return;

        setPreparingLogo(true);
        try {
            updateForm("logo", await prepareLogoForUpload(file));
        } catch (err) {
            input.value = "";
            setError(err?.message || "Invalid logo file.");
        } finally {
            setPreparingLogo(false);
        }
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setSaving(true);
        setError("");

        const formData = new FormData(e.currentTarget);
        formData.append("name", form.name);
        formData.append("start_date", form.start_date);
        formData.append("end_date", form.end_date);
        formData.append("theme", form.theme);
        formData.append("venue", form.venue);
        formData.append("address", form.address);
        formData.append("stand_location", form.stand_location);
        if (form.logo instanceof File) {
            formData.set("logo", form.logo);
        }

        const res = await FormSubmission({
            action: updateConvention,
            extraArgs: [convention.id],
            formData,
            onError: (err) => {
                console.error(
                    `%c[ConventionInfo] updateConvention failed:`,
                    "color: #ef4444; font-weight: bold;",
                    err
                );
            },
        });

        setSaving(false);
        router.refresh();

        if (!res.ok) {
            setError(res.error);
        } else if (form.logo instanceof File) {
            // Show the new logo right away
            setLogoVersion((prev) => prev + 1);
        }
    }

    async function handleDeletePhoto() {
        if (!logoToDelete) {
            return;
        }

        setDeleting(true);
        setError("");

        try {
            const actionError = await removeConventionLogo(logoToDelete.id);

            if (actionError) {
                throw new Error("Failed to delete the convention logo.");
            }

            setHasLogo(false);
            setLogoVersion((prev) => prev + 1);
            setLogoToDelete(null);
            router.refresh();
        } catch (err) {
            console.error(
                `%c[ConventionInfo] Deletion process failed:`,
                "color: #ef4444; font-weight: bold;",
                err
            );
            setError(err?.message || "An unexpected error occurred.");
        } finally {
            setDeleting(false);
        }
    }

    return (
        <>
            <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid w-full min-h-0 grid-cols-2 gap-4 items-stretch">
                    <section className="flex min-h-0 min-w-0 h-full w-full flex-col items-center justify-between gap-4 p-1 text-center">
                        <div className="flex min-h-0 w-full flex-1 items-center justify-center">
                            <Avatar
                                key={`${convention.id}-${logoVersion}`}
                                src={avatarSrc}
                                name={convention?.name}
                                className="h-full max-h-80 aspect-square max-w-full rounded-xl"
                            />
                        </div>

                        <div className="w-full shrink-0 text-left">
                            <label className="eyebrow mb-2 block" htmlFor="photo">
                                Change logo
                            </label>
                            <div className="flex items-center gap-2">
                                <input
                                    id="photo"
                                    type="file"
                                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                                    disabled={preparingLogo}
                                    onChange={handlePhotoChange}
                                    className="block w-full rounded-lg border border-parchment/10 bg-parchment/5 p-3 text-sm text-parchment/70 file:mr-4 file:rounded-md file:border-0 file:bg-parchment/10 file:px-4 file:py-2 file:text-sm file:text-parchment"
                                />
                                <button
                                    type="button"
                                    aria-label={`Delete ${convention.name}`}
                                    onClick={() => {
                                        if (convention?.logo_url == null || convention.logo_url.trim() === "") {
                                            return;
                                        }
                                        setError("");
                                        setLogoToDelete(convention);
                                    }}
                                    className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-600/80 text-white transition hover:bg-red-600 active:scale-95"
                                >
                                    <X size={20} strokeWidth={3} />
                                </button>
                            </div>
                        </div>
                    </section>

                    <section className="flex h-full w-full flex-col justify-center py-2">
                        <div className="mt-4 w-full pt-2">
                            <span className="eyebrow mb-2 block">Convention Details</span>
                            <dl className="grid w-full grid-cols-[max-content_minmax(0,1fr)]">
                                <InputRow label="Name" value={convention?.name} name="name" placeholder="Convention name" required={true} />
                                <InputRow label="Theme" value={convention?.theme} name="theme" placeholder="Convention theme" />
                                <InputRow label="Venue" value={convention?.venue} name="venue" placeholder="Convention venue" required={true} />
                                <InputRow label="Address" value={convention?.address} name="address" placeholder="Convention address" />
                                <InputRow label="Stand location" value={convention?.stand_location} name="stand_location" placeholder="Convention stand location" />
                                <InputRow label="Start date" value={formatDateTime(convention?.start_date)} name="start_date" placeholder="Convention start date" required={true} type="datetime-local" />
                                <InputRow label="End date" value={formatDateTime(convention?.end_date)} name="end_date" placeholder="Convention end date" required={true} type="datetime-local" />
                            </dl>
                        </div>
                    </section>
                </div>

                {/* While deleting the logo, the confirmation modal shows the error */}
                {error && !logoToDelete && (
                    <p role="alert" className="text-center text-sm text-flare">{error}</p>
                )}

                <div className="mt-10 mb-4 border-parchment/10 flex flex-wrap items-center justify-center gap-10">
                    <button
                        type="button"
                        onClick={() => console.log(`TODO: Implement remove all players functionality`)}
                        className="px-4 py-2 text-sm rounded-xl font-medium transition-colors disabled:opacity-50 bg-red-600/80 hover:bg-red-600 text-white"
                        disabled={saving}
                    >
                        Remove all players
                    </button>

                    <button type="submit" className="btn-primary" disabled={saving || preparingLogo}>
                        Submit changes
                    </button>

                    <button
                        type="button"
                        onClick={() => console.log(`TODO: Implement export data functionality`)}
                        className="btn-secondary px-4 py-2 text-sm"
                        disabled={saving}
                    >
                        Export data
                    </button>
                </div>
            </form>

            <ConfirmationModal
                isOpen={Boolean(logoToDelete)}
                onClose={() => {
                    setLogoToDelete(null);
                }}
                onConfirm={handleDeletePhoto}
                title="Delete Logo?"
                itemName={logoToDelete ? `the logo of ${logoToDelete.name}` : ""}
                confirmLabel="Yes, delete"
                loadingLabel="Deleting"
                isLoading={deleting}
                error={error}
                variant="danger"
            />
        </>
    );
}