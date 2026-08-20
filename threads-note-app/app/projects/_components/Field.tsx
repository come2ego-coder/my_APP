export function Field({
  id,
  label,
  hint,
  required,
  value,
  onChange,
  placeholder,
  rows = 3,
}: {
  id: string;
  label: string;
  hint?: string;
  required?: boolean;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
}) {
  return (
    <div className="mb-4">
      <label htmlFor={id} className="font-mincho text-base text-plum-deep mb-1.5 block">
        {label}
        {!required && <span className="ml-1.5 text-xs font-normal text-plum-deep/40">(任意)</span>}
      </label>
      {hint && <p className="mb-1.5 text-xs text-plum-deep/60">{hint}</p>}
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        className="w-full rounded-lg border border-plum/20 bg-white p-3 text-sm text-plum-deep placeholder:text-plum-deep/40 focus:outline-none focus:ring-2 focus:ring-gold/60"
      />
    </div>
  );
}
