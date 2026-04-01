import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { TrendingUp, TrendingDown, Wallet, CreditCard, ArrowRight } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import Card from '../components/ui/Card'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

function formatCurrency(amount) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)
}

export default function Dashboard() {
  const { user } = useAuth()
  const [transactions, setTransactions] = useState([])
  const [goals, setGoals] = useState([])
  const [debts, setDebts] = useState([])
  const [savingsRule, setSavingsRule] = useState({ necessities_pct: 50, wants_pct: 30, savings_pct: 20 })
  const [loading, setLoading] = useState(true)

  async function fetchData() {
    setLoading(true)
    try {
      const [txRes, goalRes, debtRes, ruleRes] = await Promise.all([
        supabase.from('transactions').select('*').eq('user_id', user.id).order('date', { ascending: false }),
        supabase.from('savings_goals').select('*').eq('user_id', user.id),
        supabase.from('debts').select('*').eq('user_id', user.id).eq('is_paid', false),
        supabase.from('savings_rule').select('*').eq('user_id', user.id).single(),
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

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (user) fetchData() }, [user])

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

  const lastIncome = transactions.find(t => t.type === 'income')
  const lastIncomeAmount = lastIncome ? Number(lastIncome.amount) : 0

  const totalDebt = debts.reduce((s, d) => s + Number(d.amount), 0)

  const chartData = Array.from({ length: 6 }, (_, i) => {
    const d = new Date()
    d.setMonth(d.getMonth() - (5 - i))
    const m = d.getMonth()
    const y = d.getFullYear()
    const monthTx = transactions.filter(t => {
      const td = new Date(t.date)
      return td.getMonth() === m && td.getFullYear() === y
    })
    return {
      name: d.toLocaleString('default', { month: 'short' }),
      income: monthTx.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0),
      expenses: monthTx.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0),
    }
  })

  if (loading) return <div className="flex items-center justify-center h-64"><LoadingSpinner size="lg" /></div>

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Dashboard</h1>
        <p className="text-[var(--text-secondary)] text-sm mt-1">Welcome back, {user?.email}</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-[var(--text-secondary)] uppercase tracking-wide">Balance</p>
              <p className={`text-2xl font-bold mt-1 ${balance >= 0 ? 'text-green-400' : 'text-red-400'}`}>{formatCurrency(balance)}</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-[var(--surface2)] flex items-center justify-center">
              <Wallet size={20} className="text-[var(--accent)]" />
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-[var(--text-secondary)] uppercase tracking-wide">Monthly Income</p>
              <p className="text-2xl font-bold mt-1 text-green-400">{formatCurrency(monthlyIncome)}</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-green-500/10 flex items-center justify-center">
              <TrendingUp size={20} className="text-green-400" />
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-[var(--text-secondary)] uppercase tracking-wide">Monthly Expenses</p>
              <p className="text-2xl font-bold mt-1 text-red-400">{formatCurrency(monthlyExpenses)}</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-red-500/10 flex items-center justify-center">
              <TrendingDown size={20} className="text-red-400" />
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-[var(--text-secondary)] uppercase tracking-wide">Active Debts</p>
              <p className="text-2xl font-bold mt-1 text-orange-400">{formatCurrency(totalDebt)}</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-orange-500/10 flex items-center justify-center">
              <CreditCard size={20} className="text-orange-400" />
            </div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 50/30/20 Rule */}
        <Card className="lg:col-span-1">
          <h2 className="text-base font-semibold text-[var(--text-primary)] mb-1">50/30/20 Rule</h2>
          <p className="text-xs text-[var(--text-secondary)] mb-4">
            Based on {lastIncomeAmount > 0 ? `last income of ${formatCurrency(lastIncomeAmount)}` : 'no income recorded'}
          </p>
          {lastIncomeAmount > 0 ? (
            <div className="space-y-3">
              {[
                { label: 'Necessities', pct: savingsRule.necessities_pct, color: 'bg-blue-500', amount: lastIncomeAmount * savingsRule.necessities_pct / 100 },
                { label: 'Wants', pct: savingsRule.wants_pct, color: 'bg-purple-500', amount: lastIncomeAmount * savingsRule.wants_pct / 100 },
                { label: 'Savings', pct: savingsRule.savings_pct, color: 'bg-green-500', amount: lastIncomeAmount * savingsRule.savings_pct / 100 },
              ].map(item => (
                <div key={item.label}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-[var(--text-secondary)]">{item.label} ({item.pct}%)</span>
                    <span className="font-medium text-[var(--text-primary)]">{formatCurrency(item.amount)}</span>
                  </div>
                  <div className="h-2 bg-[var(--surface2)] rounded-full overflow-hidden">
                    <div className={`h-full ${item.color} rounded-full transition-all`} style={{ width: `${item.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-6">
              <p className="text-[var(--text-secondary)] text-sm">Add an income transaction to see the 50/30/20 rule breakdown.</p>
              <Link to="/transactions" className="text-[var(--accent)] text-sm hover:underline mt-2 inline-block">Add income →</Link>
            </div>
          )}
        </Card>

        {/* Monthly Chart */}
        <Card className="lg:col-span-2">
          <h2 className="text-base font-semibold text-[var(--text-primary)] mb-4">Last 6 Months</h2>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={chartData} barGap={4}>
              <XAxis dataKey="name" tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={v => `$${v}`} />
              <Tooltip formatter={(v) => formatCurrency(v)} contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-primary)' }} />
              <Bar dataKey="income" fill="#4ade80" radius={[4, 4, 0, 0]} name="Income" />
              <Bar dataKey="expenses" fill="#f87171" radius={[4, 4, 0, 0]} name="Expenses" />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Transactions */}
        <Card>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">Recent Transactions</h2>
            <Link to="/transactions" className="text-sm text-[var(--accent)] hover:underline flex items-center gap-1">View all <ArrowRight size={14} /></Link>
          </div>
          {transactions.slice(0, 5).length === 0 ? (
            <p className="text-center text-[var(--text-secondary)] text-sm py-6">No transactions yet.</p>
          ) : (
            <div className="space-y-2">
              {transactions.slice(0, 5).map(tx => (
                <div key={tx.id} className="flex items-center justify-between py-2 border-b border-[var(--border)] last:border-0">
                  <div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">{tx.category}</p>
                    <p className="text-xs text-[var(--text-secondary)]">{tx.description || tx.date}</p>
                  </div>
                  <span className={`text-sm font-semibold ${tx.type === 'income' ? 'text-green-400' : 'text-red-400'}`}>
                    {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Savings Goals Summary */}
        <Card>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">Savings Goals</h2>
            <Link to="/savings" className="text-sm text-[var(--accent)] hover:underline flex items-center gap-1">View all <ArrowRight size={14} /></Link>
          </div>
          {goals.length === 0 ? (
            <p className="text-center text-[var(--text-secondary)] text-sm py-6">No savings goals yet.</p>
          ) : (
            <div className="space-y-3">
              {goals.slice(0, 3).map(goal => {
                const pct = goal.target_amount > 0 ? Math.min(100, (Number(goal.current_amount) / Number(goal.target_amount)) * 100) : 0
                return (
                  <div key={goal.id}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="font-medium text-[var(--text-primary)]">{goal.name}</span>
                      <span className="text-[var(--text-secondary)]">{formatCurrency(goal.current_amount)} / {formatCurrency(goal.target_amount)}</span>
                    </div>
                    <div className="h-2 bg-[var(--surface2)] rounded-full overflow-hidden">
                      <div className="h-full bg-green-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">{pct.toFixed(1)}% complete</p>
                  </div>
                )
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
