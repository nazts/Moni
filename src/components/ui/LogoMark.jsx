export default function LogoMark({ className = '', letterClassName = '', sizeClassName = 'w-10 h-10', compact = false }) {
  return (
    <div
      className={`${sizeClassName} rounded-2xl flex items-center justify-center shrink-0 shadow-lg ${className}`}
      style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}
      aria-hidden="true"
    >
      <span className={`font-black ${compact ? 'text-[18px]' : 'text-[20px]'} leading-none ${letterClassName}`}>M</span>
    </div>
  )
}