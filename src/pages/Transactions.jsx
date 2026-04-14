import { useEffect, useState } from 'react'
import { Plus, Trash2, Filter, X, WifiOff } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../context/SettingsContext'
import { useOfflineQueue } from '../context/OfflineQueueContext'
import { useTranslation } from 'react-i18next'
import Card from '../components/ui/Card'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Modal from '../components/ui/Modal'
import Alert from '../components/ui/Alert'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import { useConfirm } from '../components/ui/ConfirmModal'

const defaultForm = { type: 'expense', amount: '', category: '', description: '', date: new Date().toISOString().split('T')[0] }
const GOAL_CONTRIBUTION_MARKER = '[GOAL_CONTRIBUTION]'

function parseGoalContribution(description = '') {
  const rawDescription = String(description || '')
  if (!rawDescription.startsWith(GOAL_CONTRIBUTION_MARKER)) {
    return { isGoalContribution: false, goalName: '', note: '', displayDescription: rawDescription }
  }

  const raw = rawDescription.slice(GOAL_CONTRIBUTION_MARKER.length).trimStart()
  const sepIndex = raw.indexOf(' | ')
  const goalName = sepIndex >= 0 ? raw.slice(0, sepIndex) : raw
  const note = sepIndex >= 0 ? raw.slice(sepIndex + 3) : ''
  return {
    isGoalContribution: true,
    goalName,
    note,
    displayDescription: note || goalName,
  }
}

