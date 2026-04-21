function parseCachedAuthToken(raw) {
  try {
    const parsed = JSON.parse(raw)
    return parsed?.user || parsed?.currentSession?.user || null
  } catch {
    return null
  }
}

function getStorage(storage) {
  if (storage) return storage
  if (typeof localStorage !== 'undefined') return localStorage
  return null
}

export function readCachedSupabaseUser(storage) {
  const target = getStorage(storage)
  if (!target) return null

  try {
    for (let i = 0; i < target.length; i += 1) {
      const key = target.key(i)
      if (!key || !key.includes('auth-token')) continue
      const raw = target.getItem(key)
      if (!raw) continue
      const user = parseCachedAuthToken(raw)
      if (user?.id) return user
    }
  } catch {
    return null
  }

  return null
}
