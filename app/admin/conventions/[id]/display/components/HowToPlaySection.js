"use client";

// The instructions take up six lines (the first step wraps), so a line height
// of a sixth of the QR code keeps both blocks exactly the same height.
const QR_SIZE = "min(18vh, 10.2vw)";

export default function HowToPlaySection() {
    return (
        <div className="flex w-full flex-col">
            <p className="eyebrow mb-[1.5vh] text-center text-[clamp(1.75rem,2.4vw,2.75rem)] font-bold leading-none tracking-wide">
                How to play
            </p>

            <div className="flex items-start justify-center gap-[1.6vw]">
                <img
                    src="https://dodo.sau.moe/storage/v1/object/public/branding/qr-cos-hunt.png"
                    alt="Cosplay Hunt QR Code"
                    className="shrink-0 object-contain"
                    style={{ width: QR_SIZE, height: QR_SIZE }}
                />

                <ol
                    className="list-outside list-decimal whitespace-nowrap pl-[3ch] font-mono text-[min(1.1vw,1.95vh)] text-parchment/65"
                    style={{ lineHeight: `calc(${QR_SIZE} / 6)` }}
                >
                    <li>
                        Go to{" "}
                        <b className="text-[1.2em] font-bold leading-none text-flare">
                            cos-hunt.moe
                        </b>{" "}
                        or
                        <br />
                        scan the QR code
                    </li>
                    <li>Upload your selfie</li>
                    <li>Look for your targets</li>
                    <li>Enter their code</li>
                    <li>Score points</li>
                </ol>
            </div>
        </div>
    );
}