export default function Transactions() {
  const { user } = useAuth()
  const { formatCurrency } = useSettings()
  const { t } = useTranslation()
  const { mutate, isOnline } = useOfflineQueue()

  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState(defaultForm)
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [alert, setAlert] = useState(null)
  const [filters, setFilters] = useState({ type: '', category: '', dateFrom: '', dateTo: '' })
  const [showFilters, setShowFilters] = useState(false)
  const { confirmModal, requestConfirm } = useConfirm()

  const INCOME_CATEGORIES = [t('cat_salary'), t('cat_freelance'), t('cat_investment'), t('cat_gift'), t('cat_other')]
  const EXPENSE_CATEGORIES = [t('cat_food'), t('cat_housing'), t('cat_transport'), t('cat_entertainment'), t('cat_health'), t('cat_education'), t('cat_shopping'), t('cat_utilities'), t('cat_debt_payment'), t('cat_savings'), t('cat_other')]

  const CACHE_KEY = `transactions_${user?.id}`

  // Load from cache then fetch remote if online
  async function fetchTransactions() {
    const cached = localStorage.getItem(CACHE_KEY)
    if (cached) {
      try { setTransactions(JSON.parse(cached)); setLoading(false) } catch(e){}
    } else {
      setLoading(true)
    }

    if (!isOnline) { setLoading(false); return }

    const { data } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', user.id)
      .order('date', { ascending: false })

    if (data) {
      setTransactions(data)
      localStorage.setItem(CACHE_KEY, JSON.stringify(data))
    }
    setLoading(false)
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (user) fetchTransactions() }, [user, isOnline])

  const validate = () => {
    const e = {}
    if (!form.amount || isNaN(form.amount) || Number(form.amount) <= 0) e.amount = t('enter_valid_amount')
    if (!form.category) e.category = t('select_a_category')
    if (!form.date) e.date = t('date_required')
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleAdd = async (e) => {
    e.preventDefault()
    if (!validate()) return
    setSubmitting(true)

    const payload = {
      user_id: user.id,
      type: form.type,
      amount: Number(form.amount),
      category: form.category,
      description: form.description,
      date: form.date,
    }

    const { offline, localId } = await mutate('transactions', 'insert', payload)

    if (offline) {
      // Optimistic update with a temporary local record
      const localRecord = {
        ...payload,
        id: localId,
        _local: true,
        created_at: new Date().toISOString(),
      }
      const updated = [localRecord, ...transactions]
      setTransactions(updated)
      localStorage.setItem(CACHE_KEY, JSON.stringify(updated))
      setAlert({ type: 'warning', message: t('saved_offline') || '¡Guardado localmente! Se sincronizará al reconectarse.' })
    } else {
      setAlert({ type: 'success', message: t('transaction_added') })
      fetchTransactions()
    }

    setShowModal(false)
    setForm(defaultForm)
    setSubmitting(false)
  }

  const handleDelete = async (tx) => {
    const ok = await requestConfirm(t('delete_transaction_confirm'))
    if (!ok) return

    // If it's a local-only record, just remove from queue + state
    if (tx._local) {
      const updated = transactions.filter(t => t.id !== tx.id)
      setTransactions(updated)
      localStorage.setItem(CACHE_KEY, JSON.stringify(updated))
      return
    }

    const { offline } = await mutate('transactions', 'delete', null, { column: 'id', value: tx.id })

    if (offline) {
      // Optimistic removal
      const updated = transactions.filter(t => t.id !== tx.id)
      setTransactions(updated)
      localStorage.setItem(CACHE_KEY, JSON.stringify(updated))
      setAlert({ type: 'warning', message: t('deleted_offline') || 'Eliminado localmente. Se sincronizará al reconectarse.' })
    } else {
      const updated = transactions.filter(t => t.id !== tx.id)
      setTransactions(updated)
      localStorage.setItem(CACHE_KEY, JSON.stringify(updated))
      setAlert({ type: 'success', message: t('transaction_deleted') })
    }
  }

  const categories = form.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES

  const filtered = transactions.filter(tx => {
    if (filters.type && tx.type !== filters.type) return false
    if (filters.category && tx.category !== filters.category) return false
    if (filters.dateFrom && tx.date < filters.dateFrom) return false
    if (filters.dateTo && tx.date > filters.dateTo) return false
    return true
  })

  const totalFiltered = filtered.reduce((s, t) => s + (t.type === 'income' ? 1 : -1) * Number(t.amount), 0)

  return (
    <div className="space-y-6 px-3 py-4 sm:p-6 pb-28">
      <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4">
        <div>
          <span className="text-[11px] text-[var(--text-secondary)] uppercase tracking-[1.5px]">{t('finance')}</span>
          <h1 className="page-heading">{t('transactions')}</h1>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => setShowFilters(v => !v)}>
            <Filter size={16} className="mr-1" /> {t('filters')}
          </Button>
          <Button size="sm" onClick={() => { setShowModal(true); setErrors({}); setForm(defaultForm) }}>
            <Plus size={16} className="mr-1" /> {t('add')}
          </Button>
        </div>
      </div>

      {!isOnline && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-zinc-800/60 border border-zinc-700 text-zinc-400 text-xs">
          <WifiOff size={13} /> Sin conexión — los cambios se guardarán localmente
        </div>
      )}

      {alert && <Alert type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      {showFilters && (
        <Card>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="text-xs text-[var(--text-secondary)] mb-1 block">{t('type')}</label>
              <select className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] text-sm" value={filters.type} onChange={e => setFilters(f => ({...f, type: e.target.value}))}>
                <option value="">{t('all')}</option>
                <option value="income">{t('income')}</option>
                <option value="expense">{t('expense')}</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-[var(--text-secondary)] mb-1 block">{t('category')}</label>
              <select className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] text-sm" value={filters.category} onChange={e => setFilters(f => ({...f, category: e.target.value}))}>
                <option value="">{t('all')}</option>
                {[...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES].filter((v, i, a) => a.indexOf(v) === i).map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
            <Input label={t('from')} type="date" value={filters.dateFrom} onChange={e => setFilters(f => ({...f, dateFrom: e.target.value}))} />
            <Input label={t('to')} type="date" value={filters.dateTo} onChange={e => setFilters(f => ({...f, dateTo: e.target.value}))} />
          </div>
          <Button variant="ghost" size="sm" className="mt-2" onClick={() => setFilters({ type: '', category: '', dateFrom: '', dateTo: '' })}>
            <X size={14} className="mr-1" /> {t('clear')}
          </Button>
        </Card>
      )}

      <Card>
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm text-[var(--text-secondary)]">{filtered.length} {t('transactions').toLowerCase()}</p>
          <p className={`text-sm font-semibold ${totalFiltered >= 0 ? 'text-green-400' : 'text-red-400'}`}>{t('net')}: {formatCurrency(totalFiltered)}</p>
        </div>
        {loading ? (
          <LoadingSpinner />
        ) : filtered.length === 0 ? (
          <p className="text-center text-[var(--text-secondary)] py-8">{t('no_transactions')}</p>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {filtered.map(tx => {
              const contributionMeta = parseGoalContribution(tx.description || '')
              return (
              <div key={tx.id} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                <div className="flex items-center gap-3">
                  <div className={`w-2 h-2 rounded-full flex-shrink-0 ${tx.type === 'income' ? 'bg-green-400' : 'bg-red-400'}`} />
                  <div>
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-medium text-[var(--text-primary)]">{tx.category}</p>
                      {contributionMeta.isGoalContribution && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[rgba(52,199,89,0.15)] text-[#34c759] border border-[rgba(52,199,89,0.35)]">
                          {t('goal_contribution_tag') || 'Aporte meta'}
                        </span>
                      )}
                      {tx._local && <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-500 border border-zinc-700">local</span>}
                    </div>
                    {contributionMeta.displayDescription && (
                      <p className="text-xs text-[var(--text-secondary)]">
                        {contributionMeta.isGoalContribution
                          ? `${t('goal')}: ${contributionMeta.goalName}${contributionMeta.note ? ` · ${contributionMeta.note}` : ''}`
                          : contributionMeta.displayDescription}
                      </p>
                    )}
                    <p className="text-xs text-[var(--text-secondary)]">{new Date(tx.date).toLocaleDateString()}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`text-sm font-semibold ${tx.type === 'income' ? 'text-green-400' : 'text-red-400'}`}>
                    {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
                  </span>
                  <button onClick={() => handleDelete(tx)} className="text-[var(--text-secondary)] hover:text-red-400 transition-colors p-1">
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
              )
            })}
          </div>
        )}
      </Card>

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={t('add_transaction')}>
        <form onSubmit={handleAdd} className="space-y-4">
          <div>
            <label className="text-sm text-[var(--text-secondary)] mb-2 block">{t('type')}</label>
            <div className="flex gap-2">
              {['income', 'expense'].map(tp => (
                <button key={tp} type="button" onClick={() => setForm(f => ({...f, type: tp, category: ''}))}
                  className={`flex-1 py-2 rounded-lg border text-sm font-medium capitalize transition-colors ${form.type === tp ? 'border-[var(--accent)] bg-[var(--surface2)] text-[var(--text-primary)]' : 'border-[var(--border)] text-[var(--text-secondary)]'}`}>
                  {tp === 'income' ? t('income') : t('expense')}
                </button>
              ))}
            </div>
          </div>
          <Input label={t('amount')} type="number" step="0.01" min="0.01" placeholder="0.00" value={form.amount} onChange={e => setForm(f => ({...f, amount: e.target.value}))} error={errors.amount} />
          <div>
            <label className="text-sm text-[var(--text-secondary)] mb-1 block">{t('category')}</label>
            <select className={`w-full px-3 py-2 rounded-lg border ${errors.category ? 'border-red-500' : 'border-[var(--border)]'} bg-[var(--surface)] text-[var(--text-primary)] text-sm`} value={form.category} onChange={e => setForm(f => ({...f, category: e.target.value}))}>
              <option value="">{t('select_category')}</option>
              {categories.map(c => <option key={c}>{c}</option>)}
            </select>
            {errors.category && <p className="text-xs text-red-500 mt-1">{errors.category}</p>}
          </div>
          <Input label={t('description_optional')} placeholder={t('brief_description')} value={form.description} onChange={e => setForm(f => ({...f, description: e.target.value}))} />
          <Input label={t('date')} type="date" value={form.date} onChange={e => setForm(f => ({...f, date: e.target.value}))} error={errors.date} />
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => setShowModal(false)}>{t('cancel')}</Button>
            <Button type="submit" className="flex-1" loading={submitting}>{t('add_transaction_btn')}</Button>
          </div>
        </form>
      </Modal>
      {confirmModal}
    </div>
  )
}
