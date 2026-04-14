import { useState, useCallback } from 'react'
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

  const confirmModal = state.open ? (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={handleCancel}
      />
      {/* Dialog */}
      <div className="relative bg-[var(--surface)] border border-[var(--border)] rounded-[16px] shadow-2xl w-full max-w-[340px] p-5.5 flex flex-col gap-4.5">
        {/* Icon + Message */}
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
            style={{ background: 'rgba(255,69,58,0.12)', color: 'var(--red)' }}>
            <AlertTriangle size={20} />
          </div>
          <div>
            <p className="text-[15px] font-semibold text-[var(--text-primary)] leading-snug">
              {state.message}
            </p>
            <p className="text-[12px] text-[var(--text-secondary)] mt-1">
              Esta acción no se puede deshacer.
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={handleCancel}
            className="flex-1 py-2.5 rounded-[10px] border border-[var(--border)] text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface2)] transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={handleConfirm}
            className="flex-1 py-2.5 rounded-[10px] text-[13px] font-semibold transition-opacity hover:opacity-90"
            style={{ background: 'var(--red)', color: '#fff' }}
          >
            Eliminar
          </button>
        </div>
      </div>
    </div>
  ) : null

  return { confirmModal, requestConfirm }
}
