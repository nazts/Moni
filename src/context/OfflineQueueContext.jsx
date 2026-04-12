import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react'
import { supabase } from '../lib/supabase'

/**
 * OfflineQueueContext
 * -------------------
 * Stores pending Supabase mutations in localStorage and replays them
 * automatically when the device regains internet connectivity.
 *
 * Queue item shape:
 * {
 *   id:        string   – unique id (crypto.randomUUID or Date.now fallback)
 *   table:     string   – supabase table name
 *   operation: 'insert' | 'update' | 'delete'
 *   payload:   object   – the data to insert/update
 *   filter:    object   – { column, value } used for update/delete .eq()
 *   createdAt: ISO string
 * }
 */

const QUEUE_KEY = 'moni_offline_queue'
const OfflineQueueContext = createContext()

function generateId() {
  try { return crypto.randomUUID() } catch { return String(Date.now()) + Math.random() }
}

function readQueue() {
  try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]') } catch { return [] }
}

function writeQueue(q) {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(q))
}

export function OfflineQueueProvider({ children }) {
  const [isOnline, setIsOnline] = useState(() => navigator.onLine)
  const [syncing, setSyncing] = useState(false)
  const [pendingCount, setPendingCount] = useState(() => readQueue().length)
  const [lastSyncError, setLastSyncError] = useState(null)
  const syncingRef = useRef(false)

  // Listen to browser online/offline events
  useEffect(() => {
    const handleOnline  = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)
    window.addEventListener('online',  handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online',  handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  // Sync queue → Supabase when we come back online
  const syncQueue = useCallback(async () => {
    if (syncingRef.current) return
    const queue = readQueue()
    if (queue.length === 0) return

    syncingRef.current = true
    setSyncing(true)
    setLastSyncError(null)

    const failed = []

    for (const item of queue) {
      try {
        let res
        if (item.operation === 'insert') {
          res = await supabase.from(item.table).insert(item.payload)
        } else if (item.operation === 'update') {
          res = await supabase.from(item.table)
            .update(item.payload)
            .eq(item.filter.column, item.filter.value)
        } else if (item.operation === 'delete') {
          res = await supabase.from(item.table)
            .delete()
            .eq(item.filter.column, item.filter.value)
        }

        if (res?.error) {
          // If it's a conflict / already synced, drop it; otherwise keep it
          const code = res.error.code
          if (code === '23505' || code === 'PGRST116') {
            // duplicate or already gone – drop silently
          } else {
            failed.push(item)
          }
        }
      } catch {
        failed.push(item)
      }
    }

    writeQueue(failed)
    setPendingCount(failed.length)
    setSyncing(false)
    syncingRef.current = false

    if (failed.length > 0) {
      setLastSyncError(`${failed.length} operación(es) no pudieron sincronizarse.`)
    }
  }, [])

  // Auto-sync whenever we go online
  useEffect(() => {
    if (isOnline) syncQueue()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline])

  /**
   * Enqueue a write operation.
   * Returns { localId } so callers can optimistically add the item to UI.
   */
  const enqueue = useCallback((table, operation, payload, filter = null) => {
    const item = {
      id: generateId(),
      table,
      operation,
      payload,
      filter,
      createdAt: new Date().toISOString(),
    }
    const q = readQueue()
    q.push(item)
    writeQueue(q)
    setPendingCount(q.length)
    return { localId: item.id }
  }, [])

  /**
   * Remove an item from the offline queue (e.g. when deleting an optimistically-added item).
   */
  const dequeue = useCallback((localId) => {
    const q = readQueue().filter(i => i.id !== localId)
    writeQueue(q)
    setPendingCount(q.length)
  }, [])

  /**
   * High-level helper: try Supabase first; fall back to queue if offline.
   * Returns { data, error, offline: bool }
   */
  const mutate = useCallback(async (table, operation, payload, filter = null) => {
    if (!isOnline) {
      const { localId } = enqueue(table, operation, payload, filter)
      return { data: null, error: null, offline: true, localId }
    }
    try {
      let res
      if (operation === 'insert') {
        res = await supabase.from(table).insert(payload).select().single()
      } else if (operation === 'update') {
        res = await supabase.from(table).update(payload).eq(filter.column, filter.value)
      } else if (operation === 'delete') {
        res = await supabase.from(table).delete().eq(filter.column, filter.value)
      }
      if (res.error) throw res.error
      return { data: res.data, error: null, offline: false }
    } catch {
      // Network failure even though navigator.onLine was true – queue it
      const { localId } = enqueue(table, operation, payload, filter)
      return { data: null, error: null, offline: true, localId }
    }
  }, [isOnline, enqueue])

  return (
    <OfflineQueueContext.Provider value={{
      isOnline, syncing, pendingCount, lastSyncError,
      enqueue, dequeue, mutate, syncQueue
    }}>
      {children}
    </OfflineQueueContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useOfflineQueue = () => useContext(OfflineQueueContext)
