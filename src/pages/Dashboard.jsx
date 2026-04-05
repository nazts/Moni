import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { TrendingUp, TrendingDown, Target, Lock, ArrowRight, Plus } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../context/SettingsContext'
import { useTranslation } from 'react-i18next'
import Card from '../components/ui/Card'
import Modal from '../components/ui/Modal'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Alert from '../components/ui/Alert'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Investment', 'Gift', 'Other']
const EXPENSE_CATEGORIES = ['Food', 'Housing', 'Transport', 'Entertainment', 'Health', 'Education', 'Shopping', 'Utilities', 'Debt Payment', 'Savings', 'Other']

export default function Dashboard() {
  const { user, profile } = useAuth()
  const { formatCurrency, convertToUSD } = useSettings()
  const { t } = useTranslation()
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

  async function fetchData() {
    setLoading(true)
    try {
      const [txRes, goalRes, debtRes, ruleRes] = await Promise.all([
        supabase.from('transactions').select('*').eq('user_id', user.id).order('date', { ascending: false }),
        supabase.from('savings_goals').select('*').eq('user_id', user.id),
        supabase.from('debts').select('*').eq('user_id', user.id).eq('is_paid', false),
        supabase.from('savings_rule').select('*').eq('user_id', user.id).maybeSingle(),
      ])
      if (txRes.data) setTransactions(txRes.data)
      if (goalRes.data) setGoals(goalRes.data)
      if (debtRes.data) setDebts(debtRes.data)
      if (ruleRes.data) setSavingsRule(ruleRes.data)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { if (user) fetchData() }, [user])

  // Quick action submit handlers
  const handleQuickSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    let error = null

    if (showModal === 'income' || showModal === 'expense') {
      const dbAmount = convertToUSD(Number(form.amount))
      const res = await supabase.from('transactions').insert({
        user_id: user.id,
        type: showModal,
        amount: dbAmount,
        category: selectedCat || (showModal === 'income' ? 'Salary' : 'Food'),
        description: form.description || '',
        date: form.date || new Date().toISOString().split('T')[0],
      })
      error = res.error
      if (!error && showModal === 'income' && form.linked_goal) {
        const goal = goals.find(g => g.id === form.linked_goal)
        if (goal) {
          const newAmount = Number(goal.current_amount) + dbAmount
          await supabase.from('savings_goals').update({ current_amount: newAmount }).eq('id', goal.id)
        }
      }
    } else if (showModal === 'goal') {
      const res = await supabase.from('savings_goals').insert({
        user_id: user.id,
        name: form.name,
        target_amount: convertToUSD(Number(form.target_amount)),
        description: selectedCat || '',
        current_amount: 0,
      })
      error = res.error
    } else if (showModal === 'debt') {
      const res = await supabase.from('debts').insert({
        user_id: user.id,
        creditor: form.creditor,
        amount: convertToUSD(Number(form.amount)),
        description: selectedCat || '',
        is_paid: false,
      })
      error = res.error
    }

    if (error) {
      setAlert({ type: 'error', message: error.message })
    } else {
      setAlert({ type: 'success', message: t('saved_successfully') })
      setShowModal(null)
      setForm({})
      setSelectedCat('')
      fetchData()
    }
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

  const categoryIcons = {
    Salary: '💼', Freelance: '💻', Investment: '📈', Gift: '🎁',
    Food: '🛒', Housing: '🏠', Transport: '🚗', Entertainment: '🎬',
    Health: '💊', Education: '📚', Shopping: '🛍️', Utilities: '⚡',
    'Debt Payment': '💳', Savings: '🎯', Other: '📦',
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
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-7 pt-6">
        <h1 className="text-[22px] font-semibold text-[var(--text-primary)] tracking-tight">
          {greetingText}, {userName} 👋
        </h1>
        <p className="text-[13px] text-[var(--text-secondary)] mt-0.5 capitalize">{dateStr}</p>
      </div>

      {alert && <div className="px-7 mt-4"><Alert type={alert.type} message={alert.message} onClose={() => setAlert(null)} /></div>}

      {/* Quick Actions */}
      <div className="px-7 mt-6">
        <div className="text-[11px] text-[var(--text-secondary)] uppercase tracking-[1.2px] mb-3.5">{t('quick_actions')}</div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { type: 'income', label: `+ ${t('income')}`, desc: t('record_income'), borderColor: 'rgba(52,199,89,0.3)', hoverBg: 'hover:bg-[rgba(52,199,89,0.08)]', iconBg: 'bg-[rgba(52,199,89,0.15)]', iconColor: '#34c759', icon: <TrendingUp size={18} /> },
            { type: 'expense', label: `- ${t('expense')}`, desc: t('record_expense'), borderColor: 'rgba(255,69,58,0.3)', hoverBg: 'hover:bg-[rgba(255,69,58,0.08)]', iconBg: 'bg-[rgba(255,69,58,0.15)]', iconColor: '#ff453a', icon: <TrendingDown size={18} /> },
            { type: 'goal', label: t('goal'), desc: t('create_savings_goal'), borderColor: 'rgba(240,180,41,0.3)', hoverBg: 'hover:bg-[rgba(240,180,41,0.08)]', iconBg: 'bg-[rgba(240,180,41,0.15)]', iconColor: '#f0b429', icon: <Target size={18} /> },
            { type: 'debt', label: t('debt'), desc: t('record_debt'), borderColor: 'rgba(100,149,237,0.3)', hoverBg: 'hover:bg-[rgba(100,149,237,0.08)]', iconBg: 'bg-[rgba(100,149,237,0.15)]', iconColor: '#6495ed', icon: <Lock size={18} /> },
          ].map(qa => (
            <button
              key={qa.type}
              onClick={() => { setShowModal(qa.type); setForm({ date: new Date().toISOString().split('T')[0] }); setSelectedCat('') }}
              className={`bg-[rgba(255,255,255,0.04)] border rounded-[14px] p-4 text-left transition-all duration-150 ${qa.hoverBg} hover:-translate-y-0.5 flex flex-col gap-2.5`}
              style={{ borderColor: qa.borderColor }}
            >
              <div className={`w-9 h-9 rounded-[10px] ${qa.iconBg} flex items-center justify-center`} style={{ color: qa.iconColor }}>
                {qa.icon}
              </div>
              <div>
                <div className="text-[13px] font-medium text-[rgba(255,255,255,0.8)]">{qa.label}</div>
                <div className="text-[11px] text-[rgba(255,255,255,0.3)] leading-relaxed">{qa.desc}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Balance Strip */}
      <div className="mx-7 mt-5 bg-[rgba(240,180,41,0.07)] border border-[rgba(240,180,41,0.2)] rounded-[14px] px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] text-[rgba(255,255,255,0.35)] uppercase tracking-[1px] mb-1">{t('available_balance')}</div>
          <div className={`text-[24px] font-bold tracking-tight ${balance >= 0 ? 'text-[var(--accent)]' : 'text-[var(--red)]'}`}>
            {formatCurrency(balance)}
          </div>
        </div>
        <div className="flex items-center gap-5">
          <div className="w-px h-8 bg-[rgba(255,255,255,0.08)] hidden sm:block" />
          <div className="text-right">
            <div className="text-[10px] text-[rgba(255,255,255,0.3)] mb-0.5">{t('monthly_income')} · {now.toLocaleString(t('language') === 'Language' ? 'en' : 'es', { month: 'short' })}</div>
            <div className="text-[14px] font-semibold text-[var(--green)]">+{formatCurrency(monthlyIncome)}</div>
          </div>
          <div className="w-px h-8 bg-[rgba(255,255,255,0.08)]" />
          <div className="text-right">
            <div className="text-[10px] text-[rgba(255,255,255,0.3)] mb-0.5">{t('monthly_expenses')} · {now.toLocaleString(t('language') === 'Language' ? 'en' : 'es', { month: 'short' })}</div>
            <div className="text-[14px] font-semibold text-[var(--red)]">-{formatCurrency(monthlyExpenses)}</div>
          </div>
          <div className="w-px h-8 bg-[rgba(255,255,255,0.08)]" />
          <div className="text-right">
            <div className="text-[10px] text-[rgba(255,255,255,0.3)] mb-0.5">{t('total_debt')}</div>
            <div className="text-[14px] font-semibold text-[var(--blue)]">{formatCurrency(totalDebt)}</div>
          </div>
        </div>
      </div>

      {/* Tu Presupuesto (Regla de Vida) */}
      {profile?.financial_profile && profile.financial_profile.income_amount > 0 && savingsRule && (
        <div className="mx-7 mt-5 p-5 bg-[rgba(255,255,255,0.03)] border border-[rgba(255,255,255,0.08)] rounded-[16px]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-2">
            <div className="text-[12px] text-[var(--text-secondary)] uppercase tracking-[1px] font-medium">Asignación de Tu Sueldo (Regla 50/30/20)</div>
            <div className="text-[11px] bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] px-2.5 py-1 rounded-full text-[rgba(255,255,255,0.6)]">
              Base: {formatCurrency(profile.financial_profile.income_amount)} / {profile.financial_profile.payment_frequency}
            </div>
          </div>
          
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            <div className="bg-gradient-to-br from-red-500/10 to-red-500/5 border border-red-500/20 rounded-[12px] p-3 flex flex-col justify-between">
              <div className="text-[9px] sm:text-[10px] text-red-300/80 font-medium uppercase mb-1">Necesidades ({savingsRule.necessities_pct}%)</div>
              <div className="text-sm sm:text-lg font-bold text-red-400 break-words">{formatCurrency(profile.financial_profile.income_amount * (savingsRule.necessities_pct / 100))}</div>
            </div>
            <div className="bg-gradient-to-br from-yellow-500/10 to-yellow-500/5 border border-yellow-500/20 rounded-[12px] p-3 flex flex-col justify-between">
              <div className="text-[9px] sm:text-[10px] text-yellow-300/80 font-medium uppercase mb-1">Deseos ({savingsRule.wants_pct}%)</div>
              <div className="text-sm sm:text-lg font-bold text-yellow-400 break-words">{formatCurrency(profile.financial_profile.income_amount * (savingsRule.wants_pct / 100))}</div>
            </div>
            <div className="bg-gradient-to-br from-green-500/10 to-green-500/5 border border-green-500/20 rounded-[12px] p-3 flex flex-col justify-between relative overflow-hidden">
              <div className="absolute top-0 right-0 p-2"><Target size={14} className="text-green-500/20" /></div>
              <div className="text-[9px] sm:text-[10px] text-green-300/80 font-medium uppercase mb-1">Ahorro ({savingsRule.savings_pct}%)</div>
              <div className="text-sm sm:text-lg font-bold text-green-400 break-words">{formatCurrency(profile.financial_profile.income_amount * (savingsRule.savings_pct / 100))}</div>
            </div>
          </div>
        </div>
      )}

      {/* Recent Activity */}
      <div className="px-7 mt-5 flex-1 pb-6">
        <div className="flex items-center justify-between mb-3.5">
          <div className="text-[11px] text-[var(--text-secondary)] uppercase tracking-[1.2px]">{t('recent_activity')}</div>
          <Link to="/transactions" className="text-[12px] text-[var(--accent)] hover:underline">{t('view_all')}</Link>
        </div>
        {transactions.length === 0 ? (
          <div className="bg-[rgba(255,255,255,0.03)] border border-[rgba(255,255,255,0.07)] rounded-[12px] p-8 text-center">
            <p className="text-[rgba(255,255,255,0.4)] text-[13px]">{t('no_transactions_yet')}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {transactions.slice(0, 5).map(tx => (
              <div key={tx.id} className="flex items-center gap-3 px-3.5 py-3 bg-[rgba(255,255,255,0.03)] border border-[rgba(255,255,255,0.07)] rounded-[12px] hover:bg-[rgba(255,255,255,0.06)] transition-colors cursor-pointer">
                <div 
                  className="w-9 h-9 rounded-[10px] flex items-center justify-center text-[15px] flex-shrink-0"
                  style={{ background: tx.type === 'income' ? 'rgba(52,199,89,0.12)' : 'rgba(255,69,58,0.1)' }}
                >
                  {categoryIcons[tx.category] || '📦'}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] text-[rgba(255,255,255,0.85)] font-medium truncate">{tx.description || t(tx.category.toLowerCase().replace(' ', '_'))}</div>
                  <div className="text-[11px] text-[rgba(255,255,255,0.3)] mt-0.5">
                    {tx.type === 'income' ? t('income') : t('expense')} · {t(tx.category.toLowerCase().replace(' ', '_'))}
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <div className={`text-[14px] font-semibold ${tx.type === 'income' ? 'text-[var(--green)]' : 'text-[var(--red)]'}`}>
                    {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
                  </div>
                  <div className="text-[11px] text-[rgba(255,255,255,0.25)] mt-0.5">
                    {new Date(tx.date).toLocaleDateString(t('language') === 'Language' ? 'en' : 'es', { day: 'numeric', month: 'short' })}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quick Action Modal */}
      {showModal && currentConfig && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowModal(null)} />
          <div className="relative bg-[#161922] border border-[rgba(255,255,255,0.12)] rounded-[18px] p-6 w-full max-w-[340px]">
            <div className="flex items-center justify-between mb-5">
              <span className="text-[16px] font-semibold" style={{ color: currentConfig.color }}>{currentConfig.title}</span>
              <button onClick={() => setShowModal(null)} className="w-7 h-7 rounded-full bg-[rgba(255,255,255,0.08)] flex items-center justify-center text-[rgba(255,255,255,0.5)] text-[14px] hover:bg-[rgba(255,255,255,0.12)] transition-colors">✕</button>
            </div>
            <form onSubmit={handleQuickSubmit}>
              {/* Category pills */}
              <div className="mb-4">
                <label className="text-[11px] text-[rgba(255,255,255,0.4)] uppercase tracking-[0.8px] mb-2 block">{t('category')}</label>
                <div className="flex flex-wrap gap-1.5">
                  {currentConfig.cats.map((cat, i) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCat(cat)}
                      className={`px-2.5 py-1.5 rounded-full text-[11px] border transition-all ${
                        (selectedCat === cat || (!selectedCat && i === 0))
                          ? 'border-[rgba(52,199,89,0.4)] bg-[rgba(52,199,89,0.15)] text-[#34c759]'
                          : 'border-[rgba(255,255,255,0.12)] text-[rgba(255,255,255,0.5)] hover:border-[rgba(255,255,255,0.25)]'
                      }`}
                      style={
                        (selectedCat === cat || (!selectedCat && i === 0))
                          ? { borderColor: `${currentConfig.color}60`, background: `${currentConfig.color}20`, color: currentConfig.color }
                          : {}
                      }
                    >
                      {cat === 'Debt Payment' ? 'Pago Deuda' : t(cat.toLowerCase())}
                    </button>
                  ))}
                </div>
              </div>

              {/* Fields */}
              {currentConfig.fields.map(field => (
                <div key={field.key} className="mb-3.5">
                  <label className="text-[11px] text-[rgba(255,255,255,0.4)] uppercase tracking-[0.8px] mb-1.5 block">{field.label}</label>
                  {field.type === 'select' ? (
                    <select
                      value={form[field.key] || ''}
                      onChange={(e) => setForm(f => ({ ...f, [field.key]: e.target.value }))}
                      className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.12)] rounded-[10px] px-3 py-2.5 text-white text-[14px] outline-none focus:border-[rgba(240,180,41,0.5)] transition-colors"
                    >
                      {field.options.map(opt => <option key={opt.value} value={opt.value} className="bg-[#161922]">{opt.label}</option>)}
                    </select>
                  ) : (
                    <input
                      type={field.type}
                      placeholder={field.placeholder}
                      value={form[field.key] || ''}
                      onChange={(e) => setForm(f => ({ ...f, [field.key]: e.target.value }))}
                      className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.12)] rounded-[10px] px-3 py-2.5 text-white text-[14px] outline-none focus:border-[rgba(240,180,41,0.5)] transition-colors placeholder:text-[rgba(255,255,255,0.2)]"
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
