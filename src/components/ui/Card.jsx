export default function Card({ children, className = '', ...props }) {
  return (
    <div
      className={`bg-[linear-gradient(180deg,color-mix(in_srgb,var(--surface)_94%,transparent),var(--surface))] border border-[var(--border)] rounded-[20px] p-4 shadow-[0_18px_34px_-28px_rgba(0,0,0,0.6)] ${className}`}
      style={{ backdropFilter: 'blur(8px)' }}
      {...props}
    >
      {children}
    </div>
  )
}
