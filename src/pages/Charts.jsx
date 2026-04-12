import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../context/SettingsContext'
import { useTranslation } from 'react-i18next'
import Card from '../components/ui/Card'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import {
  PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  LineChart, Line,
} from 'recharts'

const COLORS = ['#6366f1', '#8b5cf6', '#ec4899', '#f43f5e', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#06b6d4', '#3b82f6', '#a855f7']

export default function Charts() {
  const { user } = useAuth()
  const { convertFromUSD, currency, language } = useSettings()
  const { t } = useTranslation()
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)

  async function fetchData() {
    setLoading(true)
    const { data } = await supabase.from('transactions').select('*').eq('user_id', user.id)
    if (data) setTransactions(data)
    setLoading(false)
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (user) fetchData() }, [user])

  const formatLocal = (val) => new Intl.NumberFormat(language === 'es' ? 'es-419' : 'en-US', {
    style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 0
  }).format(val)

  const expensesByCategory = transactions
    .filter(t => t.type === 'expense')
    .reduce((acc, t) => {
      acc[t.category] = (acc[t.category] || 0) + convertFromUSD(Number(t.amount))
      return acc
    }, {})
  const pieData = Object.entries(expensesByCategory).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)

  const monthlyData = Array.from({ length: 6 }, (_, i) => {
    const d = new Date()
    d.setMonth(d.getMonth() - (5 - i))
    const m = d.getMonth()
    const y = d.getFullYear()
    const monthTx = transactions.filter(t => {
      const td = new Date(t.date)
      return td.getMonth() === m && td.getFullYear() === y
    })
    return {
      name: d.toLocaleString('default', { month: 'short', year: '2-digit' }),
      income: monthTx.filter(t => t.type === 'income').reduce((s, t) => s + convertFromUSD(Number(t.amount)), 0),
      expenses: monthTx.filter(t => t.type === 'expense').reduce((s, t) => s + convertFromUSD(Number(t.amount)), 0),
    }
  })

  const sortedTx = [...transactions].sort((a, b) => new Date(a.date) - new Date(b.date))
  let balance = 0
  const balanceTrend = sortedTx.map(t => {
    balance += t.type === 'income' ? convertFromUSD(Number(t.amount)) : -convertFromUSD(Number(t.amount))
    return { date: new Date(t.date).toLocaleDateString(), balance }
  })

  const tooltipStyle = { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text-primary)' }

  if (loading) return <div className="flex items-center justify-center h-64"><LoadingSpinner size="lg" /></div>

  return (
    <div className="space-y-6 px-3 py-4 sm:p-6 pb-28">
      <div>
        <span className="text-[11px] text-[var(--text-secondary)] uppercase tracking-[1.5px]">{t('analytics')}</span>
        <h1 className="page-heading">{t('charts')}</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <h2 className="text-base font-semibold text-[var(--text-primary)] mb-4">Expenses by Category</h2>
          {pieData.length === 0 ? (
            <p className="text-center text-[var(--text-secondary)] py-12">No expense data yet.</p>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={3} dataKey="value">
                  {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(v) => formatLocal(v)} contentStyle={tooltipStyle} />
                <Legend formatter={(value) => <span style={{ color: 'var(--text-secondary)', fontSize: '12px' }}>{value}</span>} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card>
          <h2 className="text-base font-semibold text-[var(--text-primary)] mb-4">Income vs Expenses (6 months)</h2>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={monthlyData} barGap={4}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="name" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis width={85} tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={formatLocal} />
              <Tooltip formatter={(v) => formatLocal(v)} contentStyle={tooltipStyle} />
              <Legend formatter={(value) => <span style={{ color: 'var(--text-secondary)', fontSize: '12px' }}>{value}</span>} />
              <Bar dataKey="income" fill="#4ade80" radius={[4, 4, 0, 0]} name="Income" />
              <Bar dataKey="expenses" fill="#f87171" radius={[4, 4, 0, 0]} name="Expenses" />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <Card>
        <h2 className="text-base font-semibold text-[var(--text-primary)] mb-4">Balance Trend</h2>
        {balanceTrend.length === 0 ? (
          <p className="text-center text-[var(--text-secondary)] py-12">No transaction data yet.</p>
        ) : (
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={balanceTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="date" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis width={85} tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={formatLocal} />
              <Tooltip formatter={(v) => formatLocal(v)} contentStyle={tooltipStyle} />
              <Line type="monotone" dataKey="balance" stroke="#6366f1" strokeWidth={2} dot={false} name="Balance" />
            </LineChart>
          </ResponsiveContainer>
        )}
      </Card>
    </div>
  )
}
