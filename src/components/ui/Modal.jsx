import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

export default function Modal({ isOpen, onClose, title, children }) {
  useEffect(() => {
    const handler = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [onClose])

  if (!isOpen) return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <button
        type="button"
        aria-label="Cerrar modal"
        className="absolute inset-0 bg-black/70 backdrop-blur-md"
        onClick={onClose}
      />
      <div className="relative z-[1] bg-[linear-gradient(180deg,color-mix(in_srgb,var(--surface)_96%,transparent),var(--surface))] border border-[var(--border)] rounded-[24px] shadow-[0_28px_80px_-36px_rgba(0,0,0,0.75)] w-full max-w-[min(96vw,42rem)] sm:max-w-[min(94vw,46rem)] lg:max-w-[min(90vw,52rem)] max-h-[calc(100dvh-1.5rem)] overflow-y-auto overflow-x-hidden mx-auto">
        <div className="h-1 bg-[linear-gradient(90deg,var(--accent),color-mix(in_srgb,var(--blue)_70%,var(--green)_30%))]" />
        <div className="flex items-center justify-between gap-2 p-4 sm:p-5 border-b border-[var(--border)]">
          <h2 className="text-[17px] font-semibold text-[var(--text-primary)] flex-1 min-w-0 leading-snug">{title}</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-full border border-[var(--border)] bg-[var(--surface2)]/80 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface2)] transition-colors">
            <X size={15} />
          </button>
        </div>
        <div className="p-4 sm:p-5">{children}</div>
      </div>
    </div>,
    document.body
  )
}
