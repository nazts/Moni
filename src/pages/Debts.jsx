import { useEffect, useState } from 'react'
import { Plus, Trash2, CheckCircle, Circle, AlertCircle, WifiOff } from 'lucide-react'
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

const defaultForm = { creditor: '', amount: '', description: '', due_date: '' }

export default function Debts() {
  const { user } = useAuth()
  const { formatCurrency } = useSettings()
  const { t } = useTranslation()
  const { mutate, isOnline, getOfflineTableData } = useOfflineQueue()
  const [debts, setDebts] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState(defaultForm)
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [alert, setAlert] = useState(null)
  const [filter, setFilter] = useState('all')
  const { confirmModal, requestConfirm } = useConfirm()

  const CACHE_KEY = `debts_${user?.id}`

  async function fetchDebts() {
    const cached = localStorage.getItem(CACHE_KEY)
    if (cached) {
      try { setDebts(JSON.parse(cached)); setLoading(false) } catch (_e) { /* ignore invalid cache */ }
    } else setLoading(true)

    if (!cached && user?.id) {
      const offlineDebts = getOfflineTableData('debts', user.id)
      if (offlineDebts.length > 0) {
        setDebts(offlineDebts)
        setLoading(false)
      }
    }

    if (!isOnline) { setLoading(false); return }

    const { data, error } = await supabase.from('debts').select('*').eq('user_id', user.id).order('created_at', { ascending: false })
    if (error) {
      console.error('Error fetching debts:', error)
    } else if (data) {
      setDebts(data)
      localStorage.setItem(CACHE_KEY, JSON.stringify(data))
    }
    setLoading(false)
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (user) fetchDebts() }, [user, isOnline])

  const validate = () => {
    const e = {}
    if (!form.creditor.trim()) e.creditor = t('creditor_required')
    if (!form.amount || Number(form.amount) <= 0) e.amount = t('amount_required')
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleAdd = async (e) => {
    e.preventDefault()
    if (!validate()) return
    setSubmitting(true)

    const payload = {
      user_id: user.id,
      creditor: form.creditor.trim(),
      amount: Number(form.amount),
      description: form.description.trim(),
      due_date: form.due_date || null,
      is_paid: false,
    }

    const { offline, localId } = await mutate('debts', 'insert', payload)

    if (offline) {
      const localRecord = { ...payload, id: localId, _local: true, created_at: new Date().toISOString() }
      const updated = [localRecord, ...debts]
      setDebts(updated)
      localStorage.setItem(CACHE_KEY, JSON.stringify(updated))
      setAlert({ type: 'warning', message: t('saved_offline') || '¡Guardado localmente! Se sincronizará al reconectarse.' })
    } else {
      setAlert({ type: 'success', message: t('debt_added') })
      fetchDebts()
    }

    setShowModal(false)
    setForm(defaultForm)
    setSubmitting(false)
  }

  const togglePaid = async (debt) => {
    const newValue = !debt.is_paid
    // Optimistic update first
    const updated = debts.map(x => x.id === debt.id ? {...x, is_paid: newValue} : x)
    setDebts(updated)
    localStorage.setItem(CACHE_KEY, JSON.stringify(updated))

    if (debt._local) return // local-only records don't need a remote call

    await mutate('debts', 'update', { is_paid: newValue }, { column: 'id', value: debt.id })
  }

  const handleDelete = async (debt) => {
    const ok = await requestConfirm(t('delete_debt_confirm'))
    if (!ok) return

    if (debt._local) {
      const updated = debts.filter(x => x.id !== debt.id)
      setDebts(updated)
      localStorage.setItem(CACHE_KEY, JSON.stringify(updated))
      return
    }

    const { offline } = await mutate('debts', 'delete', null, { column: 'id', value: debt.id })

    const updated = debts.filter(x => x.id !== debt.id)
    setDebts(updated)
    localStorage.setItem(CACHE_KEY, JSON.stringify(updated))
    setAlert({ type: offline ? 'warning' : 'success', message: offline ? (t('deleted_offline') || 'Eliminado localmente.') : t('debt_deleted') })
  }

  const filterOptions = [
    { key: 'all', label: t('all') },
    { key: 'unpaid', label: t('unpaid') },
    { key: 'paid', label: t('paid') },
  ]

  const filtered = debts.filter(d => filter === 'all' ? true : filter === 'paid' ? d.is_paid : !d.is_paid)
  const totalUnpaid = debts.filter(d => !d.is_paid).reduce((s, d) => s + Number(d.amount), 0)
  const totalPaid = debts.filter(d => d.is_paid).reduce((s, d) => s + Number(d.amount), 0)
  const today = new Date().toISOString().split('T')[0]

  return (
    <div className="space-y-6 px-3 py-4 sm:p-6 pb-28">
      <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4">
        <div>
          <span className="text-[11px] text-[var(--text-secondary)] uppercase tracking-[1.5px]">{t('finance')}</span>
          <h1 className="page-heading">{t('debts')}</h1>
        </div>
        <Button size="sm" onClick={() => { setShowModal(true); setErrors({}); setForm(defaultForm) }}>
          <Plus size={16} className="mr-1" /> {t('add_debt')}
        </Button>
      </div>

      {!isOnline && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-zinc-800/60 border border-zinc-700 text-zinc-400 text-xs">
          <WifiOff size={13} /> Sin conexión — los cambios se guardarán localmente
        </div>
      )}

      {alert && <Alert type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      {!loading && debts.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Card className="min-w-0 flex flex-col justify-center">
            <p className="text-[11px] sm:text-xs text-[var(--text-secondary)] uppercase tracking-wide truncate">{t('unpaid')}</p>
            <p className="text-[15px] sm:text-xl font-bold text-red-400 mt-1 truncate" title={formatCurrency(totalUnpaid)}>{formatCurrency(totalUnpaid)}</p>
          </Card>
          <Card className="min-w-0 flex flex-col justify-center">
            <p className="text-[11px] sm:text-xs text-[var(--text-secondary)] uppercase tracking-wide truncate">{t('paid_off')}</p>
            <p className="text-[15px] sm:text-xl font-bold text-green-400 mt-1 truncate" title={formatCurrency(totalPaid)}>{formatCurrency(totalPaid)}</p>
          </Card>
        </div>
      )}

      <div className="flex gap-2">
        {filterOptions.map(f => (
          <button key={f.key} onClick={() => setFilter(f.key)}
            className="action-segment px-3 py-1.5 text-sm capitalize"
            data-active={filter === f.key}>
            {f.label}
          </button>
        ))}
      </div>

      {loading ? <LoadingSpinner /> : filtered.length === 0 ? (
        <Card className="text-center py-12">
          <p className="text-[var(--text-secondary)]">{filter === 'all' ? t('no_debts') : t('no_filtered_debts')}</p>
          {filter === 'all' && (
            <Button size="sm" className="mt-3" onClick={() => setShowModal(true)}>
              <Plus size={14} className="mr-1" /> {t('add_first_debt')}
            </Button>
          )}
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map(debt => {
            const isOverdue = debt.due_date && !debt.is_paid && debt.due_date < today
            return (
              <Card key={debt.id} className={`${debt.is_paid ? 'opacity-60' : ''}`}>
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <button
                      onClick={() => togglePaid(debt)}
                      title={t('mark_paid')}
                      className={`mt-0.5 flex-shrink-0 transition-colors ${debt.is_paid ? 'text-green-400' : 'text-[var(--text-secondary)] hover:text-green-400'}`}
                    >
                      {debt.is_paid ? <CheckCircle size={20} /> : <Circle size={20} />}
                    </button>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className={`font-semibold ${debt.is_paid ? 'line-through text-[var(--text-secondary)]' : 'text-[var(--text-primary)]'}`}>{debt.creditor}</h3>
                        {debt._local && <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-500 border border-zinc-700">local</span>}
                        {isOverdue && (
                          <span className="flex items-center gap-1 text-xs text-red-400">
                            <AlertCircle size={12} />{t('overdue')}
                          </span>
                        )}
                      </div>
                      {debt.description && <p className="text-xs text-[var(--text-secondary)] mt-0.5">{debt.description}</p>}
                      {debt.due_date && <p className="text-xs text-[var(--text-secondary)] mt-0.5">{t('due')}: {new Date(debt.due_date).toLocaleDateString()}</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className={`font-semibold ${debt.is_paid ? 'text-[var(--text-secondary)] line-through' : 'text-red-400'}`}>{formatCurrency(debt.amount)}</span>
                    <button onClick={() => handleDelete(debt)} className="text-[var(--text-secondary)] hover:text-red-400 transition-colors p-1">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={t('add_debt')}>
        <form onSubmit={handleAdd} className="space-y-4">
          <Input label={t('creditor_name')} placeholder={t('creditor_placeholder')} value={form.creditor} onChange={e => setForm(f => ({...f, creditor: e.target.value}))} error={errors.creditor} />
          <Input label={t('amount')} type="number" step="0.01" min="0.01" placeholder="0.00" value={form.amount} onChange={e => setForm(f => ({...f, amount: e.target.value}))} error={errors.amount} />
          <Input label={t('description_optional')} placeholder={t('description_debt_placeholder')} value={form.description} onChange={e => setForm(f => ({...f, description: e.target.value}))} />
          <Input label={t('due_date_optional')} type="date" value={form.due_date} onChange={e => setForm(f => ({...f, due_date: e.target.value}))} />
          <p className="action-helper">{t('debt_form_hint') || 'Agrega una deuda para seguir su estado desde el tablero y los recordatorios.'}</p>
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => setShowModal(false)}>{t('cancel')}</Button>
            <Button type="submit" className="flex-1" loading={submitting}>{t('add_debt_btn')}</Button>
          </div>
        </form>
      </Modal>
      {confirmModal}
    </div>
  )
}
