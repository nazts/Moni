import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Plus, Trash2, Filter, X, WifiOff, Search, CheckCircle2 } from 'lucide-react'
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

const defaultForm = {
  type: 'expense',
  account_id: '',
  amount: '',
  category: '',
  description: '',
  date: new Date().toISOString().split('T')[0],
  goal_id: '',
  goal_target_account_id: '',
}
const GOAL_CONTRIBUTION_MARKER = '[GOAL_CONTRIBUTION]'

const MERCHANT_CATEGORY_MAP = [
  { category: 'Food', keywords: ['mcdonald', 'burger king', 'kfc', 'pizza hut', 'dominos', 'subway', 'starbucks', 'restaurante', 'restaurant', 'cafe', 'comida'] },
  { category: 'Transport', keywords: ['uber', 'lyft', 'cabify', 'metro', 'gasolina', 'fuel', 'shell', 'texaco', 'transporte'] },
  { category: 'Shopping', keywords: ['amazon', 'ebay', 'shein', 'zara', 'nike', 'adidas', 'walmart', 'tienda', 'store'] },
  { category: 'Utilities', keywords: ['electricidad', 'agua', 'internet', 'claro', 'altice', 'verizon', 'att', 'telefono', 'luz'] },
  { category: 'Entertainment', keywords: ['netflix', 'spotify', 'disney', 'cine', 'cinema', 'hbo', 'youtube'] },
  { category: 'Health', keywords: ['farmacia', 'pharmacy', 'hospital', 'clinica', 'doctor', 'salud'] },
  { category: 'Housing', keywords: ['alquiler', 'rent', 'hipoteca', 'inmobiliaria', 'condo'] },
  { category: 'Education', keywords: ['colegio', 'universidad', 'udemy', 'coursera', 'education', 'escuela'] },
]

function suggestCategoryFromMerchant(rawText = '') {
  const text = String(rawText || '').toLowerCase().trim()
  if (!text) return ''

  for (const row of MERCHANT_CATEGORY_MAP) {
    if (row.keywords.some((keyword) => text.includes(keyword))) {
      return row.category
    }
  }

  return ''
}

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

function buildGoalContributionDescription(goalName = '', note = '') {
  const cleanGoalName = String(goalName || '').trim()
  const cleanNote = String(note || '').trim()
  return `${GOAL_CONTRIBUTION_MARKER} ${cleanGoalName}${cleanNote ? ` | ${cleanNote}` : ''}`
}

