import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  TrendingUp,
  TrendingDown,
  Target,
  Lock,
  Briefcase,
  Monitor,
  Gift,
  ShoppingCart,
  Home,
  Car,
  Tv,
  Activity,
  Book,
  ShoppingBag,
  Zap,
  CreditCard,
  Box,
  Wallet,
  BellRing,
  CheckCircle2,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../context/SettingsContext'
import { useOfflineQueue } from '../context/OfflineQueueContext'
import { useTranslation } from 'react-i18next'
import Alert from '../components/ui/Alert'
import LoadingSpinner from '../components/ui/LoadingSpinner'

const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Investment', 'Gift', 'Other']
const EXPENSE_CATEGORIES = ['Food', 'Housing', 'Transport', 'Entertainment', 'Health', 'Education', 'Shopping', 'Utilities', 'Debt Payment', 'Savings', 'Other']
const GOAL_CONTRIBUTION_PREFIX = '[GOAL_CONTRIBUTION] '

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
    if (row.keywords.some((keyword) => text.includes(keyword))) return row.category
  }

  return ''
}

function parseGoalContribution(description = '') {
  const rawDescription = String(description || '')
  const marker = '[GOAL_CONTRIBUTION]'
  if (!rawDescription.startsWith(marker)) {
    return { isGoalContribution: false, goalName: '', note: '', displayDescription: rawDescription }
  }

  const raw = rawDescription.slice(marker.length).trimStart()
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
  return `${GOAL_CONTRIBUTION_PREFIX}${cleanGoalName}${cleanNote ? ` | ${cleanNote}` : ''}`
}

