"use client";

import { useRef, useState } from "react";
import { CircleAlert, CircleCheck, Camera, Check } from "lucide-react";
import { Eyebrow } from "../ui/Eyebrow";
import { CodeDigitsInput } from "../../CodeDigitsInput";
import { Modal } from "@/lib/modals/Modal";
import { checkPlayerCode } from "@/app/actions/target";

// On phones this modal sits at the top of the screen, so the keyboard doesn't
// cover the code input, the messages or the Capture button.
const BACKDROP_CLASS =
    "fixed inset-0 z-[60] flex items-start justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center sm:p-4";
const PANEL_CLASS =
    "relative max-h-[86dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-parchment/10 bg-ink-light px-5 py-5";

const ERROR_MESSAGES = {
    wrong: "That code doesn't match. Double-check and try again.",
    duplicate: "You already captured this Hunter.",
    failed: "Something went wrong, please try again.",
};

export function CaptureModal({
    open = true,
    conventionId,
    hunter,
    target,
    onClose,
    onCapture,
}) {
    if (!open || !target) return null;

    return (
        <Modal
            labelledBy="capture-title"
            onClose={onClose}
            backdropClassName={BACKDROP_CLASS}
            panelClassName={PANEL_CLASS}
            handleClassName=""
        >
            <CaptureContent
                conventionId={conventionId}
                hunter={hunter}
                target={target}
                onClose={onClose}
                onCapture={onCapture}
            />
        </Modal>
    );
}

export function CaptureContent({ conventionId, hunter, target, onClose, onCapture }) {
    const [code, setCode] = useState("");
    const [status, setStatus] = useState("idle"); // idle | checking | success | wrong | duplicate | failed
    const firstInputRef = useRef(null);

    async function handleSubmit() {
        if (code.length !== 4 || status === "checking" || status === "success") return;

        setStatus("checking");

        let correct;
        let result;
        try {
            correct = await checkPlayerCode(conventionId, target.app_uid, code);
            // Wait until the capture is saved before reporting success
            if (correct) result = await onCapture(conventionId, hunter.app_uid, target.app_uid);
        } catch (err) {
            // Keep the code, so the Hunter can submit it again right away
            console.error("[CaptureModal] Capture failed:", err);
            setStatus("failed");
            return;
        }

        if (correct) {
            setStatus(result);
            if (result === "success") setTimeout(onClose, 900);
        } else {
            setStatus("wrong");
            setCode("");
            firstInputRef.current?.focus();
        }
    }

    const isCaptured = status === "success";
    const isDisabled = code.length !== 4 || status === "checking";
    const errorMessage = ERROR_MESSAGES[status];

    return (
        <div className="relative pt-1">
            <Eyebrow>Log a capture</Eyebrow>
            <h2 id="capture-title" className="mb-2 mt-0.5 pr-9 font-display text-3xl text-parchment">
                {target.character}
            </h2>
            <p className="font-body text-[13.5px] leading-relaxed text-parchment/60">
                Ask {target.character ? target.character : "the cosplayer"} for their
                4-digit code and enter it below to capture them.
            </p>

            <CodeDigitsInput
                value={code}
                onChange={(v) => {
                    setCode(v);
                    if (errorMessage) setStatus("idle");
                }}
                onSubmit={handleSubmit}
                locked={status === "checking" || status === "success"}
                firstInputRef={firstInputRef}
                autoFocus
            />

            {errorMessage && (
                <p role="alert" className="mt-1 flex items-center justify-center gap-1.5 font-body text-[13px] text-flare">
                    <CircleAlert size={15} /> {errorMessage}
                </p>
            )}
            {status === "success" && (
                <p className="mt-1 flex items-center justify-center gap-1.5 font-body text-[13px] text-sage">
                    <CircleCheck size={15} /> Capture logged.
                </p>
            )}

            <CaptureButton
                captured={isCaptured}
                disabled={isDisabled}
                onClick={handleSubmit}
                // Keep focus in the code input, so the keyboard stays open
                onMouseDown={(e) => e.preventDefault()}
                className="mt-5"
            />
        </div>
    );
}

export function CaptureButton({
    captured,
    onClick,
    onMouseDown,
    disabled = false,
    className = "",
    label = "Capture",
    capturedLabel = "Logged",
}) {
    const isCaptured = Boolean(captured);
    const isDisabled = isCaptured || disabled;

    return (
        <button
            type="button"
            onClick={onClick}
            onMouseDown={onMouseDown}
            disabled={isDisabled}
            className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 font-body text-[14.5px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-ink-light ${isCaptured
                    ? "cursor-default border border-sage/40 bg-sage/10 text-sage opacity-90"
                    : "cursor-pointer bg-flare text-ink hover:bg-flare-dim active:scale-[0.98] focus-visible:ring-flare/50 disabled:cursor-default disabled:opacity-45"
                } ${className}`}
        >
            {isCaptured ? (
                <>
                    <Check size={17} strokeWidth={2.25} />
                    <span>{capturedLabel}</span>
                </>
            ) : (
                <>
                    <Camera size={17} strokeWidth={2.25} />
                    <span>{label}</span>
                </>
            )}
        </button>
    );
}