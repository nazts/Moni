export default function Card({ children, className = '', ...props }) {
  return (
    <div className={`bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 ${className}`} {...props}>
      {children}
    </div>
  )
}