export default function Dashboard() {
  const { user, profile } = useAuth()
  const { formatCurrency, convertToUSD } = useSettings()
  const { t } = useTranslation()
  const { mutate, isOnline } = useOfflineQueue()
  const location = useLocation()
  const navigate = useNavigate()

  const [transactions, setTransactions] = useState([])
  const [accounts, setAccounts] = useState([])
  const [goals, setGoals] = useState([])
  const [debts, setDebts] = useState([])
  const [paymentReminders, setPaymentReminders] = useState([])
  const [savingsRule, setSavingsRule] = useState({ necessities_pct: 50, wants_pct: 30, savings_pct: 20 })

  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(null)
  const [form, setForm] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [alert, setAlert] = useState(null)
  const [selectedCat, setSelectedCat] = useState('')
  const [isCategoryManual, setIsCategoryManual] = useState(false)
  const [selectedAccountId, setSelectedAccountId] = useState('all')
  const [saveFeedback, setSaveFeedback] = useState(null)
  const [showPaymentReminderBanner, setShowPaymentReminderBanner] = useState(false)

  const DASH_CACHE_KEY = `dash_${user?.id}`

  const persistDashCache = (next = {}) => {
    if (!user?.id) return
    localStorage.setItem(DASH_CACHE_KEY, JSON.stringify({
      transactions: next.transactions ?? transactions,
      accounts: next.accounts ?? accounts,
      goals: next.goals ?? goals,
      debts: next.debts ?? debts,
      reminders: next.reminders ?? paymentReminders,
      rule: next.rule ?? savingsRule,
    }))
  }

  async function fetchData() {
    const cached = localStorage.getItem(DASH_CACHE_KEY)
    if (cached) {
      try {
        const parsed = JSON.parse(cached)
        setTransactions(parsed.transactions || [])
        setAccounts(parsed.accounts || [])
        setGoals(parsed.goals || [])
        setDebts(parsed.debts || [])
        setPaymentReminders(parsed.reminders || [])
        if (parsed.rule) setSavingsRule(parsed.rule)
        setLoading(false)
      } catch {
        localStorage.removeItem(DASH_CACHE_KEY)
      }
    } else {
      setLoading(true)
    }

    if (!isOnline) {
      setLoading(false)
      return
    }

    try {
      const [txRes, accountsRes, goalRes, debtRes, remindersRes, ruleRes] = await Promise.all([
        supabase.from('transactions').select('*').eq('user_id', user.id).order('date', { ascending: false }),
        supabase.from('accounts').select('*').eq('user_id', user.id).eq('is_active', true).order('created_at', { ascending: true }),
        supabase.from('savings_goals').select('*').eq('user_id', user.id),
        supabase.from('debts').select('*').eq('user_id', user.id).eq('is_paid', false),
        supabase.from('payment_reminders').select('*').eq('user_id', user.id).eq('is_done', false).order('due_date', { ascending: true }),
        supabase.from('savings_rule').select('*').eq('user_id', user.id).maybeSingle(),
      ])

      const newTransactions = txRes.data || []
      const newAccounts = accountsRes.data || []
      const newGoals = goalRes.data || []
      const newDebts = debtRes.data || []
      const newReminders = remindersRes.data || []
      const newRule = ruleRes.data || savingsRule

      setTransactions(newTransactions)
      setAccounts(newAccounts)
      setGoals(newGoals)
      setDebts(newDebts)
      setPaymentReminders(newReminders)
      setSavingsRule(newRule)

      persistDashCache({
        transactions: newTransactions,
        accounts: newAccounts,
        goals: newGoals,
        debts: newDebts,
        reminders: newReminders,
        rule: newRule,
      })
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (user) fetchData() }, [user, isOnline])

  useEffect(() => {
    if (!saveFeedback) return
    const timer = setTimeout(() => setSaveFeedback(null), 1400)
    return () => clearTimeout(timer)
  }, [saveFeedback])

  useEffect(() => {
    if (paymentReminders.length === 0) {
      setShowPaymentReminderBanner(false)
      return
    }

    setShowPaymentReminderBanner(true)
    const timer = setTimeout(() => setShowPaymentReminderBanner(false), 5000)
    return () => clearTimeout(timer)
  }, [paymentReminders.length])

  const accountCards = [
    {
      id: 'all',
      name: t('total_general') || 'Total general',
      type: 'general',
      color: '#64748b',
      balance: transactions.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0) - transactions.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0),
    },
    ...accounts.map((account) => {
      const txByAccount = transactions.filter((tx) => tx.account_id === account.id)
      const income = txByAccount.filter((tx) => tx.type === 'income').reduce((sum, tx) => sum + Number(tx.amount || 0), 0)
      const expense = txByAccount.filter((tx) => tx.type === 'expense').reduce((sum, tx) => sum + Number(tx.amount || 0), 0)
      return {
        ...account,
        balance: Number(account.initial_balance || 0) + income - expense,
      }
    }),
  ]

  const selectedAccount = accountCards.find((account) => account.id === selectedAccountId) || accountCards[0]
  const filteredTransactions = selectedAccount.id === 'all'
    ? transactions
    : transactions.filter((tx) => tx.account_id === selectedAccount.id)

  const defaultTransactionAccountId = selectedAccountId !== 'all'
    ? selectedAccountId
    : (accounts.find(a => a.type === 'debit')?.id || accounts[0]?.id || '')

  const modalConfigs = {
    income: {
      title: `+ ${t('record_income')}`,
      color: '#34c759',
      textColor: '#0a2a12',
      cats: INCOME_CATEGORIES,
      fields: [
        { key: 'account_id', label: t('account') || 'Cuenta', type: 'select', options: [{ value: '', label: t('select_account') || 'Seleccionar cuenta' }, ...accounts.map(a => ({ value: a.id, label: a.name }))] },
        { key: 'amount', label: t('amount'), type: 'number', placeholder: '0.00' },
        { key: 'description', label: t('description'), type: 'text', placeholder: t('description_optional') },
        { key: 'date', label: t('date'), type: 'date', placeholder: '' },
      ],
    },
    expense: {
      title: `- ${t('record_expense')}`,
      color: '#ff453a',
      textColor: '#1a0a00',
      cats: EXPENSE_CATEGORIES,
      fields: [
        { key: 'account_id', label: t('account') || 'Cuenta', type: 'select', options: [{ value: '', label: t('select_account') || 'Seleccionar cuenta' }, ...accounts.map(a => ({ value: a.id, label: a.name }))] },
        { key: 'amount', label: t('amount'), type: 'number', placeholder: '0.00' },
        { key: 'description', label: t('description'), type: 'text', placeholder: t('description_optional') },
        { key: 'date', label: t('date'), type: 'date', placeholder: '' },
      ],
    },
    goal: {
      title: t('create_savings_goal'),
      color: '#f0b429',
      textColor: '#1a0a00',
      cats: ['Emergency', 'Travel', 'Tech', 'Education', 'Other'],
      fields: [
        { key: 'name', label: t('goal_name'), type: 'text', placeholder: t('goal_name_placeholder') },
        { key: 'target_amount', label: t('target_amount'), type: 'number', placeholder: '0.00' },
      ],
    },
    debt: {
      title: t('record_debt'),
      color: '#6495ed',
      textColor: '#0a0e1a',
      cats: ['Bank', 'Person', 'Card', 'Other'],
      fields: [
        { key: 'creditor', label: t('creditor_name'), type: 'text', placeholder: t('creditor_placeholder') },
        { key: 'amount', label: t('amount'), type: 'number', placeholder: '0.00' },
      ],
    },
  }

  const currentConfig = showModal ? modalConfigs[showModal] : null

  const getCategoryIcon = (category) => {
    switch (category) {
      case 'Salary': return <Briefcase size={16} />
      case 'Freelance': return <Monitor size={16} />
      case 'Investment': return <TrendingUp size={16} />
      case 'Gift': return <Gift size={16} />
      case 'Food': return <ShoppingCart size={16} />
      case 'Housing': return <Home size={16} />
      case 'Transport': return <Car size={16} />
      case 'Entertainment': return <Tv size={16} />
      case 'Health': return <Activity size={16} />
      case 'Education': return <Book size={16} />
      case 'Shopping': return <ShoppingBag size={16} />
      case 'Utilities': return <Zap size={16} />
      case 'Debt Payment': return <CreditCard size={16} />
      case 'Savings': return <Target size={16} />
      default: return <Box size={16} />
    }
  }

  const getAccountName = (accountId) => {
    if (!accountId) return t('unassigned_account') || 'Sin cuenta'
    const account = accounts.find((item) => item.id === accountId)
    return account?.name || (t('unknown_account') || 'Cuenta')
  }

  useEffect(() => {
    const quickAction = location.state?.quickAction
    if (!quickAction) return
    if (['income', 'expense', 'goal', 'debt'].includes(quickAction)) {
      setShowModal(quickAction)
      setForm({
        date: new Date().toISOString().split('T')[0],
        account_id: defaultTransactionAccountId,
        goal_id: '',
        goal_target_account_id: '',
      })
      setSelectedCat('')
      setIsCategoryManual(false)
    }
    navigate(location.pathname, { replace: true, state: {} })
  }, [location.state, location.pathname, navigate, defaultTransactionAccountId])

  const handleQuickSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    let offlineSaved = false

    try {
      if ((showModal === 'income' || showModal === 'expense') && accounts.length === 0) {
        setAlert({ type: 'error', message: t('function_not_available') || 'Funcion no disponible. Crea una cuenta primero.' })
        return
      }

      if ((showModal === 'income' || showModal === 'expense') && !form.account_id) {
        setAlert({ type: 'error', message: t('account_required_for_transaction') || 'Selecciona una cuenta para continuar.' })
        return
      }

      if (showModal === 'income' || showModal === 'expense') {
        const selectedAccount = accounts.find((acc) => acc.id === form.account_id)
        const selectedGoal = goals.find((goal) => goal.id === form.goal_id)
        const targetGoalAccount = accounts.find((acc) => acc.id === form.goal_target_account_id)

        if (form.goal_id) {
          if (!selectedGoal) {
            setAlert({ type: 'error', message: t('select_goal') || 'Selecciona una meta valida.' })
            return
          }
          if (!form.goal_target_account_id) {
            setAlert({ type: 'error', message: t('select_goal_target_account') || 'Selecciona la cuenta donde guardaras el ahorro.' })
            return
          }
          if (!targetGoalAccount) {
            setAlert({ type: 'error', message: t('select_goal_target_account') || 'Selecciona la cuenta donde guardaras el ahorro.' })
            return
          }
          if (form.goal_target_account_id === form.account_id) {
            setAlert({ type: 'error', message: t('goal_accounts_must_differ') || 'La cuenta origen y la cuenta de ahorro deben ser distintas.' })
            return
          }

          const amountValue = Number(form.amount)
          const detail = buildGoalContributionDescription(selectedGoal.name, form.description)
          const sourceCategory = selectedCat || 'Savings'
          const sourcePayload = {
            user_id: user.id,
            type: 'expense',
            amount: amountValue,
            account_id: form.account_id,
            currency_code: selectedAccount?.currency_code || 'DOP',
            category: sourceCategory,
            description: detail,
            date: form.date || new Date().toISOString().split('T')[0],
          }
          const targetPayload = {
            user_id: user.id,
            type: 'income',
            amount: amountValue,
            account_id: form.goal_target_account_id,
            currency_code: targetGoalAccount.currency_code || 'DOP',
            category: 'Savings',
            description: detail,
            date: form.date || new Date().toISOString().split('T')[0],
          }

          const sourceResult = await mutate('transactions', 'insert', sourcePayload)
          const targetResult = await mutate('transactions', 'insert', targetPayload)

          const newGoalAmount = Number(selectedGoal.current_amount || 0) + convertToUSD(amountValue)
          const updatedGoals = goals.map((goal) => goal.id === selectedGoal.id ? { ...goal, current_amount: newGoalAmount } : goal)
          setGoals(updatedGoals)
          persistDashCache({ goals: updatedGoals })

          if (!selectedGoal._local) {
            const goalResult = await mutate('savings_goals', 'update', { current_amount: newGoalAmount }, { column: 'id', value: selectedGoal.id })
            offlineSaved = sourceResult.offline || targetResult.offline || goalResult.offline
          } else {
            offlineSaved = sourceResult.offline || targetResult.offline
          }

          if (sourceResult.offline || targetResult.offline) {
            const nowIso = new Date().toISOString()
            const optimistic = [
              ...(sourceResult.offline ? [{ ...sourcePayload, id: sourceResult.localId, _local: true, created_at: nowIso }] : []),
              ...(targetResult.offline ? [{ ...targetPayload, id: targetResult.localId, _local: true, created_at: nowIso }] : []),
              ...transactions,
            ]
            setTransactions(optimistic)
            persistDashCache({ transactions: optimistic })
          }
        } else {
        const payload = {
          user_id: user.id,
          type: showModal,
          amount: Number(form.amount),
          account_id: form.account_id || null,
          currency_code: selectedAccount?.currency_code || 'DOP',
          category: selectedCat || (showModal === 'income' ? 'Salary' : 'Food'),
          description: form.description || '',
          date: form.date || new Date().toISOString().split('T')[0],
        }
        const { offline, localId } = await mutate('transactions', 'insert', payload)
        offlineSaved = offline
        if (offline) {
          const updated = [{ ...payload, id: localId, _local: true, created_at: new Date().toISOString() }, ...transactions]
          setTransactions(updated)
          persistDashCache({ transactions: updated })
        }
        }
      } else if (showModal === 'goal') {
        const payload = {
          user_id: user.id,
          name: form.name,
          target_amount: convertToUSD(Number(form.target_amount)),
          description: selectedCat || '',
          current_amount: 0,
        }
        const { offline, localId } = await mutate('savings_goals', 'insert', payload)
        offlineSaved = offline
        if (offline) {
          const updated = [{ ...payload, id: localId, _local: true, created_at: new Date().toISOString() }, ...goals]
          setGoals(updated)
          persistDashCache({ goals: updated })
        }
      } else if (showModal === 'debt') {
        const payload = {
          user_id: user.id,
          creditor: form.creditor,
          amount: convertToUSD(Number(form.amount)),
          description: selectedCat || '',
          is_paid: false,
        }
        const { offline, localId } = await mutate('debts', 'insert', payload)
        offlineSaved = offline
        if (offline) {
          const updated = [{ ...payload, id: localId, _local: true, created_at: new Date().toISOString() }, ...debts]
          setDebts(updated)
          persistDashCache({ debts: updated })
        }
      }

      setAlert({
        type: offlineSaved ? 'warning' : 'success',
        message: offlineSaved ? (t('saved_offline') || 'Guardado localmente. Se sincronizará luego.') : (t('saved_successfully') || 'Guardado exitosamente'),
      })
      setSaveFeedback(offlineSaved ? 'offline' : 'success')
      setShowModal(null)
      setForm({})
      setSelectedCat('')
      if (!offlineSaved) fetchData()
    } catch (error) {
      console.error('Dashboard quick submit failed:', error)
      setAlert({ type: 'error', message: t('function_not_available') || 'Funcion no disponible. Intentalo de nuevo.' })
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <div className="flex items-center justify-center h-full"><LoadingSpinner size="lg" /></div>

  const now = new Date()
  const userName = profile?.first_name || user?.email?.split('@')[0] || 'User'
  const hour = now.getHours()
  const greetingText = hour < 12 ? t('good_morning') : hour < 18 ? t('good_afternoon') : t('good_evening')
  const nextReminder = paymentReminders
    .filter((item) => !item?.is_done)
    .sort((a, b) => new Date(a?.due_date || 0).getTime() - new Date(b?.due_date || 0).getTime())[0]

  return (
    <div className="flex flex-col min-h-full">
      <div className="px-3 pt-6 sm:px-7">
        <h1 className="page-heading">{greetingText}, {userName}</h1>
      </div>

      {alert && <div className="px-3 mt-4 sm:px-7"><Alert type={alert.type} message={alert.message} onClose={() => setAlert(null)} /></div>}

      {showPaymentReminderBanner && paymentReminders.length > 0 && (
        <div className="mx-3 mt-4 sm:mx-7 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-3.5">
          <div className="flex items-center gap-2 mb-2.5">
            <BellRing size={15} className="text-[var(--accent)]" />
            <span className="text-[12px] uppercase tracking-[1px] text-[var(--text-secondary)]">{t('payment_reminders') || 'Recordatorios de pago'}</span>
          </div>
          <p className="text-[13px] text-[var(--text-primary)] font-medium">
            {paymentReminders.length === 1
              ? (t('due_soon') || 'Tienes un pago pendiente por realizar pronto.')
              : `${paymentReminders.length} ${(t('payment_reminders') || 'Recordatorios de pago').toLowerCase()} activos.`}
          </p>
          {nextReminder && (
            <p className="text-[12px] text-[var(--text-secondary)] mt-1">
              {(t('next') || 'Proximo')}: {nextReminder.title || (t('payment') || 'Pago')} · {(t('due') || 'Vence')}: {new Date(nextReminder.due_date).toLocaleDateString()}
            </p>
          )}
        </div>
      )}

      <div className="mx-3 mt-6 sm:mx-7">
        <div className="flex items-center justify-between mb-3">
          <div className="text-[11px] text-[var(--text-secondary)] uppercase tracking-[1.2px]">{t('available_balance')}</div>
          <Link to="/accounts" className="text-[12px] text-[var(--accent)] hover:underline">{t('manage_accounts') || 'Gestionar cuentas'}</Link>
        </div>

        <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {accountCards.map((account) => (
            <button
              key={account.id}
              onClick={() => setSelectedAccountId(account.id)}
              className="snap-start min-w-[260px] sm:min-w-[300px] text-left border rounded-[14px] px-4 py-4 transition-all duration-200 hover:border-[var(--text-secondary)]"
              style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[10px] uppercase tracking-[1px] text-[var(--text-secondary)] mb-1">{account.name}</div>
                </div>
                <div className="w-9 h-9 rounded-[10px] flex items-center justify-center" style={{ background: 'var(--surface2)', color: 'var(--text-secondary)' }}>
                  <Wallet size={17} />
                </div>
              </div>
              <div className="text-[25px] mt-3 font-bold tracking-tight text-[var(--text-primary)]">
                {formatCurrency(account.balance)}
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="px-3 mt-5 flex-1 pb-28 sm:px-7">
        <div className="flex items-center justify-between mb-3.5">
          <div className="text-[11px] text-[var(--text-secondary)] uppercase tracking-[1.2px]">{t('recent_activity')}</div>
          <Link to="/transactions" className="text-[12px] text-[var(--accent)] hover:underline">{t('view_all')}</Link>
        </div>

        {filteredTransactions.length === 0 ? (
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[12px] p-8 text-center">
            <p className="text-[var(--text-secondary)] text-[13px]">{t('no_transactions_yet')}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {filteredTransactions.slice(0, 15).map(tx => {
              const contributionMeta = parseGoalContribution(tx.description || '')
              const showAsPositive = contributionMeta.isGoalContribution || tx.type === 'income'
              const typeLabel = contributionMeta.isGoalContribution
                ? (t('goal_contribution_tag') || 'Aporte a meta')
                : (tx.type === 'income' ? (t('income') || 'Ingreso') : (t('expense') || 'Gasto'))
              return (
                <div key={tx.id} className="flex items-center gap-3 px-3.5 py-3 bg-[var(--surface)] border border-[var(--border)] rounded-[12px]">
                  <div className="w-9 h-9 rounded-[10px] flex items-center justify-center flex-shrink-0" style={{ background: showAsPositive ? 'rgba(52,199,89,0.12)' : 'rgba(255,69,58,0.1)' }}>
                    {getCategoryIcon(tx.category)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[13px] text-[var(--text-primary)] font-medium truncate">{contributionMeta.displayDescription || tx.category}</div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                      <span className={`text-[10px] px-1.5 py-0.5 rounded border ${showAsPositive ? 'text-[#34c759] border-[rgba(52,199,89,0.35)] bg-[rgba(52,199,89,0.12)]' : 'text-[#ff453a] border-[rgba(255,69,58,0.35)] bg-[rgba(255,69,58,0.12)]'}`}>
                        {typeLabel}
                      </span>
                      <span className="text-[11px] text-[var(--text-secondary)]">{t('account') || 'Cuenta'}: {getAccountName(tx.account_id)}</span>
                      <span className="text-[11px] text-[var(--text-secondary)]">{new Date(tx.date).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <div className={`text-[14px] font-semibold ${showAsPositive ? 'text-[var(--green)]' : 'text-[var(--red)]'}`}>
                    {showAsPositive ? '+' : '-'}{formatCurrency(tx.amount)}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {showModal && currentConfig && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowModal(null)} />
          <div className="relative action-shell w-full max-w-[420px] overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-[var(--border)] bg-[linear-gradient(180deg,color-mix(in_srgb,var(--surface2)_82%,transparent),transparent)]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="action-badge mb-2">
                    <span className="w-2 h-2 rounded-full" style={{ background: currentConfig.color }} />
                    {showModal === 'income' ? (t('income') || 'Ingreso') : showModal === 'expense' ? (t('expense') || 'Gasto') : showModal === 'goal' ? (t('savings') || 'Ahorro') : (t('debts') || 'Deuda')}
                  </span>
                  <h3 className="text-[18px] font-semibold text-[var(--text-primary)] leading-tight" style={{ color: currentConfig.color }}>{currentConfig.title}</h3>
                </div>
                <button onClick={() => setShowModal(null)} className="w-8 h-8 rounded-full border border-[var(--border)] bg-[var(--surface2)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">✕</button>
              </div>
            </div>
            <div className="p-4 sm:p-5">
              <form onSubmit={handleQuickSubmit} className="space-y-4">
                <div>
                  <label className="text-[11px] text-[var(--text-secondary)] uppercase tracking-[1px] mb-2 block">{t('category')}</label>
                  <div className="flex flex-wrap gap-2">
                    {currentConfig.cats.map((cat, i) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => { setSelectedCat(cat); setIsCategoryManual(true) }}
                        className="action-segment px-3 py-1.5 text-[11px]"
                        data-active={selectedCat === cat || (!selectedCat && i === 0)}
                        style={(selectedCat === cat || (!selectedCat && i === 0)) ? { borderColor: `${currentConfig.color}60`, background: `${currentConfig.color}18`, color: currentConfig.color } : {}}
                      >
                        {(() => {
                          const key = 'cat_' + cat.toLowerCase().replace(' ', '_')
                          const tr = t(key)
                          return tr === key ? cat : tr
                        })()}
                      </button>
                    ))}
                  </div>
                </div>

                {currentConfig.fields.map((field) => (
                  <div key={field.key}>
                    <label className="text-[11px] text-[var(--text-secondary)] uppercase tracking-[1px] mb-1.5 block">{field.label}</label>
                    {field.type === 'select' ? (
                      <select
                        value={form[field.key] || ''}
                        onChange={(e) => setForm(f => ({ ...f, [field.key]: e.target.value }))}
                        className="action-input w-full px-3.5 py-2.5 text-[14px] outline-none"
                      >
                        {field.options.map((opt) => <option key={opt.value} value={opt.value} className="bg-[var(--surface)]">{opt.label}</option>)}
                      </select>
                    ) : (
                      <input
                        type={field.type}
                        placeholder={field.placeholder}
                        value={form[field.key] || ''}
                        onChange={(e) => {
                          const value = e.target.value
                          setForm(f => ({ ...f, [field.key]: value }))
                          if (field.key === 'description' && showModal === 'expense' && !isCategoryManual) {
                            const suggested = suggestCategoryFromMerchant(value)
                            if (suggested) setSelectedCat(suggested)
                          }
                        }}
                        className="action-input w-full px-3.5 py-2.5 text-[14px] outline-none placeholder:text-[var(--text-secondary)] placeholder:opacity-50"
                        required={field.key !== 'description' && field.key !== 'date'}
                      />
                    )}
                  </div>
                ))}

                {(showModal === 'income' || showModal === 'expense') && (
                  <>
                    <div>
                      <label className="text-[11px] text-[var(--text-secondary)] uppercase tracking-[1px] mb-1.5 block">{t('assign_to_goal') || 'Vincular a Meta (Opcional)'}</label>
                      <select
                        value={form.goal_id || ''}
                        onChange={(e) => setForm((f) => ({ ...f, goal_id: e.target.value, goal_target_account_id: '' }))}
                        className="action-input w-full px-3.5 py-2.5 text-[14px] outline-none"
                      >
                        <option value="">{t('none') || 'Ninguna'}</option>
                        {goals.map((goal) => <option key={goal.id} value={goal.id}>{goal.name}</option>)}
                      </select>
                    </div>

                    {form.goal_id && (
                      <>
                        <div>
                          <label className="text-[11px] text-[var(--text-secondary)] uppercase tracking-[1px] mb-1.5 block">{t('goal_target_account') || 'Cuenta destino de ahorro'}</label>
                          <select
                            value={form.goal_target_account_id || ''}
                            onChange={(e) => setForm((f) => ({ ...f, goal_target_account_id: e.target.value }))}
                            className="action-input w-full px-3.5 py-2.5 text-[14px] outline-none"
                          >
                            <option value="">{t('select_account') || 'Seleccionar cuenta'}</option>
                            {accounts
                              .filter((account) => account.id !== form.account_id)
                              .map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
                          </select>
                        </div>
                        <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">
                          {t('goal_link_contribution_hint') || 'Si eliges una meta, el monto se guarda como aporte y no como ingreso adicional.'}
                        </p>
                      </>
                    )}
                  </>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 rounded-[14px] text-[14px] font-semibold mt-1 border transition-all duration-200 hover:opacity-95 disabled:opacity-50"
                  style={{
                    background: currentConfig.color,
                    color: currentConfig.textColor,
                    borderColor: 'color-mix(in srgb, var(--border) 45%, transparent)',
                    boxShadow: '0 8px 16px -12px rgba(0,0,0,0.45)',
                  }}
                >
                  {submitting ? `${t('saving')}...` : `${t('save')} →`}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {saveFeedback && (
        <div className="fixed right-4 bottom-24 z-[80] pointer-events-none">
          <div className={`flex items-center gap-2 px-3 py-2 rounded-[12px] border shadow-sm animate-[pulse_0.45s_ease-in-out] ${saveFeedback === 'success' ? 'bg-[rgba(52,199,89,0.14)] border-[rgba(52,199,89,0.45)] text-[#34c759]' : 'bg-[rgba(245,158,11,0.12)] border-[rgba(245,158,11,0.45)] text-[#f59e0b]'}`}>
            <CheckCircle2 size={15} strokeWidth={1.6} />
            <span className="text-[12px] font-medium">{saveFeedback === 'success' ? (t('saved_successfully') || 'Guardado exitosamente') : (t('saved_offline') || 'Guardado offline')}</span>
          </div>
        </div>
      )}
    </div>
  )
}
