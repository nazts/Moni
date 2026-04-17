import { useState, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle } from 'lucide-react'

/**
 * useConfirm() – Reemplaza window.confirm() con un modal bonito.
 *
 * Uso:
 *   const { confirmModal, requestConfirm } = useConfirm()
 *   // En JSX: {confirmModal}
 *   // Para disparar: const ok = await requestConfirm('¿Eliminar esta transacción?')
 */
export function useConfirm() {
  const [state, setState] = useState({ open: false, message: '', resolve: null })

  const requestConfirm = useCallback((message) => {
    return new Promise((resolve) => {
      setState({ open: true, message, resolve })
    })
  }, [])

  const handleConfirm = () => {
    state.resolve(true)
    setState({ open: false, message: '', resolve: null })
  }

  const handleCancel = () => {
    state.resolve(false)
    setState({ open: false, message: '', resolve: null })
  }

  const confirmModal = state.open ? createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-5">
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Cerrar confirmación"
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={handleCancel}
      />
      {/* Dialog */}
      <div className="relative z-[1] bg-[var(--surface)] border border-[var(--border)] rounded-[16px] shadow-2xl w-full max-w-[360px] p-4 sm:p-5 flex flex-col gap-4">
        {/* Icon + Message */}
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
            style={{ background: 'rgba(255,69,58,0.12)', color: 'var(--red)' }}>
            <AlertTriangle size={20} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold text-[var(--text-primary)] leading-snug break-words">
              {state.message}
            </p>
            <p className="text-[12px] text-[var(--text-secondary)] mt-1.5 leading-relaxed">
              Esta acción no se puede deshacer.
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={handleCancel}
            className="w-full py-2.5 rounded-[10px] border border-[var(--border)] text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface2)] transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={handleConfirm}
            className="w-full py-2.5 rounded-[10px] text-[13px] font-semibold transition-opacity hover:opacity-90"
            style={{ background: 'var(--red)', color: '#fff' }}
          >
            Eliminar
          </button>
        </div>
      </div>
    </div>,
    document.body
  ) : null

  return { confirmModal, requestConfirm }
}
