import { describe, expect, it } from 'vitest'
import { trimRecentTransactions } from './offlineCache'

describe('offlineCache', () => {
  it('mantiene solo las 50 transacciones mas recientes', () => {
    const transactions = Array.from({ length: 80 }).map((_, index) => ({
      id: index + 1,
      date: `2026-01-${String((index % 28) + 1).padStart(2, '0')}`,
      created_at: new Date(2026, 0, index + 1).toISOString(),
    }))

    const trimmed = trimRecentTransactions(transactions)

    expect(trimmed).toHaveLength(50)
  })

  it('ordena por fecha descendente antes de recortar', () => {
    const input = [
      { id: 'a', date: '2026-04-10' },
      { id: 'b', date: '2026-04-21' },
      { id: 'c', date: '2026-04-18' },
    ]

    const result = trimRecentTransactions(input, 3)

    expect(result.map((r) => r.id)).toEqual(['b', 'c', 'a'])
  })
})
