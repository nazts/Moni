import { describe, expect, it } from 'vitest'
import { readCachedSupabaseUser } from './authSessionCache'

function buildFakeStorage(seed = {}) {
  const map = new Map(Object.entries(seed))
  return {
    get length() {
      return map.size
    },
    key(index) {
      return Array.from(map.keys())[index] || null
    },
    getItem(key) {
      return map.has(key) ? map.get(key) : null
    },
  }
}

describe('readCachedSupabaseUser', () => {
  it('recupera el usuario cacheado para permitir reapertura offline', () => {
    const storage = buildFakeStorage({
      'sb-demo-auth-token': JSON.stringify({
        currentSession: {
          user: {
            id: 'user-123',
            email: 'demo@moni.app',
          },
        },
      }),
    })

    const user = readCachedSupabaseUser(storage)

    expect(user).toEqual({ id: 'user-123', email: 'demo@moni.app' })
  })

  it('retorna null si el cache no contiene auth-token valido', () => {
    const storage = buildFakeStorage({
      'random-key': '{"foo":"bar"}',
    })

    const user = readCachedSupabaseUser(storage)

    expect(user).toBeNull()
  })
})
