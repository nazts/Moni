import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { TrendingUp, TrendingDown, Target, Lock, Briefcase, Monitor, Gift, ShoppingCart, Home, Car, Tv, Activity, Book, ShoppingBag, Zap, CreditCard, Box } from 'lucide-react'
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

export default function Dashboard() {
  const { user, profile } = useAuth()
  const { formatCurrency, convertToUSD } = useSettings()
  const { t } = useTranslation()
  const { mutate, isOnline } = useOfflineQueue()
  const [transactions, setTransactions] = useState([])
  const [goals, setGoals] = useState([])
  const [debts, setDebts] = useState([])
  const [savingsRule, setSavingsRule] = useState({ necessities_pct: 50, wants_pct: 30, savings_pct: 20 })
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(null) // 'income' | 'expense' | 'goal' | 'debt' | null
  const [form, setForm] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [alert, setAlert] = useState(null)
  const [selectedCat, setSelectedCat] = useState('')
  const DASH_CACHE_KEY = `dash_${user?.id}`

  const persistDashCache = (next = {}) => {
    if (!user?.id) return
    localStorage.setItem(DASH_CACHE_KEY, JSON.stringify({
      transactions: next.transactions ?? transactions,
      goals: next.goals ?? goals,
      debts: next.debts ?? debts,
      rule: next.rule ?? savingsRule,
    }))
  }

  async function fetchData() {
    const cached = localStorage.getItem(DASH_CACHE_KEY)
    if (cached) {
      try {
        const parsed = JSON.parse(cached)
        setTransactions(parsed.transactions || [])
        setGoals(parsed.goals || [])
        setDebts(parsed.debts || [])
        if (parsed.rule) setSavingsRule(parsed.rule)
        setLoading(false)
      } catch (e) {
        localStorage.removeItem(DASH_CACHE_KEY)
      }
    } else {
      setLoading(true)
    }

    if (!isOnline) { setLoading(false); return }

    try {
      const [txRes, goalRes, debtRes, ruleRes] = await Promise.all([
        supabase.from('transactions').select('*').eq('user_id', user.id).order('date', { ascending: false }),
        supabase.from('savings_goals').select('*').eq('user_id', user.id),
        supabase.from('debts').select('*').eq('user_id', user.id).eq('is_paid', false),
        supabase.from('savings_rule').select('*').eq('user_id', user.id).maybeSingle(),
      ])
      
      const newTransactions = txRes.data || []
      const newGoals = goalRes.data || []
      const newDebts = debtRes.data || []
      const newRule = ruleRes.data || savingsRule

      setTransactions(newTransactions)
      setGoals(newGoals)
      setDebts(newDebts)
      setSavingsRule(newRule)

      localStorage.setItem(DASH_CACHE_KEY, JSON.stringify({
        transactions: newTransactions,
        goals: newGoals,
        debts: newDebts,
        rule: newRule
      }))
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { if (user) fetchData() }, [user, isOnline])

  // Quick action submit handlers
  const handleQuickSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    let offlineSaved = false

    if (showModal === 'income' && form.linked_goal) {
      const contributionUSD = convertToUSD(Number(form.amount))
      const goal = goals.find(g => g.id === form.linked_goal)

      if (!goal) {
        setAlert({ type: 'error', message: t('error') || 'Error' })
        setSubmitting(false)
        return
      }

      const contributionNote = (form.description || '').trim()
      const contributionPayload = {
        user_id: user.id,
        type: 'expense',
        amount: contributionUSD,
        category: 'Savings',
        description: `${GOAL_CONTRIBUTION_PREFIX}${goal.name}${contributionNote ? ` | ${contributionNote}` : ''}`,
        date: form.date || new Date().toISOString().split('T')[0],
      }

      const newAmount = Number(goal.current_amount || 0) + contributionUSD
      const [goalRes, txRes] = await Promise.all([
        mutate('savings_goals', 'update', { current_amount: newAmount }, { column: 'id', value: goal.id }),
        mutate('transactions', 'insert', contributionPayload)
      ])

      offlineSaved = goalRes.offline || txRes.offline

      // Reflect contribution immediately, including offline mode.
      const updatedGoals = goals.map(g => g.id === goal.id ? { ...g, current_amount: newAmount } : g)
      setGoals(updatedGoals)
      let updatedTransactions = transactions

      if (txRes.offline) {
        updatedTransactions = [
          { ...contributionPayload, id: txRes.localId, _local: true, created_at: new Date().toISOString() },
          ...transactions,
        ]
        setTransactions(updatedTransactions)
      } else if (txRes.data) {
        updatedTransactions = [txRes.data, ...transactions]
        setTransactions(updatedTransactions)
      }
      persistDashCache({ goals: updatedGoals, transactions: updatedTransactions })

      setAlert({
        type: offlineSaved ? 'warning' : 'success',
        message: offlineSaved
          ? (t('saved_offline') || 'Guardado localmente. Se sincronizará luego.')
          : (t('goal_contribution_saved') || 'Aporte a la meta guardado')
      })
    } else if (showModal === 'income' || showModal === 'expense') {
      const dbAmount = convertToUSD(Number(form.amount))
      const payload = {
        user_id: user.id,
        type: showModal,
        amount: dbAmount,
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

    if (!(showModal === 'income' && form.linked_goal)) {
      setAlert({
        type: offlineSaved ? 'warning' : 'success',
        message: offlineSaved ? (t('saved_offline') || 'Guardado localmente. Se sincronizará luego.') : t('saved_successfully')
      })
    }
    setShowModal(null)
    setForm({})
    setSelectedCat('')
    if (!offlineSaved) fetchData()
    setSubmitting(false)
  }

  const now = new Date()
  const thisMonth = transactions.filter(t => {
    const d = new Date(t.date)
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
  })

  const monthlyIncome = thisMonth.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0)
  const monthlyExpenses = thisMonth.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0)
  const totalIncome = transactions.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0)
  const totalExpenses = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0)
  const balance = totalIncome - totalExpenses
  const totalDebt = debts.reduce((s, d) => s + Number(d.amount), 0)

  const userName = profile?.first_name || user?.email?.split('@')[0] || 'User'
  const hour = now.getHours()
  const greetingText = hour < 12 ? t('good_morning') : hour < 18 ? t('good_afternoon') : t('good_evening')
  const dateStr = now.toLocaleDateString(t('language') === 'Language' ? 'en-US' : 'es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  const getCategoryIcon = (category) => {
    switch (category) {
      case 'Salary': return <Briefcase size={16} />;
      case 'Freelance': return <Monitor size={16} />;
      case 'Investment': return <TrendingUp size={16} />;
      case 'Gift': return <Gift size={16} />;
      case 'Food': return <ShoppingCart size={16} />;
      case 'Housing': return <Home size={16} />;
      case 'Transport': return <Car size={16} />;
      case 'Entertainment': return <Tv size={16} />;
      case 'Health': return <Activity size={16} />;
      case 'Education': return <Book size={16} />;
      case 'Shopping': return <ShoppingBag size={16} />;
      case 'Utilities': return <Zap size={16} />;
      case 'Debt Payment': return <CreditCard size={16} />;
      case 'Savings': return <Target size={16} />;
      default: return <Box size={16} />;
    }
  }

  // Quick action modal configs
  const modalConfigs = {
    income: {
      title: `+ ${t('record_income')}`,
      color: '#34c759',
      textColor: '#0a2a12',
      cats: INCOME_CATEGORIES,
      fields: [
        { key: 'amount', label: t('amount'), type: 'number', placeholder: '0.00' },
        { key: 'description', label: t('description'), type: 'text', placeholder: t('description_optional') },
        { key: 'date', label: t('date'), type: 'date', placeholder: '' },
        { key: 'linked_goal', label: t('assign_to_goal') || 'Vincular a Meta (Opcional)', type: 'select', options: [{value: '', label: 'Ninguna'}, ...goals.map(g => ({value: g.id, label: g.name}))] }
      ]
    },
    expense: {
      title: `- ${t('record_expense')}`,
      color: '#ff453a',
      textColor: '#1a0a00',
      cats: EXPENSE_CATEGORIES,
      fields: [
        { key: 'amount', label: t('amount'), type: 'number', placeholder: '0.00' },
        { key: 'description', label: t('description'), type: 'text', placeholder: t('description_optional') },
        { key: 'date', label: t('date'), type: 'date', placeholder: '' },
      ]
    },
    goal: {
      title: t('create_savings_goal'),
      color: '#f0b429',
      textColor: '#1a0a00',
      cats: ['Emergency', 'Travel', 'Tech', 'Education', 'Other'],
      fields: [
        { key: 'name', label: t('goal_name'), type: 'text', placeholder: t('goal_name_placeholder') },
        { key: 'target_amount', label: t('target_amount'), type: 'number', placeholder: '0.00' },
      ]
    },
    debt: {
      title: t('record_debt'),
      color: '#6495ed',
      textColor: '#0a0e1a',
      cats: ['Bank', 'Person', 'Card', 'Other'],
      fields: [
        { key: 'creditor', label: t('creditor_name'), type: 'text', placeholder: t('creditor_placeholder') },
        { key: 'amount', label: t('amount'), type: 'number', placeholder: '0.00' },
      ]
    },
  }

  if (loading) return <div className="flex items-center justify-center h-full"><LoadingSpinner size="lg" /></div>

  const currentConfig = showModal ? modalConfigs[showModal] : null

  return (
    <div className="flex flex-col min-h-full">
      {/* Header */}
      <div className="px-3 pt-6 sm:px-7">
        <span className="text-[11px] text-[var(--text-secondary)] uppercase tracking-[1.5px]">{t('quick_actions')}</span>
        <h1 className="page-heading mt-1">
          {greetingText}, {userName}
        </h1>
        <p className="text-[13px] text-[var(--text-secondary)] mt-1 capitalize">{dateStr}</p>
      </div>

      {alert && <div className="px-3 mt-4 sm:px-7"><Alert type={alert.type} message={alert.message} onClose={() => setAlert(null)} /></div>}

      {/* Quick Actions */}
      <div className="px-3 mt-6 sm:px-7">
        <div className="text-[11px] text-[var(--text-secondary)] uppercase tracking-[1.2px] mb-3.5">{t('quick_actions')}</div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-2.5">
          {[
            { type: 'income', label: `+ ${t('income')}`, desc: t('record_income'), color: '#34c759', icon: <TrendingUp className="w-6 h-6 sm:w-5 sm:h-5" /> },
            { type: 'expense', label: `- ${t('expense')}`, desc: t('record_expense'), color: '#ff453a', icon: <TrendingDown className="w-6 h-6 sm:w-5 sm:h-5" /> },
            { type: 'goal', label: t('goal'), desc: t('create_savings_goal'), color: '#f0b429', icon: <Target className="w-6 h-6 sm:w-5 sm:h-5" /> },
            { type: 'debt', label: t('debt'), desc: t('record_debt'), color: '#6495ed', icon: <Lock className="w-6 h-6 sm:w-5 sm:h-5" /> },
          ].map(qa => (
            <button
              key={qa.type}
              onClick={() => { setShowModal(qa.type); setForm({ date: new Date().toISOString().split('T')[0] }); setSelectedCat('') }}
              className="bg-[var(--surface)] border rounded-[14px] p-4 sm:p-4 text-left transition-all duration-200 hover:-translate-y-1 hover:shadow-lg flex flex-col gap-3 group min-h-[132px] sm:min-h-[110px]"
              style={{ borderColor: `${qa.color}40` }}
            >
              <div
                className="w-12 h-12 sm:w-10 sm:h-10 rounded-[12px] sm:rounded-[11px] flex items-center justify-center transition-transform duration-200 group-hover:scale-110"
                style={{ background: `${qa.color}25`, color: qa.color }}
              >
                {qa.icon}
              </div>
              <div className="overflow-hidden">
                <div className="text-[14px] sm:text-[13px] font-semibold truncate" style={{ color: qa.color }}>{qa.label}</div>
                <div className="text-[12px] sm:text-[11px] text-[var(--text-secondary)] leading-tight mt-0.5 line-clamp-2">{qa.desc}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Balance Strip */}
      <div className="mx-3 mt-5 sm:mx-7 bg-[var(--surface2)] border border-[var(--border)] rounded-[14px] px-4 py-4 sm:px-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] text-[var(--text-secondary)] uppercase tracking-[1px] mb-1">{t('available_balance')}</div>
          <div className={`text-[24px] font-bold tracking-tight ${balance >= 0 ? 'text-[var(--accent)]' : 'text-[var(--red)]'}`}>
            {formatCurrency(balance)}
          </div>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-x-4 gap-y-3 sm:gap-5 w-full sm:w-auto">
          <div className="text-left sm:text-right">
            <div className="text-[10px] text-[var(--text-secondary)] mb-0.5">{t('monthly_income')}</div>
            <div className="text-[14px] font-semibold text-[var(--green)]">+{formatCurrency(monthlyIncome)}</div>
          </div>
          <div className="w-px h-8 bg-[var(--border)] hidden sm:block" />
          <div className="text-left sm:text-right">
            <div className="text-[10px] text-[var(--text-secondary)] mb-0.5">{t('monthly_expenses')}</div>
            <div className="text-[14px] font-semibold text-[var(--red)]">-{formatCurrency(monthlyExpenses)}</div>
          </div>
          <div className="w-px h-8 bg-[var(--border)] hidden sm:block col-span-2 sm:col-span-1" />
          <div className="text-left sm:text-right col-span-2 sm:col-span-1 border-t border-[var(--border)] pt-2 sm:border-0 sm:pt-0">
            <div className="text-[10px] text-[var(--text-secondary)] mb-0.5">{t('total_debt')}</div>
            <div className="text-[14px] font-semibold text-[var(--blue)]">{formatCurrency(totalDebt)}</div>
          </div>
        </div>
      </div>



      {/* Recent Activity */}
      <div className="px-3 mt-5 flex-1 pb-28 sm:px-7">
        <div className="flex items-center justify-between mb-3.5">
          <div className="text-[11px] text-[var(--text-secondary)] uppercase tracking-[1.2px]">{t('recent_activity')}</div>
          <Link to="/transactions" className="text-[12px] text-[var(--accent)] hover:underline">{t('view_all')}</Link>
        </div>
        {transactions.length === 0 ? (
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[12px] p-8 text-center">
            <p className="text-[var(--text-secondary)] text-[13px]">{t('no_transactions_yet')}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {transactions.slice(0, 15).map(tx => {
              const contributionMeta = parseGoalContribution(tx.description || '')
              return (
              <div key={tx.id} className="flex items-center gap-3 px-3.5 py-3 bg-[var(--surface)] border border-[var(--border)] rounded-[12px] hover:border-[var(--accent)] transition-colors cursor-pointer">
                <div 
                  className="w-9 h-9 rounded-[10px] flex items-center justify-center flex-shrink-0"
                  style={{ background: tx.type === 'income' ? 'rgba(52,199,89,0.12)' : 'rgba(255,69,58,0.1)' }}
                >
                  {getCategoryIcon(tx.category)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] text-[var(--text-primary)] font-medium truncate flex items-center gap-1.5">
                    <span className="truncate">
                      {contributionMeta.displayDescription || (() => {
                        const catName = tx.category || 'other'
                        const key = 'cat_' + catName.toLowerCase().replace(' ', '_')
                        const tr = t(key)
                        return tr === key ? catName : tr
                      })()}
                    </span>
                    {contributionMeta.isGoalContribution && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[rgba(52,199,89,0.15)] text-[#34c759] border border-[rgba(52,199,89,0.35)] flex-shrink-0">
                        {t('goal_contribution_tag') || 'Aporte a meta'}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                    {contributionMeta.isGoalContribution
                      ? `${t('goal')}: ${contributionMeta.goalName}`
                      : `${tx.type === 'income' ? t('income') : t('expense')} · ${(() => {
                      const catName = tx.category || 'other'
                      const key = 'cat_' + catName.toLowerCase().replace(' ', '_')
                      const tr = t(key)
                      return tr === key ? catName : tr
                      })()}`}
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <div className={`text-[14px] font-semibold ${tx.type === 'income' ? 'text-[var(--green)]' : 'text-[var(--red)]'}`}>
                    {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                    {new Date(tx.date).toLocaleDateString(t('language') === 'Language' ? 'en' : 'es', { day: 'numeric', month: 'short' })}
                  </div>
                </div>
              </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Quick Action Modal */}
      {showModal && currentConfig && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowModal(null)} />
          <div className="relative bg-[var(--surface)] border border-[var(--border)] rounded-[18px] p-6 w-full max-w-[340px]">
            <div className="flex items-center justify-between mb-5">
              <span className="text-[16px] font-semibold" style={{ color: currentConfig.color }}>{currentConfig.title}</span>
              <button onClick={() => setShowModal(null)} className="w-7 h-7 rounded-full bg-[var(--surface2)] flex items-center justify-center text-[var(--text-secondary)] text-[14px] hover:opacity-80 transition-opacity">✕</button>
            </div>
            <form onSubmit={handleQuickSubmit}>
              {/* Category pills */}
              <div className="mb-4">
                <label className="text-[11px] text-[var(--text-secondary)] uppercase tracking-[0.8px] mb-2 block">{t('category')}</label>
                <div className="flex flex-wrap gap-1.5">
                  {currentConfig.cats.map((cat, i) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCat(cat)}
                      className={`px-2.5 py-1.5 rounded-full text-[11px] border transition-all ${
                        (selectedCat === cat || (!selectedCat && i === 0))
                          ? 'border-[rgba(52,199,89,0.4)] bg-[rgba(52,199,89,0.15)] text-[#34c759]'
                          : 'border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--accent)]'
                      }`}
                      style={
                        (selectedCat === cat || (!selectedCat && i === 0))
                          ? { borderColor: `${currentConfig.color}60`, background: `${currentConfig.color}20`, color: currentConfig.color }
                          : {}
                      }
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

              {/* Fields */}
              {currentConfig.fields.map(field => (
                <div key={field.key} className="mb-3.5">
                  <label className="text-[11px] text-[var(--text-secondary)] uppercase tracking-[0.8px] mb-1.5 block">{field.label}</label>
                  {field.type === 'select' ? (
                    <>
                      <select
                        value={form[field.key] || ''}
                        onChange={(e) => setForm(f => ({ ...f, [field.key]: e.target.value }))}
                        className="w-full bg-[var(--surface2)] border border-[var(--border)] rounded-[10px] px-3 py-2.5 text-[var(--text-primary)] text-[14px] outline-none focus:border-[var(--accent)] transition-colors"
                      >
                        {field.options.map(opt => <option key={opt.value} value={opt.value} className="bg-[var(--surface)]">{opt.label}</option>)}
                      </select>
                      {field.key === 'linked_goal' && (
                        <p className="mt-1.5 text-[11px] text-[var(--text-secondary)] leading-snug">
                          {t('goal_link_contribution_hint') || 'Si eliges una meta, el monto se guarda como aporte y no como ingreso adicional.'}
                        </p>
                      )}
                    </>
                  ) : (
                    <input
                      type={field.type}
                      placeholder={field.placeholder}
                      value={form[field.key] || ''}
                      onChange={(e) => setForm(f => ({ ...f, [field.key]: e.target.value }))}
                      className="w-full bg-[var(--surface2)] border border-[var(--border)] rounded-[10px] px-3 py-2.5 text-[var(--text-primary)] text-[14px] outline-none focus:border-[var(--accent)] transition-colors placeholder:text-[var(--text-secondary)] placeholder:opacity-50"
                      required={field.key !== 'description' && field.key !== 'date' && field.key !== 'linked_goal'}
                    />
                  )}
                </div>
              ))}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-[10px] text-[14px] font-semibold mt-1 transition-opacity hover:opacity-90 disabled:opacity-50"
                style={{ background: currentConfig.color, color: currentConfig.textColor }}
              >
                {submitting ? t('saving') + '...' : t('save') + ' →'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
