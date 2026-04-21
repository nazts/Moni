const TX_CACHE_LIMIT = 50

function safeDate(value) {
  if (!value) return 0
  const ts = new Date(value).getTime()
  return Number.isFinite(ts) ? ts : 0
}

function getStorage(storage) {
  if (storage) return storage
  if (typeof localStorage !== 'undefined') return localStorage
  return null
}

export function trimRecentTransactions(transactions = [], limit = TX_CACHE_LIMIT) {
  if (!Array.isArray(transactions)) return []
  const sorted = [...transactions].sort((a, b) => {
    const bDate = safeDate(b?.date) || safeDate(b?.created_at)
    const aDate = safeDate(a?.date) || safeDate(a?.created_at)
    return bDate - aDate
  })
  return sorted.slice(0, limit)
}

export function readRecentTransactionsCache(userId, storage) {
  if (!userId) return []
  const target = getStorage(storage)
  if (!target) return []

  try {
    const raw = target.getItem(`transactions_${userId}`)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return trimRecentTransactions(parsed)
  } catch {
    return []
  }
}

export function writeRecentTransactionsCache(userId, transactions, storage) {
  if (!userId) return []
  const target = getStorage(storage)
  if (!target) return []

  const trimmed = trimRecentTransactions(transactions)
  target.setItem(`transactions_${userId}`, JSON.stringify(trimmed))
  return trimmed
}

export function pushRecentTransaction(userId, transaction, currentTransactions = [], storage) {
  const next = trimRecentTransactions([transaction, ...(currentTransactions || [])])
  writeRecentTransactionsCache(userId, next, storage)
  return next
}

export const OFFLINE_TX_CACHE_LIMIT = TX_CACHE_LIMIT
