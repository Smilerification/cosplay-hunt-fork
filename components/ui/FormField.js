/**
 * Text input with a label above it. Other props, such as `type`, `placeholder`
 * and `required`, are passed on to the input.
 *
 * @param {Function} onChange Receives the new text, not the event
 */
export function FormField({ id, label, onChange, className, ...inputProps }) {
    return (
        <div className={className}>
            <label className="eyebrow mb-2 block" htmlFor={id}>
                {label}
            </label>
            <input
                id={id}
                type="text"
                className="field-input"
                onChange={(e) => onChange(e.target.value)}
                {...inputProps}
            />
        </div>
    );
}
