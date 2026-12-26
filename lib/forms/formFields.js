/** Reads a text field from FormData, without surrounding spaces. Missing fields become "". */
export function getTrimmedString(formData, key) {
    const value = formData.get(key);
    return typeof value === "string" ? value.trim() : "";
}

/** Whether a value is a real file. A file input without a selection submits an empty File. */
export function isNonEmptyFile(value) {
    return value instanceof File && value.size > 0;
}
