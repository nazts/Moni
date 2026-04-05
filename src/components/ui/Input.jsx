export default function Input({ label, error, className = '', ...props }) {
  return (
    <div className={className}>
      {label && <label className="text-[11px] text-[rgba(255,255,255,0.4)] uppercase tracking-[0.8px] mb-1.5 block">{label}</label>}
      <input
        className={`w-full bg-[rgba(255,255,255,0.05)] border ${error ? 'border-[var(--red)]' : 'border-[rgba(255,255,255,0.12)]'} rounded-[10px] px-3 py-2.5 text-[var(--text-primary)] text-[14px] outline-none focus:border-[rgba(240,180,41,0.5)] transition-colors placeholder:text-[rgba(255,255,255,0.2)]`}
        {...props}
      />
      {error && <p className="text-[11px] text-[var(--red)] mt-1">{error}</p>}
    </div>
  )
}
