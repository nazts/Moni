import { useEffect } from 'react'
import { CheckCircle, XCircle, Info, X } from 'lucide-react'

const icons = { success: CheckCircle, error: XCircle, info: Info }
const styles = {
  success: 'bg-green-500/10 border-green-500/30 text-green-400',
  error: 'bg-red-500/10 border-red-500/30 text-red-400',
  info: 'bg-blue-500/10 border-blue-500/30 text-blue-400',
}

export default function Alert({ type = 'info', message, onClose, autoCloseMs = 7000 }) {
  useEffect(() => {
    if (!message || !onClose || autoCloseMs <= 0) return undefined

    const timer = setTimeout(() => {
      onClose()
    }, autoCloseMs)

    return () => clearTimeout(timer)
  }, [message, onClose, autoCloseMs])

  if (!message) return null
  const Icon = icons[type]
  return (
    <div className={`flex items-start gap-3 p-3 rounded-lg border ${styles[type]}`}>
      <Icon size={18} className="flex-shrink-0 mt-0.5" />
      <span className="text-sm flex-1">{message}</span>
      {onClose && <button onClick={onClose} className="flex-shrink-0"><X size={16} /></button>}
    </div>
  )
}
