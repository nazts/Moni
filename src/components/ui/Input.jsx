export default function Input({ label, error, className = '', ...props }) {
  return (
    <div className={className}>
      {label && <label className="text-[11px] text-[var(--text-secondary)] uppercase tracking-[0.8px] mb-1.5 block">{label}</label>}
      <input
        className={`w-full bg-[var(--surface2)] border ${error ? 'border-[var(--red)]' : 'border-[var(--border)]'} rounded-[10px] px-3 py-2.5 text-[var(--text-primary)] text-[14px] outline-none focus:border-[var(--accent)] transition-colors placeholder:text-[var(--text-secondary)] placeholder:opacity-70`}
        {...props}
      />
      {error && <p className="text-[11px] text-[var(--red)] mt-1">{error}</p>}
    </div>
  )
}