export default function Transactions() {
  const { user } = useAuth()
  const { formatCurrency, convertToUSD } = useSettings()
  const { t } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const { mutate, isOnline, getOfflineTableData } = useOfflineQueue()

  const [transactions, setTransactions] = useState([])
  const [accounts, setAccounts] = useState([])
  const [goals, setGoals] = useState([])
  const [debts, setDebts] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState(defaultForm)
  const [isCategoryManual, setIsCategoryManual] = useState(false)
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [alert, setAlert] = useState(null)
  const [filters, setFilters] = useState({ type: '', category: '', account_id: '', dateFrom: '', dateTo: '' })
  const [searchQuery, setSearchQuery] = useState('')
  const [showFilters, setShowFilters] = useState(false)
  const [saveFeedback, setSaveFeedback] = useState(null)
  const [showOfflineOnly, setShowOfflineOnly] = useState(false)
  const { confirmModal, requestConfirm } = useConfirm()

  const INCOME_CATEGORIES = [t('cat_salary'), t('cat_freelance'), t('cat_investment'), t('cat_gift'), t('cat_other')]
  const EXPENSE_CATEGORIES = [t('cat_food'), t('cat_housing'), t('cat_transport'), t('cat_entertainment'), t('cat_health'), t('cat_education'), t('cat_shopping'), t('cat_utilities'), t('cat_debt_payment'), t('cat_savings'), t('cat_other')]

  const formatByCurrency = (amount, currencyCode = 'DOP') => {
    try {
      return new Intl.NumberFormat('es-DO', {
        style: 'currency',
        currency: currencyCode,
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(Number(amount || 0))
    } catch {
      return `${currencyCode} ${Number(amount || 0).toFixed(2)}`
    }
  }

  const ACCOUNTS_CACHE_KEY = `accounts_${user?.id}`
  const GOALS_CACHE_KEY = `goals_${user?.id}`
  const DEBTS_CACHE_KEY = `debts_${user?.id}`
  const DASH_CACHE_KEY = `dash_${user?.id}`

  // Load from cache then fetch remote if online
  async function fetchTransactions() {
    const cachedTx = readRecentTransactionsCache(user?.id)
    const cachedAccounts = localStorage.getItem(ACCOUNTS_CACHE_KEY)
    const cachedGoals = localStorage.getItem(GOALS_CACHE_KEY)
    const cachedDebts = localStorage.getItem(DEBTS_CACHE_KEY)
    if (cachedTx.length > 0) {
      setTransactions(cachedTx)
      setLoading(false)
    } else {
      setLoading(true)
      if (user?.id) {
        const mirrorTx = getOfflineTableData('transactions', user.id)
        if (mirrorTx.length > 0) {
          const recent = trimRecentTransactions(mirrorTx)
          setTransactions(recent)
          writeRecentTransactionsCache(user.id, recent)
          setLoading(false)
        }
      }
    }
    if (cachedAccounts) {
      try { setAccounts(JSON.parse(cachedAccounts)) } catch (_e) { /* ignore invalid cache */ }
    } else if (user?.id) {
      const offlineAccounts = getOfflineTableData('accounts', user.id)
      if (offlineAccounts.length > 0) {
        setAccounts(offlineAccounts)
        localStorage.setItem(ACCOUNTS_CACHE_KEY, JSON.stringify(offlineAccounts))
      }
    }
    if (cachedGoals) {
      try { setGoals(JSON.parse(cachedGoals)) } catch (_e) { /* ignore invalid cache */ }
    } else if (user?.id) {
      const offlineGoals = getOfflineTableData('savings_goals', user.id)
      if (offlineGoals.length > 0) {
        setGoals(offlineGoals)
        localStorage.setItem(GOALS_CACHE_KEY, JSON.stringify(offlineGoals))
      }
    }
    if (cachedDebts) {
      try { setDebts(JSON.parse(cachedDebts)) } catch (_e) { /* ignore invalid cache */ }
    } else if (user?.id) {
      const offlineDebts = getOfflineTableData('debts', user.id)
      if (offlineDebts.length > 0) {
        setDebts(offlineDebts)
        localStorage.setItem(DEBTS_CACHE_KEY, JSON.stringify(offlineDebts))
      }
    }

    if (!isOnline) { setLoading(false); return }

    const [txRes, accountsRes, goalsRes, debtsRes] = await Promise.all([
      supabase
        .from('transactions')
        .select('*')
        .eq('user_id', user.id)
        .order('date', { ascending: false }),
      supabase
        .from('accounts')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_active', true)
        .order('created_at', { ascending: true }),
      supabase
        .from('savings_goals')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('debts')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_paid', false),
    ])

    if (txRes.data) {
      const recent = trimRecentTransactions(txRes.data)
      setTransactions(recent)
      writeRecentTransactionsCache(user.id, recent)
    }
    if (accountsRes.data) {
      setAccounts(accountsRes.data)
      localStorage.setItem(ACCOUNTS_CACHE_KEY, JSON.stringify(accountsRes.data))
    }
    if (goalsRes.data) {
      setGoals(goalsRes.data)
      localStorage.setItem(GOALS_CACHE_KEY, JSON.stringify(goalsRes.data))
    }
    if (debtsRes.data) {
      setDebts(debtsRes.data)
      localStorage.setItem(DEBTS_CACHE_KEY, JSON.stringify(debtsRes.data))
    }
    setLoading(false)
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (user) fetchTransactions() }, [user, isOnline])

  useEffect(() => {
    const accountIdFromState = location.state?.accountId
    if (!accountIdFromState) return

    setFilters((prev) => ({ ...prev, account_id: accountIdFromState }))
    setShowFilters(true)
    navigate(location.pathname, { replace: true, state: {} })
  }, [location.state, location.pathname, navigate])

  useEffect(() => {
    if (!saveFeedback) return
    const timer = setTimeout(() => setSaveFeedback(null), 1400)
    return () => clearTimeout(timer)
  }, [saveFeedback])

  const validate = () => {
    const e = {}
    if (!form.account_id) e.account_id = t('account_required_for_transaction') || 'Selecciona una cuenta'
    if (!form.amount || isNaN(form.amount) || Number(form.amount) <= 0) e.amount = t('enter_valid_amount')
    if (!form.category) e.category = t('select_a_category')
    if (!form.date) e.date = t('date_required')
    if (form.goal_id && !form.goal_target_account_id) e.goal_target_account_id = t('select_goal_target_account') || 'Selecciona la cuenta donde guardaras el ahorro'
    if (form.goal_id && form.goal_target_account_id && form.goal_target_account_id === form.account_id) e.goal_target_account_id = t('goal_accounts_must_differ') || 'La cuenta origen y la cuenta de ahorro deben ser distintas'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const applyCreditExpenseDebt = async (account, amountValue) => {
    if (!account || account.type !== 'credit') return

    const debtMarker = `[CREDIT_ACCOUNT_DEBT] ${account.id}`
    const existingDebt = debts.find((d) => !d.is_paid && (d.account_id === account.id || String(d.description || '').startsWith(debtMarker)))

    if (existingDebt) {
      const newAmount = Number(existingDebt.amount || 0) + Number(amountValue)
      const { offline: debtOffline } = await mutate('debts', 'update', { amount: newAmount }, { column: 'id', value: existingDebt.id })
      const updatedDebts = debts.map((d) => d.id === existingDebt.id ? { ...d, amount: newAmount } : d)
      setDebts(updatedDebts)
      localStorage.setItem(DEBTS_CACHE_KEY, JSON.stringify(updatedDebts))
      if (debtOffline) {
        setAlert({ type: 'warning', message: t('saved_offline') || 'Guardado localmente. Se sincronizara al reconectarse.' })
      }
      return
    }

    const debtPayload = {
      user_id: user.id,
      creditor: account.name,
      amount: Number(amountValue),
      account_id: account.id,
      description: `${debtMarker} | Consumo de cuenta de credito`,
      is_paid: false,
    }
    const { offline: debtOffline, localId: debtLocalId } = await mutate('debts', 'insert', debtPayload)
    if (debtOffline) {
      const updatedDebts = [{ ...debtPayload, id: debtLocalId, _local: true, created_at: new Date().toISOString() }, ...debts]
      setDebts(updatedDebts)
      localStorage.setItem(DEBTS_CACHE_KEY, JSON.stringify(updatedDebts))
      setAlert({ type: 'warning', message: t('saved_offline') || 'Guardado localmente. Se sincronizara al reconectarse.' })
    }
  }

  const handleAdd = async (e) => {
    e.preventDefault()
    if (accounts.length === 0) {
      setAlert({ type: 'error', message: t('function_not_available') || 'Funcion no disponible. Crea una cuenta primero.' })
      return
    }
    if (!validate()) return
    setSubmitting(true)

    try {

    const selectedAccount = accounts.find((acc) => acc.id === form.account_id)
    const selectedGoal = goals.find((goal) => goal.id === form.goal_id)
    const targetGoalAccount = accounts.find((acc) => acc.id === form.goal_target_account_id)
    const accountCurrency = selectedAccount?.currency_code || 'DOP'

    if (form.goal_id && !selectedGoal) {
      setSubmitting(false)
      setAlert({ type: 'error', message: t('select_goal') || 'Selecciona una meta valida' })
      return
    }

    if (form.goal_id && !targetGoalAccount) {
      setSubmitting(false)
      setAlert({ type: 'error', message: t('select_goal_target_account') || 'Selecciona la cuenta donde guardaras el ahorro' })
      return
    }

    if (form.goal_id) {
      const amountValue = Number(form.amount)
      const detail = buildGoalContributionDescription(selectedGoal.name, form.description)
      const sourcePayload = {
        user_id: user.id,
        type: 'expense',
        amount: amountValue,
        account_id: form.account_id || null,
        currency_code: accountCurrency,
        category: form.category || t('cat_savings') || 'Ahorro',
        description: detail,
        date: form.date,
      }
      const targetPayload = {
        user_id: user.id,
        type: 'income',
        amount: amountValue,
        account_id: targetGoalAccount.id,
        currency_code: targetGoalAccount.currency_code || 'DOP',
        category: t('cat_savings') || 'Ahorro',
        description: detail,
        date: form.date,
      }

      const sourceResult = await mutate('transactions', 'insert', sourcePayload)
      const targetResult = await mutate('transactions', 'insert', targetPayload)

      const goalNewAmount = Number(selectedGoal.current_amount || 0) + convertToUSD(amountValue)
      const updatedGoals = goals.map((goal) => goal.id === selectedGoal.id ? { ...goal, current_amount: goalNewAmount } : goal)
      setGoals(updatedGoals)
      localStorage.setItem(GOALS_CACHE_KEY, JSON.stringify(updatedGoals))

      let goalOffline = false
      if (!selectedGoal._local) {
        const goalResult = await mutate('savings_goals', 'update', { current_amount: goalNewAmount }, { column: 'id', value: selectedGoal.id })
        goalOffline = goalResult.offline
      }

      if (selectedAccount?.type === 'credit') {
        await applyCreditExpenseDebt(selectedAccount, amountValue)
      }

      if (sourceResult.offline || targetResult.offline) {
        const nowIso = new Date().toISOString()
        const optimistic = trimRecentTransactions([
          ...(sourceResult.offline ? [{ ...sourcePayload, id: sourceResult.localId, _local: true, created_at: nowIso }] : []),
          ...(targetResult.offline ? [{ ...targetPayload, id: targetResult.localId, _local: true, created_at: nowIso }] : []),
          ...transactions,
        ])
        setTransactions(optimistic)
        writeRecentTransactionsCache(user.id, optimistic)
      }

      const contributionOffline = sourceResult.offline || targetResult.offline || goalOffline
      setAlert({ type: contributionOffline ? 'warning' : 'success', message: contributionOffline ? (t('saved_offline') || '¡Guardado localmente! Se sincronizará al reconectarse.') : (t('goal_contribution_saved') || 'Aporte a la meta guardado') })
      setSaveFeedback(contributionOffline ? 'offline' : 'success')
      if (!contributionOffline) {
        fetchTransactions()
      }

      setShowModal(false)
      setForm(defaultForm)
      return
    }

    const payload = {
      user_id: user.id,
      type: form.type,
      amount: Number(form.amount),
      account_id: form.account_id || null,
      currency_code: accountCurrency,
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
      const updated = trimRecentTransactions([localRecord, ...transactions])
      setTransactions(updated)
      writeRecentTransactionsCache(user.id, updated)
      setAlert({ type: 'warning', message: t('saved_offline') || '¡Guardado localmente! Se sincronizará al reconectarse.' })
      setSaveFeedback('offline')
    } else {
      setAlert({ type: 'success', message: t('transaction_added') })
      setSaveFeedback('success')
      fetchTransactions()
    }

    if (form.type === 'expense' && selectedAccount?.type === 'credit') {
      await applyCreditExpenseDebt(selectedAccount, payload.amount)
    }

    setShowModal(false)
    setForm(defaultForm)
    } catch (error) {
      console.error('Transactions handleAdd failed:', error)
      setAlert({ type: 'error', message: t('function_not_available') || 'Funcion no disponible. Intentalo de nuevo.' })
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (tx) => {
    const ok = await requestConfirm(t('delete_transaction_confirm'))
    if (!ok) return

    const contributionMeta = parseGoalContribution(tx.description || '')

    const persistAfterDelete = (remainingTransactions, nextGoals = goals) => {
      setTransactions(remainingTransactions)
      writeRecentTransactionsCache(user.id, remainingTransactions)
      setGoals(nextGoals)
      localStorage.setItem(GOALS_CACHE_KEY, JSON.stringify(nextGoals))

      const dashRaw = localStorage.getItem(DASH_CACHE_KEY)
      if (!dashRaw) return

      try {
        const dash = JSON.parse(dashRaw)
        const dashTx = Array.isArray(dash.transactions) ? dash.transactions : []
        const remainingIds = new Set(remainingTransactions.map((item) => item.id))
        const mergedDashTx = trimRecentTransactions([
          ...remainingTransactions,
          ...dashTx.filter((item) => item?.id && remainingIds.has(item.id)),
        ], 200)

        localStorage.setItem(DASH_CACHE_KEY, JSON.stringify({
          ...dash,
          transactions: mergedDashTx,
          goals: nextGoals,
        }))
      } catch {
        // ignore invalid dashboard cache
      }
    }

    const linkedGoal = contributionMeta.isGoalContribution
      ? goals.find((goal) => goal.name === contributionMeta.goalName)
      : null

    const linkedTx = contributionMeta.isGoalContribution
      ? transactions.find((item) => (
        item.id !== tx.id
        && item.description === tx.description
        && Number(item.amount) === Number(tx.amount)
        && item.date === tx.date
        && item.type !== tx.type
      ))
      : null

    // If it's a local-only record, just remove from queue + state
    if (tx._local) {
      const idsToRemove = new Set([tx.id, ...(linkedTx ? [linkedTx.id] : [])])
      const updated = transactions.filter((item) => !idsToRemove.has(item.id))

      let updatedGoals = goals
      if (linkedGoal) {
        const nextAmount = Math.max(0, Number(linkedGoal.current_amount || 0) - convertToUSD(Number(tx.amount || 0)))
        updatedGoals = goals.map((goal) => goal.id === linkedGoal.id ? { ...goal, current_amount: nextAmount } : goal)
      }

      persistAfterDelete(updated, updatedGoals)
      return
    }

    if (linkedTx && !linkedTx._local) {
      await mutate('transactions', 'delete', null, { column: 'id', value: linkedTx.id })
    }

    const { offline } = await mutate('transactions', 'delete', null, { column: 'id', value: tx.id })

    if (linkedGoal && !linkedGoal._local) {
      const nextAmount = Math.max(0, Number(linkedGoal.current_amount || 0) - convertToUSD(Number(tx.amount || 0)))
      await mutate('savings_goals', 'update', { current_amount: nextAmount }, { column: 'id', value: linkedGoal.id })
    }

    const idsToRemove = new Set([tx.id, ...(linkedTx ? [linkedTx.id] : [])])
    const updated = transactions.filter((item) => !idsToRemove.has(item.id))

    let updatedGoals = goals
    if (linkedGoal) {
      const nextAmount = Math.max(0, Number(linkedGoal.current_amount || 0) - convertToUSD(Number(tx.amount || 0)))
      updatedGoals = goals.map((goal) => goal.id === linkedGoal.id ? { ...goal, current_amount: nextAmount } : goal)
    }

    persistAfterDelete(updated, updatedGoals)

    if (offline) {
      setAlert({ type: 'warning', message: t('deleted_offline') || 'Eliminado localmente. Se sincronizará al reconectarse.' })
    } else if (linkedGoal) {
      setAlert({ type: 'success', message: t('goal_contribution_deleted') || 'Aporte eliminado y meta actualizada.' })
    } else {
      setAlert({ type: 'success', message: t('transaction_deleted') })
    }
  }

  const categories = form.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES

  const filtered = transactions.filter(tx => {
    if (showOfflineOnly && !tx._local) return false
    if (filters.type && tx.type !== filters.type) return false
    if (filters.category && tx.category !== filters.category) return false
    if (filters.account_id && tx.account_id !== filters.account_id) return false
    if (filters.dateFrom && tx.date < filters.dateFrom) return false
    if (filters.dateTo && tx.date > filters.dateTo) return false

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase()
      const description = String(tx.description || '').toLowerCase()
      const amountText = String(tx.amount || '').toLowerCase()
      if (!description.includes(q) && !amountText.includes(q)) return false
    }

    return true
  })

  const getAccountName = (accountId) => {
    if (!accountId) return t('unassigned_account') || 'Sin cuenta'
    const acc = accounts.find((a) => a.id === accountId)
    return acc?.name || (t('unknown_account') || 'Cuenta')
  }

  const getAccountCurrency = (accountId) => {
    const acc = accounts.find((a) => a.id === accountId)
    return acc?.currency_code || 'DOP'
  }

  const totalFiltered = filtered.reduce((s, t) => s + (t.type === 'income' ? 1 : -1) * Number(t.amount), 0)
  const filteredCurrencies = [...new Set(filtered.map((tx) => tx.currency_code || getAccountCurrency(tx.account_id) || 'DOP'))]
  const canShowNet = filteredCurrencies.length <= 1
  const offlinePendingCount = transactions.filter((tx) => tx._local).length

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
          <Button
            size="sm"
            onClick={() => {
              if (accounts.length === 0) {
                setAlert({ type: 'error', message: t('function_not_available') || 'Funcion no disponible. Crea una cuenta primero.' })
                return
              }
              setShowModal(true)
              setErrors({})
              setIsCategoryManual(false)
              setForm({ ...defaultForm, account_id: accounts.find(a => a.type === 'debit')?.id || accounts[0]?.id || '' })
            }}
          >
            <Plus size={16} className="mr-1" /> {t('add')}
          </Button>
        </div>
      </div>

      {!isOnline && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-zinc-800/60 border border-zinc-700 text-zinc-400 text-xs">
          <WifiOff size={13} /> Sin conexión — los cambios se guardarán localmente
        </div>
      )}

      {offlinePendingCount > 0 && (
        <Card>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-[var(--text-primary)]">{offlinePendingCount} transaccion(es) pendientes de sincronizacion</p>
              <p className="text-xs text-[var(--text-secondary)]">Se enviaran automaticamente cuando vuelva la conexion.</p>
            </div>
            <Button
              type="button"
              variant={showOfflineOnly ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setShowOfflineOnly((prev) => !prev)}
            >
              {showOfflineOnly ? 'Ver todas' : 'Ver solo offline'}
            </Button>
          </div>
        </Card>
      )}

      {alert && <Alert type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      <Card>
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('search_transactions') || 'Buscar por descripcion o monto...'}
            className="action-input w-full pl-9 pr-3.5 py-2.5 text-[14px] outline-none transition-all placeholder:text-[var(--text-secondary)] placeholder:opacity-70"
          />
        </div>
      </Card>

      {showFilters && (
        <Card>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div>
              <label className="text-xs text-[var(--text-secondary)] mb-1 block uppercase tracking-[1px]">{t('type')}</label>
              <select className="action-input w-full px-3 py-2.5 text-sm outline-none" value={filters.type} onChange={e => setFilters(f => ({...f, type: e.target.value}))}>
                <option value="">{t('all')}</option>
                <option value="income">{t('income')}</option>
                <option value="expense">{t('expense')}</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-[var(--text-secondary)] mb-1 block uppercase tracking-[1px]">{t('category')}</label>
              <select className="action-input w-full px-3 py-2.5 text-sm outline-none" value={filters.category} onChange={e => setFilters(f => ({...f, category: e.target.value}))}>
                <option value="">{t('all')}</option>
                {[...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES].filter((v, i, a) => a.indexOf(v) === i).map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-[var(--text-secondary)] mb-1 block uppercase tracking-[1px]">{t('account') || 'Cuenta'}</label>
              <select className="action-input w-full px-3 py-2.5 text-sm outline-none" value={filters.account_id} onChange={e => setFilters(f => ({...f, account_id: e.target.value}))}>
                <option value="">{t('all')}</option>
                {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            <Input label={t('from')} type="date" value={filters.dateFrom} onChange={e => setFilters(f => ({...f, dateFrom: e.target.value}))} />
            <Input label={t('to')} type="date" value={filters.dateTo} onChange={e => setFilters(f => ({...f, dateTo: e.target.value}))} />
          </div>
          <Button variant="ghost" size="sm" className="mt-2" onClick={() => setFilters({ type: '', category: '', account_id: '', dateFrom: '', dateTo: '' })}>
            <X size={14} className="mr-1" /> {t('clear')}
          </Button>
        </Card>
      )}

      <Card>
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm text-[var(--text-secondary)]">{filtered.length} {t('transactions').toLowerCase()}</p>
          <p className={`text-sm font-semibold ${totalFiltered >= 0 ? 'text-green-400' : 'text-red-400'}`}>
            {t('net')}: {canShowNet ? formatByCurrency(totalFiltered, filteredCurrencies[0] || 'DOP') : 'Multimoneda'}
          </p>
        </div>
        {loading ? (
          <LoadingSpinner />
        ) : filtered.length === 0 ? (
          <p className="text-center text-[var(--text-secondary)] py-8">{t('no_transactions')}</p>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {filtered.map(tx => {
              const contributionMeta = parseGoalContribution(tx.description || '')
              const showAsPositive = contributionMeta.isGoalContribution || tx.type === 'income'
              return (
              <div key={tx.id} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                <div className="flex items-center gap-3">
                  <div className={`w-2 h-2 rounded-full flex-shrink-0 ${showAsPositive ? 'bg-green-400' : 'bg-red-400'}`} />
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
                    <p className="text-xs text-[var(--text-secondary)]">{t('account') || 'Cuenta'}: {getAccountName(tx.account_id)}</p>
                    <p className="text-xs text-[var(--text-secondary)]">{new Date(tx.date).toLocaleDateString()}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`text-sm font-semibold ${showAsPositive ? 'text-green-400' : 'text-red-400'}`}>
                    {showAsPositive ? '+' : '-'}{formatByCurrency(tx.amount, tx.currency_code || getAccountCurrency(tx.account_id))}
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
            <label className="text-sm text-[var(--text-secondary)] mb-2 block uppercase tracking-[1px]">{t('type')}</label>
            <div className="flex gap-2">
              {['income', 'expense'].map(tp => (
                <button key={tp} type="button" onClick={() => { setIsCategoryManual(false); setForm(f => ({...f, type: tp, category: ''})) }}
                  className="action-segment flex-1 py-2 text-sm font-medium capitalize"
                  data-active={form.type === tp}>
                  {tp === 'income' ? t('income') : t('expense')}
                </button>
              ))}
            </div>
          </div>
          <Input label={t('amount')} type="number" step="0.01" min="0.01" placeholder="0.00" value={form.amount} onChange={e => setForm(f => ({...f, amount: e.target.value}))} error={errors.amount} />
          <div>
            <label className="text-sm text-[var(--text-secondary)] mb-1 block uppercase tracking-[1px]">{t('account') || 'Cuenta'}</label>
            <select className={`action-input w-full px-3 py-2.5 text-sm outline-none ${errors.account_id ? 'border-[var(--red)]' : ''}`} value={form.account_id} onChange={e => setForm(f => ({...f, account_id: e.target.value}))}>
              <option value="">{t('select_account') || 'Seleccionar cuenta'}</option>
              {accounts.map(a => (
                <option key={a.id} value={a.id}>{a.name} ({a.type === 'credit' ? (t('credit_account') || 'Credito') : (t('debit_account') || 'Debito')})</option>
              ))}
            </select>
            {errors.account_id && <p className="text-xs text-red-500 mt-1">{errors.account_id}</p>}
          </div>
          <div>
            <label className="text-sm text-[var(--text-secondary)] mb-1 block uppercase tracking-[1px]">{t('category')}</label>
            <select className={`action-input w-full px-3 py-2.5 text-sm outline-none ${errors.category ? 'border-[var(--red)]' : ''}`} value={form.category} onChange={e => { setIsCategoryManual(true); setForm(f => ({...f, category: e.target.value})) }}>
              <option value="">{t('select_category')}</option>
              {categories.map(c => <option key={c}>{c}</option>)}
            </select>
            {errors.category && <p className="text-xs text-red-500 mt-1">{errors.category}</p>}
          </div>
          <Input
            label={t('description_optional')}
            placeholder={t('brief_description')}
            value={form.description}
            onChange={e => {
              const value = e.target.value
              setForm(f => ({...f, description: value}))

              if (form.type === 'expense' && !isCategoryManual) {
                const suggested = suggestCategoryFromMerchant(value)
                if (suggested) {
                  setForm(f => ({ ...f, category: suggested }))
                }
              }
            }}
          />
          <Input label={t('date')} type="date" value={form.date} onChange={e => setForm(f => ({...f, date: e.target.value}))} error={errors.date} />

          <div>
            <label className="text-sm text-[var(--text-secondary)] mb-1 block uppercase tracking-[1px]">{t('assign_to_goal') || 'Vincular a Meta (Opcional)'}</label>
            <select className="action-input w-full px-3 py-2.5 text-sm outline-none" value={form.goal_id} onChange={e => setForm(f => ({...f, goal_id: e.target.value, goal_target_account_id: ''}))}>
              <option value="">{t('none') || 'Ninguna'}</option>
              {goals.map(goal => (
                <option key={goal.id} value={goal.id}>{goal.name}</option>
              ))}
            </select>
          </div>

          {form.goal_id && (
            <>
              <div>
                <label className="text-sm text-[var(--text-secondary)] mb-1 block uppercase tracking-[1px]">{t('goal_target_account') || 'Cuenta destino de ahorro'}</label>
                <select
                  className={`action-input w-full px-3 py-2.5 text-sm outline-none ${errors.goal_target_account_id ? 'border-[var(--red)]' : ''}`}
                  value={form.goal_target_account_id}
                  onChange={e => setForm(f => ({...f, goal_target_account_id: e.target.value}))}
                >
                  <option value="">{t('select_account') || 'Seleccionar cuenta'}</option>
                  {accounts
                    .filter((a) => a.id !== form.account_id)
                    .map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
                {errors.goal_target_account_id && <p className="text-xs text-red-500 mt-1">{errors.goal_target_account_id}</p>}
              </div>
              <p className="action-helper">{t('goal_link_contribution_hint') || 'Si eliges una meta, el monto se guarda como aporte y no como ingreso adicional.'}</p>
            </>
          )}

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => setShowModal(false)}>{t('cancel')}</Button>
            <Button type="submit" className="flex-1" loading={submitting}>{t('add_transaction_btn')}</Button>
          </div>
        </form>
      </Modal>

      {saveFeedback && (
        <div className="fixed right-4 bottom-24 z-[80] pointer-events-none">
          <div className={`flex items-center gap-2 px-3 py-2 rounded-[12px] border shadow-sm animate-[pulse_0.45s_ease-in-out] ${saveFeedback === 'success' ? 'bg-[rgba(52,199,89,0.14)] border-[rgba(52,199,89,0.45)] text-[#34c759]' : 'bg-[rgba(245,158,11,0.12)] border-[rgba(245,158,11,0.45)] text-[#f59e0b]'}`}>
            <CheckCircle2 size={15} strokeWidth={1.6} />
            <span className="text-[12px] font-medium">{saveFeedback === 'success' ? (t('saved_successfully') || 'Guardado exitosamente') : (t('saved_offline') || 'Guardado offline')}</span>
          </div>
        </div>
      )}
      {confirmModal}
    </div>
  )
}
