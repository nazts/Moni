import { motion } from 'framer-motion'

export default function Button({ children, variant = 'primary', size = 'md', className = '', disabled, loading, ...props }) {
  const base = 'inline-flex shrink-0 items-center justify-center whitespace-nowrap font-medium rounded-[14px] transition-all duration-200 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed'
  const variants = {
    primary: 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] font-semibold shadow-[0_16px_28px_-20px_rgba(0,0,0,0.8)]',
    secondary: 'border border-[var(--border)] text-[var(--text-primary)] bg-[color-mix(in_srgb,var(--surface2)_88%,transparent)] hover:border-[var(--text-secondary)] hover:bg-[var(--surface2)]',
    danger: 'bg-[var(--red)] hover:opacity-90 text-white font-semibold shadow-[0_14px_24px_-18px_rgba(0,0,0,0.35)]',
    ghost: 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface2)]/80',
  }
  const sizes = {
    sm: 'px-3 py-1.5 text-[13px]',
    md: 'px-4 py-2.5 text-[14px]',
    lg: 'px-6 py-3 text-[15px]',
  }
  const interactionProps = disabled || loading
    ? {}
    : {
        whileHover: { y: -1, scale: 1.01 },
        whileTap: { scale: 0.97 },
        transition: { type: 'spring', stiffness: 520, damping: 28 },
      }

  return (
    <motion.button className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} disabled={disabled || loading} {...interactionProps} {...props}>
      {loading && <svg className="animate-spin -ml-1 mr-2 h-4 w-4" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>}
      {children}
    </motion.button>
  )
}
