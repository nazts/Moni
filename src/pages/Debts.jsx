import { useEffect, useState } from 'react'
import { Plus, Trash2, CheckCircle, Circle, AlertCircle } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../context/SettingsContext'
import { useTranslation } from 'react-i18next'
import Card from '../components/ui/Card'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Modal from '../components/ui/Modal'
import Alert from '../components/ui/Alert'
import LoadingSpinner from '../components/ui/LoadingSpinner'

const defaultForm = { creditor: '', amount: '', description: '', due_date: '' }

export default function Debts() {
  const { user } = useAuth()
  const { formatCurrency } = useSettings()
  const { t } = useTranslation()
  const [debts, setDebts] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState(defaultForm)
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [alert, setAlert] = useState(null)
  const [filter, setFilter] = useState('all')

  async function fetchDebts() {
    setLoading(true)
    const { data } = await supabase.from('debts').select('*').eq('user_id', user.id).order('created_at', { ascending: false })
    if (data) setDebts(data)
    setLoading(false)
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (user) fetchDebts() }, [user])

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
    const { error } = await supabase.from('debts').insert({
      user_id: user.id,
      creditor: form.creditor.trim(),
      amount: Number(form.amount),
      description: form.description.trim(),
      due_date: form.due_date || null,
      is_paid: false,
    })
    if (error) setAlert({ type: 'error', message: error.message })
    else {
      setAlert({ type: 'success', message: t('debt_added') })
      setShowModal(false)
      setForm(defaultForm)
      fetchDebts()
    }
    setSubmitting(false)
  }

  const togglePaid = async (debt) => {
    const { error } = await supabase.from('debts').update({ is_paid: !debt.is_paid }).eq('id', debt.id)
    if (!error) setDebts(d => d.map(x => x.id === debt.id ? {...x, is_paid: !x.is_paid} : x))
  }

  const handleDelete = async (id) => {
    if (!confirm(t('delete_debt_confirm'))) return
    const { error } = await supabase.from('debts').delete().eq('id', id)
    if (!error) {
      setDebts(d => d.filter(x => x.id !== id))
      setAlert({ type: 'success', message: t('debt_deleted') })
    }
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
    <div className="space-y-4 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">{t('debts')}</h1>
        <Button size="sm" onClick={() => { setShowModal(true); setErrors({}); setForm(defaultForm) }}>
          <Plus size={16} className="mr-1" /> {t('add_debt')}
        </Button>
      </div>

      {alert && <Alert type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      {!loading && debts.length > 0 && (
        <div className="grid grid-cols-2 gap-4">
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
            className={`px-3 py-1.5 rounded-lg text-sm capitalize transition-colors ${filter === f.key ? 'bg-[var(--surface2)] text-[var(--text-primary)] font-medium' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}>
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
                    <button onClick={() => handleDelete(debt.id)} className="text-[var(--text-secondary)] hover:text-red-400 transition-colors p-1">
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
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => setShowModal(false)}>{t('cancel')}</Button>
            <Button type="submit" className="flex-1" loading={submitting}>{t('add_debt_btn')}</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
