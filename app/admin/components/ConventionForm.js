"use client";

import { useState } from "react";
import { createConvention } from "@/app/actions/convention";
import { FormSubmission } from "@/lib/forms/FormSubmission";
import { prepareLogoForUpload } from "@/lib/photos/prepareLogoForUpload";
import { FormField } from "@/components/ui/FormField";
import { LoadingDots } from "@/components/ui/LoadingDots";

export default function ConventionForm({ onConventionCreated }) {
    const [form, setForm] = useState({
        name: "",
        start_date: "",
        end_date: "",
        theme: "",
        venue: "",
        address: "",
        stand_location: "",
        logo: null,
    });
    const [saving, setSaving] = useState(false);
    const [preparingLogo, setPreparingLogo] = useState(false);
    const [error, setError] = useState("");

    async function handleCreate(e) {
        e.preventDefault();
        setSaving(true);
        setError("");

        const res = await FormSubmission({
            action: createConvention,
            data: form,
        });

        setSaving(false);

        if (!res.ok) {
            setError(res.error);
            return;
        }

        if (onConventionCreated) {
            onConventionCreated();
        }
    }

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

    return (
        <section>
            <h2 className="mb-4 font-display text-xl font-bold">Create a convention</h2>
            <form onSubmit={handleCreate} className="card-shell space-y-4">
                <FormField
                    id="name"
                    label="Name"
                    value={form.name}
                    onChange={(value) => updateForm("name", value)}
                    required
                />
                <FormField
                    id="theme"
                    label="Theme"
                    value={form.theme}
                    onChange={(value) => updateForm("theme", value)}
                />
                <FormField
                    id="venue"
                    label="Venue"
                    value={form.venue}
                    onChange={(value) => updateForm("venue", value)}
                    required
                />
                <FormField
                    id="address"
                    label="Address"
                    value={form.address}
                    onChange={(value) => updateForm("address", value)}
                />
                <FormField
                    id="stand_location"
                    label="Stand location"
                    value={form.stand_location}
                    onChange={(value) => updateForm("stand_location", value)}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <FormField
                        id="start_date"
                        label="Starts"
                        className="min-w-0"
                        type="datetime-local"
                        value={form.start_date}
                        onChange={(value) => updateForm("start_date", value)}
                        required
                    />
                    <FormField
                        id="end_date"
                        label="Ends"
                        className="min-w-0"
                        type="datetime-local"
                        value={form.end_date}
                        onChange={(value) => updateForm("end_date", value)}
                        required
                    />
                </div>
                <div>
                    <label className="eyebrow mb-2 block" htmlFor="photo">
                        Convention logo
                    </label>
                    <input
                        id="logo"
                        type="file"
                        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                        disabled={preparingLogo}
                        onChange={handlePhotoChange}
                        className="block w-full rounded-lg border border-parchment/10 bg-parchment/5 p-3 text-sm text-parchment/70 file:mr-4 file:rounded-md file:border-0 file:bg-parchment/10 file:px-4 file:py-2 file:text-sm file:text-parchment"
                    />
                </div>

                {error && <p className="text-sm text-flare">{error}</p>}

                <button className="btn-primary" type="submit" disabled={saving || preparingLogo}>
                    {saving ? <>Creating<LoadingDots /></> : "Create convention"}
                </button>
            </form>
        </section>
    );
}