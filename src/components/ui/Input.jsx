export default function Input({ label, error, className = '', ...props }) {
  return (
    <div className={className}>
      {label && <label className="text-[11px] text-[var(--text-secondary)] uppercase tracking-[1px] mb-1.5 block">{label}</label>}
      <input
        className={`w-full bg-[color-mix(in_srgb,var(--surface2)_92%,transparent)] border ${error ? 'border-[var(--red)]' : 'border-[var(--border)]'} rounded-[14px] px-3.5 py-2.5 text-[var(--text-primary)] text-[14px] outline-none focus:border-[var(--accent)] focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--blue)_14%,transparent)] transition-all placeholder:text-[var(--text-secondary)] placeholder:opacity-70`}
        {...props}
      />
      {error && <p className="text-[11px] text-[var(--red)] mt-1">{error}</p>}
    </div>
  )
}
