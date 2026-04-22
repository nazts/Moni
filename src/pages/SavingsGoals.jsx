import { useEffect, useState } from 'react'
import { Plus, Trash2, PlusCircle, Edit2, WifiOff } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../context/SettingsContext'
import { useOfflineQueue } from '../context/OfflineQueueContext'
import { readRecentTransactionsCache, writeRecentTransactionsCache, trimRecentTransactions } from '../lib/offlineCache'
import { useTranslation } from 'react-i18next'
import Card from '../components/ui/Card'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Modal from '../components/ui/Modal'
import Alert from '../components/ui/Alert'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import { useConfirm } from '../components/ui/ConfirmModal'

const GOAL_CONTRIBUTION_MARKER = '[GOAL_CONTRIBUTION]'

function buildGoalContributionDescription(goalName = '', note = '') {
  const cleanGoalName = String(goalName || '').trim()
  const cleanNote = String(note || '').trim()
  return `${GOAL_CONTRIBUTION_MARKER} ${cleanGoalName}${cleanNote ? ` | ${cleanNote}` : ''}`
}

export default function SavingsGoals() {
  const { user } = useAuth()
  const { formatCurrency, currency, convertToUSD, convertFromUSD } = useSettings()
  const { t } = useTranslation()
  const { mutate, isOnline, getOfflineTableData } = useOfflineQueue()
  const [goals, setGoals] = useState([])
  const [accounts, setAccounts] = useState([])
  const [loading, setLoading] = useState(true)
  const [completedHistory, setCompletedHistory] = useState([])
  const [showAddGoal, setShowAddGoal] = useState(false)
  const [showContribute, setShowContribute] = useState(null)
  const [showEditGoal, setShowEditGoal] = useState(null)
  const [form, setForm] = useState({ name: '', target_amount: '', description: '' })
  const [contribution, setContribution] = useState('')
  const [contributionSourceAccountId, setContributionSourceAccountId] = useState('')
  const [contributionTargetAccountId, setContributionTargetAccountId] = useState('')
  const [editAmount, setEditAmount] = useState('')
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [alert, setAlert] = useState(null)
  const { confirmModal, requestConfirm } = useConfirm()

  const CACHE_KEY = `goals_${user?.id}`
  const ACCOUNTS_CACHE_KEY = `accounts_${user?.id}`
  const HISTORY_KEY = `goals_completed_history_${user?.id}`
  const DASH_CACHE_KEY = `dash_${user?.id}`

  const syncContributionTransactionsToCache = (records = []) => {
    if (!user?.id || !Array.isArray(records) || records.length === 0) return

    const normalized = records.map((item) => ({
      ...item,
      created_at: item.created_at || new Date().toISOString(),
    }))

    const recent = readRecentTransactionsCache(user.id)
    const recentMerged = trimRecentTransactions([...normalized, ...recent])
    writeRecentTransactionsCache(user.id, recentMerged)

    const dashRaw = localStorage.getItem(DASH_CACHE_KEY)
    if (!dashRaw) return

    try {
      const dashParsed = JSON.parse(dashRaw)
      const dashTx = Array.isArray(dashParsed.transactions) ? dashParsed.transactions : []
      const mergedDashTx = trimRecentTransactions([...normalized, ...dashTx], 200)
      localStorage.setItem(DASH_CACHE_KEY, JSON.stringify({
        ...dashParsed,
        transactions: mergedDashTx,
      }))
    } catch {
      // ignore invalid dashboard cache
    }
  }

  const persistCompletedHistory = (updater) => {
    setCompletedHistory((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next))
      return next
    })
  }

  const registerGoalCompleted = (goalLike, completedAt = new Date().toISOString()) => {
    if (!goalLike?.id) return

    const target = Number(goalLike.target_amount || 0)
    const saved = Number(goalLike.current_amount || 0)
    if (target <= 0 || saved < target) return

    persistCompletedHistory((prev) => {
      if (prev.some((item) => item.goal_id === goalLike.id)) return prev

      const entry = {
        id: `goal_done_${goalLike.id}`,
        goal_id: goalLike.id,
        name: goalLike.name || t('goal'),
        description: goalLike.description || '',
        target_amount: target,
        saved_amount: saved,
        completed_at: completedAt,
      }

      return [entry, ...prev].sort((a, b) => new Date(b.completed_at) - new Date(a.completed_at))
    })
  }

  async function fetchGoals() {
    const cached = localStorage.getItem(CACHE_KEY)
    const cachedAccounts = localStorage.getItem(ACCOUNTS_CACHE_KEY)
    const cachedHistory = localStorage.getItem(HISTORY_KEY)

    if (cachedHistory) {
      try { setCompletedHistory(JSON.parse(cachedHistory)) } catch (_e) { /* ignore invalid cache */ }
    }

    if (cached) {
      try {
        const parsedGoals = JSON.parse(cached)
        setGoals(parsedGoals)
        parsedGoals
          .filter(g => Number(g.target_amount) > 0 && Number(g.current_amount) >= Number(g.target_amount))
          .forEach(g => registerGoalCompleted(g, g.updated_at || g.created_at || new Date().toISOString()))
        setLoading(false)
      } catch (_e) { /* ignore invalid cache */ }
    } else setLoading(true)

    if (cachedAccounts) {
      try { setAccounts(JSON.parse(cachedAccounts)) } catch (_e) { /* ignore invalid cache */ }
    }

    if (!cached && user?.id) {
      const offlineGoals = getOfflineTableData('savings_goals', user.id)
      if (offlineGoals.length > 0) {
        setGoals(offlineGoals)
        setLoading(false)
      }
    }

    if (!isOnline) { setLoading(false); return }

    const [goalsRes, accountsRes] = await Promise.all([
      supabase.from('savings_goals').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
      supabase.from('accounts').select('*').eq('user_id', user.id).eq('is_active', true).order('created_at', { ascending: true }),
    ])

    if (goalsRes.data) {
      setGoals(goalsRes.data)
      localStorage.setItem(CACHE_KEY, JSON.stringify(goalsRes.data))
      goalsRes.data
        .filter(g => Number(g.target_amount) > 0 && Number(g.current_amount) >= Number(g.target_amount))
        .forEach(g => registerGoalCompleted(g, g.updated_at || g.created_at || new Date().toISOString()))
    }
    if (accountsRes.data) {
      setAccounts(accountsRes.data)
      localStorage.setItem(ACCOUNTS_CACHE_KEY, JSON.stringify(accountsRes.data))
    }
    setLoading(false)
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (user) fetchGoals() }, [user, isOnline])

  const validateGoal = () => {
    const e = {}
    if (!form.name.trim()) e.name = 'Name is required'
    if (!form.target_amount || Number(form.target_amount) <= 0) e.target_amount = 'Enter a valid positive amount'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleAddGoal = async (e) => {
    e.preventDefault()
    if (!validateGoal()) return
    setSubmitting(true)

    const payload = {
      user_id: user.id,
      name: form.name.trim(),
      target_amount: convertToUSD(Number(form.target_amount)),
      description: form.description.trim(),
      current_amount: 0,
    }

    const { offline, localId } = await mutate('savings_goals', 'insert', payload)

    if (offline) {
      const localRecord = { ...payload, id: localId, _local: true, created_at: new Date().toISOString() }
      const updated = [localRecord, ...goals]
      setGoals(updated)
      localStorage.setItem(CACHE_KEY, JSON.stringify(updated))
      setAlert({ type: 'warning', message: t('saved_offline') || 'Guardado localmente. Se sincronizará luego.' })
    } else {
      setAlert({ type: 'success', message: 'Goal created!' })
      fetchGoals()
    }

    setShowAddGoal(false)
    setForm({ name: '', target_amount: '', description: '' })
    setSubmitting(false)
  }

  const handleContribute = async (e) => {
    e.preventDefault()
    if (!contribution || Number(contribution) <= 0) return
    if (!contributionSourceAccountId) {
      setAlert({ type: 'error', message: t('account_required_for_transaction') || 'Selecciona una cuenta para continuar.' })
      return
    }
    if (!contributionTargetAccountId) {
      setAlert({ type: 'error', message: t('select_goal_target_account') || 'Selecciona la cuenta donde guardaras el ahorro.' })
      return
    }
    if (contributionSourceAccountId === contributionTargetAccountId) {
      setAlert({ type: 'error', message: t('goal_accounts_must_differ') || 'La cuenta origen y la cuenta de ahorro deben ser distintas.' })
      return
    }

    const goal = goals.find(g => g.id === showContribute)
    if (!goal) return

    const sourceAccount = accounts.find((account) => account.id === contributionSourceAccountId)
    const targetAccount = accounts.find((account) => account.id === contributionTargetAccountId)
    if (!sourceAccount || !targetAccount) {
      setAlert({ type: 'error', message: t('account_required_for_transaction') || 'Selecciona cuentas validas para el aporte.' })
      return
    }

    setSubmitting(true)
    const wasCompleted = Number(goal.target_amount) > 0 && Number(goal.current_amount) >= Number(goal.target_amount)
    const contributionValue = Number(contribution)
    const newAmount = Number(goal.current_amount) + convertToUSD(contributionValue)
    const detail = buildGoalContributionDescription(goal.name, sourceAccount.name)

    const sourcePayload = {
      user_id: user.id,
      type: 'expense',
      amount: contributionValue,
      account_id: sourceAccount.id,
      currency_code: sourceAccount.currency_code || 'DOP',
      category: t('cat_savings') || 'Ahorro',
      description: detail,
      date: new Date().toISOString().split('T')[0],
    }
    const targetPayload = {
      user_id: user.id,
      type: 'income',
      amount: contributionValue,
      account_id: targetAccount.id,
      currency_code: targetAccount.currency_code || 'DOP',
      category: t('cat_savings') || 'Ahorro',
      description: detail,
      date: new Date().toISOString().split('T')[0],
    }

    const sourceTxResult = await mutate('transactions', 'insert', sourcePayload)
    const targetTxResult = await mutate('transactions', 'insert', targetPayload)

    const sourceRecord = sourceTxResult.offline
      ? { ...sourcePayload, id: sourceTxResult.localId, _local: true, created_at: new Date().toISOString() }
      : (sourceTxResult.data || { ...sourcePayload, created_at: new Date().toISOString() })
    const targetRecord = targetTxResult.offline
      ? { ...targetPayload, id: targetTxResult.localId, _local: true, created_at: new Date().toISOString() }
      : (targetTxResult.data || { ...targetPayload, created_at: new Date().toISOString() })

    syncContributionTransactionsToCache([sourceRecord, targetRecord])
    
    // Optimistic update
    const updated = goals.map(g => g.id === goal.id ? { ...g, current_amount: newAmount } : g)
    setGoals(updated)
    localStorage.setItem(CACHE_KEY, JSON.stringify(updated))

    if (!goal._local) {
      await mutate('savings_goals', 'update', { current_amount: newAmount }, { column: 'id', value: goal.id })
    }

    const targetAmount = Number(goal.target_amount)
    const nowCompleted = targetAmount > 0 && newAmount >= targetAmount
    if (!wasCompleted && nowCompleted) {
      registerGoalCompleted({ ...goal, current_amount: newAmount })
      setAlert({ type: 'success', message: t('goal_completed_saved') || 'Meta cumplida guardada en historial' })
    } else {
      const anyOffline = sourceTxResult.offline || targetTxResult.offline
      setAlert({ type: anyOffline ? 'warning' : 'success', message: anyOffline ? (t('saved_offline') || 'Guardado localmente. Se sincronizara al reconectarse.') : (t('goal_contribution_saved') || 'Aporte a la meta guardado') })
    }

    setShowContribute(null)
    setContribution('')
    setContributionSourceAccountId('')
    setContributionTargetAccountId('')
    setSubmitting(false)
  }

  const handleEditAmount = async (e) => {
    e.preventDefault()
    if (!editAmount || Number(editAmount) <= 0) return
    const goal = goals.find(g => g.id === showEditGoal)
    if (!goal) return
    setSubmitting(true)
    
    const newTarget = convertToUSD(Number(editAmount))
    const updated = goals.map(g => g.id === goal.id ? { ...g, target_amount: newTarget } : g)
    setGoals(updated)
    localStorage.setItem(CACHE_KEY, JSON.stringify(updated))

    if (!goal._local) {
        await mutate('savings_goals', 'update', { target_amount: newTarget }, { column: 'id', value: goal.id })
    }

    const nowCompleted = newTarget > 0 && Number(goal.current_amount) >= newTarget
    if (nowCompleted) {
      registerGoalCompleted({ ...goal, target_amount: newTarget })
    }

    setAlert({ type: 'success', message: t('saved_successfully') || 'Updated successfully' })
    setShowEditGoal(null)
    setEditAmount('')
    setSubmitting(false)
  }

  const handleDeleteGoal = async (id) => {
    const ok = await requestConfirm(t('delete_goal_confirm') || '¿Eliminar esta meta?')
    if (!ok) return
    
    const goal = goals.find(g => g.id === id)

    if (goal?._local) {
      const updated = goals.filter(x => x.id !== id)
      setGoals(updated)
      localStorage.setItem(CACHE_KEY, JSON.stringify(updated))
      return
    }

    const { offline } = await mutate('savings_goals', 'delete', null, { column: 'id', value: id })

    const updated = goals.filter(x => x.id !== id)
    setGoals(updated)
    localStorage.setItem(CACHE_KEY, JSON.stringify(updated))
    setAlert({ type: offline ? 'warning' : 'success', message: offline ? (t('deleted_offline') || 'Eliminado localmente.') : 'Goal deleted!' })
  }

  const totalSaved = goals.reduce((s, g) => s + Number(g.current_amount), 0)
  const totalTarget = goals.reduce((s, g) => s + Number(g.target_amount), 0)

  return (
    <div className="space-y-6 px-3 py-4 sm:p-6 pb-28">
      <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4">
        <div>
          <span className="text-[11px] text-[var(--text-secondary)] uppercase tracking-[1.5px]">{t('finance')}</span>
          <h1 className="page-heading">{t('savings')}</h1>
        </div>
        <Button size="sm" onClick={() => { setShowAddGoal(true); setErrors({}) }}>
          <Plus size={16} className="mr-1" /> {t('new_goal')}
        </Button>
      </div>

      {!isOnline && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-zinc-800/60 border border-zinc-700 text-zinc-400 text-xs">
          <WifiOff size={13} /> Sin conexión — los cambios se guardarán localmente
        </div>
      )}

      {alert && <Alert type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      {!loading && goals.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="min-w-0 flex flex-col justify-center">
            <p className="text-[11px] sm:text-xs text-[var(--text-secondary)] uppercase tracking-wide truncate">{t('total_saved')}</p>
            <p className="text-[15px] sm:text-xl font-bold text-green-400 mt-1 truncate" title={formatCurrency(totalSaved)}>{formatCurrency(totalSaved)}</p>
          </Card>
          <Card className="min-w-0 flex flex-col justify-center">
            <p className="text-[11px] sm:text-xs text-[var(--text-secondary)] uppercase tracking-wide truncate">{t('total_target')}</p>
            <p className="text-[15px] sm:text-xl font-bold text-[var(--text-primary)] mt-1 truncate" title={formatCurrency(totalTarget)}>{formatCurrency(totalTarget)}</p>
          </Card>
          <Card className="col-span-2 sm:col-span-1 min-w-0 flex flex-col justify-center">
            <p className="text-[11px] sm:text-xs text-[var(--text-secondary)] uppercase tracking-wide truncate">{t('overall_progress')}</p>
            <p className="text-[15px] sm:text-xl font-bold text-blue-400 mt-1 truncate">{totalTarget > 0 ? ((totalSaved / totalTarget) * 100).toFixed(1) : 0}%</p>
          </Card>
        </div>
      )}

      {completedHistory.length > 0 && (
        <Card>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">{t('completed_goals_history') || 'Historial de metas cumplidas'}</h2>
            <span className="text-[11px] text-[var(--text-secondary)]">{completedHistory.length}</span>
          </div>
          <div className="space-y-2.5">
            {completedHistory.map(item => (
              <div key={item.id} className="p-3 rounded-[10px] border border-[var(--border)] bg-[var(--surface2)]">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[var(--text-primary)] truncate">{item.name}</p>
                    {item.description && <p className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">{item.description}</p>}
                  </div>
                  <span className="text-[10px] px-2 py-1 rounded-full bg-green-500/15 text-green-500 border border-green-500/30">{t('completed') || 'Completada'}</span>
                </div>
                <div className="flex items-center justify-between mt-2 text-[11px] text-[var(--text-secondary)]">
                  <span>{formatCurrency(item.saved_amount)} / {formatCurrency(item.target_amount)}</span>
                  <span>{t('completed_on') || 'Completada'}: {new Date(item.completed_at).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {loading ? <LoadingSpinner /> : goals.length === 0 ? (
        <Card className="text-center py-12">
          <p className="text-[var(--text-secondary)]">{t('no_goals')}</p>
          <Button size="sm" className="mt-3" onClick={() => setShowAddGoal(true)}>
            <Plus size={14} className="mr-1" /> {t('add_first_goal')}
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {goals.map(goal => {
            const pct = goal.target_amount > 0 ? Math.min(100, (Number(goal.current_amount) / Number(goal.target_amount)) * 100) : 0
            const remaining = Math.max(0, Number(goal.target_amount) - Number(goal.current_amount))
            return (
              <Card key={goal.id}>
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-[var(--text-primary)]">{goal.name}</h3>
                        {goal._local && <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-500 border border-zinc-700">local</span>}
                    </div>
                    {goal.description && <p className="text-xs text-[var(--text-secondary)] mt-0.5">{goal.description}</p>}
                  </div>
                  <div className="flex items-center">
                    <button onClick={() => { setShowEditGoal(goal.id); setEditAmount(convertFromUSD(goal.target_amount)) }} className="text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors p-1" title={t('edit')}>
                      <Edit2 size={15} />
                    </button>
                    <button onClick={() => handleDeleteGoal(goal.id)} className="text-[var(--text-secondary)] hover:text-red-400 transition-colors p-1">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
                <div className="mb-3">
                  <div className="flex justify-between text-sm mb-1.5">
                    <span className="text-[var(--text-secondary)]">{formatCurrency(goal.current_amount)} {t('saved')}</span>
                    <span className="font-medium text-[var(--text-primary)]">{formatCurrency(goal.target_amount)} {t('goal_label')}</span>
                  </div>
                  <div className="h-3 bg-[var(--surface2)] rounded-full overflow-hidden">
                    <div className="h-full bg-green-500 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="flex justify-between mt-1">
                    <span className="text-xs text-green-400">{pct.toFixed(1)}%</span>
                    <span className="text-xs text-[var(--text-secondary)]">{formatCurrency(remaining)} {t('remaining')}</span>
                  </div>
                </div>
                {pct < 100 && (
                  <Button
                    variant="secondary"
                    size="sm"
                    className="w-full"
                    onClick={() => {
                      setShowContribute(goal.id)
                      setContribution('')
                      setContributionSourceAccountId(accounts.find((account) => account.type === 'debit')?.id || accounts[0]?.id || '')
                      setContributionTargetAccountId('')
                    }}
                  >
                    <PlusCircle size={14} className="mr-1" /> {t('add_contribution')}
                  </Button>
                )}
                {pct >= 100 && <div className="text-center text-sm text-green-400 font-medium py-1">🎉 Goal Achieved!</div>}
              </Card>
            )
          })}
        </div>
      )}

      <Modal isOpen={showAddGoal} onClose={() => setShowAddGoal(false)} title={t('new_goal')}>
        <form onSubmit={handleAddGoal} className="space-y-4">
          <Input label={t('goal_name')} placeholder={t('goal_name_placeholder')} value={form.name} onChange={e => setForm(f => ({...f, name: e.target.value}))} error={errors.name} />
          <Input label={t('target_amount')} type="number" step="0.01" min="0.01" placeholder="0.00" value={form.target_amount} onChange={e => setForm(f => ({...f, target_amount: e.target.value}))} error={errors.target_amount} />
          <Input label={t('goal_description')} placeholder={t('goal_description_placeholder')} value={form.description} onChange={e => setForm(f => ({...f, description: e.target.value}))} />
          <p className="action-helper">{t('goal_form_hint') || 'Define una meta y luego podrás aportar a ella desde ingresos o desde este módulo.'}</p>
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => setShowAddGoal(false)}>{t('cancel')}</Button>
            <Button type="submit" className="flex-1" loading={submitting}>{t('save_goal')}</Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={!!showContribute}
        onClose={() => setShowContribute(null)}
        title={`${t('add_contribution')} - ${goals.find(g => g.id === showContribute)?.name || ''}`}
      >
        <form onSubmit={handleContribute} className="space-y-4">
          <Input label={t('amount')} type="number" step="0.01" min="0.01" placeholder="0.00" value={contribution} onChange={e => setContribution(e.target.value)} autoFocus />
          <div>
            <label className="text-sm text-[var(--text-secondary)] mb-1 block uppercase tracking-[1px]">{t('account') || 'Cuenta origen'}</label>
            <select className="action-input w-full px-3 py-2.5 text-sm outline-none" value={contributionSourceAccountId} onChange={e => setContributionSourceAccountId(e.target.value)}>
              <option value="">{t('select_account') || 'Seleccionar cuenta'}</option>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>{account.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm text-[var(--text-secondary)] mb-1 block uppercase tracking-[1px]">{t('goal_target_account') || 'Cuenta destino de ahorro'}</label>
            <select className="action-input w-full px-3 py-2.5 text-sm outline-none" value={contributionTargetAccountId} onChange={e => setContributionTargetAccountId(e.target.value)}>
              <option value="">{t('select_account') || 'Seleccionar cuenta'}</option>
              {accounts
                .filter((account) => account.id !== contributionSourceAccountId)
                .map((account) => (
                  <option key={account.id} value={account.id}>{account.name}</option>
                ))}
            </select>
          </div>
          <p className="action-helper">{t('goal_contribution_hint') || 'Este aporte incrementa el progreso de la meta seleccionada.'}</p>
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => setShowContribute(null)}>{t('cancel')}</Button>
            <Button type="submit" className="flex-1" loading={submitting}>{t('add_contribution_btn')}</Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={!!showEditGoal}
        onClose={() => setShowEditGoal(null)}
        title={`${t('edit')} ${t('target_amount').toLowerCase()}`}
      >
        <form onSubmit={handleEditAmount} className="space-y-4">
          <div className="action-shell-soft p-3 mb-2 flex gap-3">
            <span className="text-[16px]">⚠️</span>
            <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">
              El monto se guardará exactamente como lo escribas en <strong className="text-[var(--accent)]">{currency}</strong>, sin conversión automática a USD.
            </p>
          </div>
          <Input label={t('new_target_amount') || 'Nuevo monto'} type="number" step="0.01" min="0.01" placeholder="0.00" value={editAmount} onChange={e => setEditAmount(e.target.value)} autoFocus required />
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => setShowEditGoal(null)}>{t('cancel')}</Button>
            <Button type="submit" className="flex-1" loading={submitting}>{t('save')}</Button>
          </div>
        </form>
      </Modal>
      {confirmModal}
    </div>
  )
}
