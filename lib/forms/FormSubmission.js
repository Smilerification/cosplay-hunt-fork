import { isRedirectError } from "next/dist/client/components/redirect-error";

const GENERIC_ERROR = "Something went wrong. Please try again.";

/**
 * Standard backend submission helper for forms.
 * Builds FormData, optionally validates, invokes the action, and handles errors.
 *
 * @param {Object} options
 * @param {Function} options.action - Async backend action to call (receives formData and any extra args).
 *   May return { ok: false, error } to report an expected failure.
 * @param {Record<string, any>} [options.data] - Key/value pairs to serialize into FormData
 * @param {FormData} [options.formData] - Optional pre-built FormData instance
 * @param {Array<string>} [options.excludeKeys] - Keys in `data` to skip when building FormData
 * @param {Function} [options.validate] - Optional (data) => string | null | undefined error message
 * @param {Function} [options.onSuccess] - Optional callback after action completes
 * @param {Function} [options.onError] - Optional (err, message) => void hook
 * @param {boolean} [options.logExecution=false] - Log execution ID, duration, and errors
 * @param {string} [options.logPrefix="FormSubmission"]
 * @param {Array<any>} [options.extraArgs=[]] - Extra arguments passed before formData if needed
 * @returns {Promise<{ ok: boolean, error?: string, result?: any }>}
 */
export async function FormSubmission({
    action,
    data = {},
    formData: existingFormData,
    excludeKeys = [],
    validate,
    onSuccess,
    onError,
    logExecution = false,
    logPrefix = "FormSubmission",
    extraArgs = [],
}) {
    const execId = Math.random().toString(36).substring(2, 9);
    const startTime = performance.now();

    if (typeof action !== "function") {
        throw new Error("FormSubmission requires a valid action function.");
    }

    if (validate) {
        const validationError = validate(data);
        if (validationError) {
            return { ok: false, error: validationError };
        }
    }

    const formData = existingFormData ?? new FormData();

    if (!existingFormData && data && typeof data === "object") {
        const excluded = new Set(excludeKeys);
        for (const [key, value] of Object.entries(data)) {
            if (excluded.has(key) || value === undefined || value === null) {
                continue;
            }
            if (value instanceof File || value instanceof Blob) {
                formData.append(key, value);
            } else {
                formData.append(key, String(value));
            }
        }
    }

    try {
        const result = await action(...extraArgs, formData);
        if (result?.ok === false) {
            const message = result.error ?? GENERIC_ERROR;
            if (onError) {
                onError(new Error(message), message);
            }
            return { ok: false, error: message };
        }
        if (onSuccess) {
            await onSuccess(result);
        }
        return { ok: true, result };
    } catch (err) {
        if (isRedirectError(err)) {
            throw err;
        }

        const duration = (performance.now() - startTime).toFixed(2);
        if (logExecution) {
            console.error(`[${logPrefix}:${execId}] Error after ${duration}ms:`, err);
        }

        // Production replaces server error messages with "Minified React error #441"
        const isHiddenServerError = process.env.NODE_ENV === "production" && err?.digest;
        const message = isHiddenServerError ? GENERIC_ERROR : err?.message ?? GENERIC_ERROR;
        if (onError) {
            onError(err, message);
        }

        return { ok: false, error: message };
    }
}