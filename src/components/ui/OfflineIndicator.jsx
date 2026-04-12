import { useOfflineQueue } from '../../context/OfflineQueueContext'
import { Wifi, WifiOff, RefreshCw, CheckCircle } from 'lucide-react'
import { useEffect, useState } from 'react'

export default function OfflineIndicator() {
  const { isOnline, syncing, pendingCount } = useOfflineQueue()
  const [justSynced, setJustSynced] = useState(false)
  const prevCount = usePrevious(pendingCount)

  // Flash "synced" indicator briefly after queue drains
  useEffect(() => {
    if (prevCount > 0 && pendingCount === 0 && isOnline) {
      setJustSynced(true)
      const t = setTimeout(() => setJustSynced(false), 3000)
      return () => clearTimeout(t)
    }
  }, [pendingCount, prevCount, isOnline])

  // Don't show anything if online, nothing pending and not just synced
  if (isOnline && pendingCount === 0 && !syncing && !justSynced) return null

  return (
    <div
      className={`fixed bottom-24 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium shadow-lg border transition-all duration-300 ${
        !isOnline
          ? 'bg-zinc-900 border-zinc-700 text-zinc-300'
          : syncing
          ? 'bg-zinc-900 border-blue-500/40 text-blue-300'
          : justSynced
          ? 'bg-zinc-900 border-green-500/40 text-green-400'
          : 'bg-zinc-900 border-zinc-700 text-zinc-300'
      }`}
      style={{ pointerEvents: 'none', userSelect: 'none' }}
    >
      {!isOnline ? (
        <>
          <WifiOff size={13} className="flex-shrink-0" />
          <span>Sin conexión{pendingCount > 0 ? ` · ${pendingCount} pendiente${pendingCount !== 1 ? 's' : ''}` : ''}</span>
        </>
      ) : syncing ? (
        <>
          <RefreshCw size={13} className="animate-spin flex-shrink-0" />
          <span>Sincronizando{pendingCount > 0 ? ` ${pendingCount} elemento${pendingCount !== 1 ? 's' : ''}` : ''}…</span>
        </>
      ) : justSynced ? (
        <>
          <CheckCircle size={13} className="flex-shrink-0" />
          <span>Todo sincronizado</span>
        </>
      ) : pendingCount > 0 ? (
        <>
          <Wifi size={13} className="flex-shrink-0" />
          <span>{pendingCount} pendiente{pendingCount !== 1 ? 's' : ''}</span>
        </>
      ) : null}
    </div>
  )
}

// Simple usePrevious hook
function usePrevious(value) {
  const [prev, setPrev] = useState(value)
  const [curr, setCurr] = useState(value)
  if (curr !== value) {
    setPrev(curr)
    setCurr(value)
  }
  return prev
}
