"use client";

export default function HowToPlaySection() {
    return (
        <div className="mt-5 flex w-full shrink-0 flex-col">
            <p className="eyebrow mb-2 shrink-0 text-[clamp(1.75rem,2.4vw,2.75rem)] font-bold tracking-wide pb-4">
                How to play
            </p>

            <div className="grid w-full min-h-0 grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] items-center gap-6">
                {/* QR Code Container */}
                <section className="flex h-full w-full items-center justify-center overflow-hidden p-1">
                    <img
                        src="https://dodo.sau.moe/storage/v1/object/public/branding/qr-cos-hunt.png"
                        alt="Cosplay Hunt QR Code"
                        className="h-[clamp(11rem,23vh,19rem)] w-[clamp(11rem,23vh,19rem)] rounded-xl object-contain"
                    />
                </section>

                {/* Instructions Container */}
                <section className="flex h-full flex-col items-start justify-center text-left">
                    <ol className="list-inside list-decimal space-y-2 text-[clamp(1.2rem,1.75vw,2.15rem)] font-semibold leading-snug">
                        <li>
                            <span>
                                Go to{" "}
                                <b className="text-[clamp(1.4rem,2.1vw,2.5rem)] font-black text-flare">
                                    cos-hunt.moe
                                </b>{" "}
                                or scan the QR code
                            </span>
                        </li>
                        <li>Upload your selfie</li>
                        <li>Look for your targets</li>
                        <li>Enter their code</li>
                        <li>Score points</li>
                    </ol>
                </section>
            </div>
        </div>
    );
}