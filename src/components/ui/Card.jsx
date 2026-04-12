export default function Card({ children, className = '', ...props }) {
  return (
    <div className={`bg-[var(--surface)] border border-[var(--border)] rounded-[14px] p-4 shadow-sm ${className}`} {...props}>
      {children}
    </div>
  )
}
