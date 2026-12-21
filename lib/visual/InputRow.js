export function InputRow({
  label,
  value,
  name,
  placeholder,
  type = "text",
  required = false,
  rows = 3,
  onChange,
}) {
  const isTextarea = type === "textarea" || type === "field-input";
  const isCheckbox = type === "checkbox";

  return (
    <div className="contents">
      <dt className="flex items-center border-b border-parchment/10 py-2 pr-4 text-left font-body text-[13px] text-parchment/55 last-of-type:border-b-0">
        {label}
      </dt>
      <dd className="flex min-w-0 items-center justify-end border-b border-parchment/10 py-2 font-mono text-[13px] text-parchment last-of-type:border-b-0">
        {isTextarea ? (
          <textarea
            name={name}
            rows={rows}
            className="field-input w-full resize-none text-right"
            placeholder={placeholder}
            defaultValue={value ?? ""}
            required={required}
          />
        ) : isCheckbox ? (
          <input
            name={name}
            type="checkbox"
            className="h-4 w-4 cursor-pointer rounded border-parchment/20 bg-parchment/5 accent-flare"
            checked={Boolean(value)}
            required={required}
            onChange={onChange ?? (() => { })}
          />
        ) : (
          <input
            name={name}
            className="field-input w-full text-right [&::-webkit-datetime-edit]:text-right"
            type={type}
            placeholder={placeholder}
            defaultValue={value ?? ""}
            required={required}
          />
        )}
      </dd>
    </div>
  );
}