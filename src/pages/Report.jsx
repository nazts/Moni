import { useEffect, useState } from 'react'
import { FileDown, TrendingUp, TrendingDown, DollarSign, AlertCircle, RefreshCw } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../context/SettingsContext'
import { useTranslation } from 'react-i18next'
import { useTheme } from '../context/ThemeContext'
import Card from '../components/ui/Card'
import Button from '../components/ui/Button'
import Alert from '../components/ui/Alert'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import {
  PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
} from 'recharts'

const COLORS = ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF']

export default function Report() {
  const { user } = useAuth()
  const { formatCurrency, convertFromUSD, currency, language } = useSettings()
  const { t } = useTranslation()
  const { theme } = useTheme()

  const [transactions, setTransactions] = useState([])
  const [debts, setDebts] = useState([])
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [alert, setAlert] = useState(null)

  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0]
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0]

  async function fetchData() {
    setLoading(true)
    const [txRes, debtRes] = await Promise.all([
      supabase.from('transactions').select('*').eq('user_id', user.id).gte('date', monthStart).lte('date', monthEnd),
      supabase.from('debts').select('*').eq('user_id', user.id).eq('is_paid', false),
    ])
    setTransactions(txRes.data || [])
    setDebts(debtRes.data || [])
    setLoading(false)
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (user) fetchData() }, [user])

  const formatLocal = (val) => new Intl.NumberFormat(language === 'es' ? 'es-419' : 'en-US', {
    style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 0
  }).format(val)

  const income = transactions.filter(t => t.type === 'income').reduce((s, t) => s + convertFromUSD(Number(t.amount)), 0)
  const expenses = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + convertFromUSD(Number(t.amount)), 0)
  const net = income - expenses
  const totalDebt = debts.reduce((s, d) => s + convertFromUSD(Number(d.amount)), 0)

  const categoryTotals = transactions
    .filter(t => t.type === 'expense')
    .reduce((acc, t) => {
      const name = t.category || 'other'
      acc[name] = (acc[name] || 0) + convertFromUSD(Number(t.amount))
      return acc
    }, {})
  const sortedCats = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1])
  const top5 = sortedCats.slice(0, 5)

  const pieData = top5.map(([name, value]) => ({
    name: (() => { const k = `cat_${name.toLowerCase().replace(' ', '_')}`; const tr = t(k); return tr === k ? name : tr })(),
    value,
  }))

  const tooltipStyle = {
    background: 'var(--surface)', border: '1px solid var(--border)',
    borderRadius: '8px', color: 'var(--text-primary)'
  }

  const tOrFallback = (key, fallback) => { const tr = t(key); return tr === key ? fallback : tr }

  const handleExportPDF = async () => {
    setExporting(true)
    try {
      const rMth = tOrFallback('monthly_report', 'Monthly Report')
      const rSum = tOrFallback('summary', 'Summary')
      const rInc = tOrFallback('total_income', 'Total Income')
      const rExp = tOrFallback('total_expenses', 'Total Expenses')
      const rBal = tOrFallback('available_balance', 'Net Balance')
      const rDebt = tOrFallback('total_debt', 'Active Debts')
      const rTop = tOrFallback('top_expenses', 'Top Expenses')

      const fetchChartBase64 = async (config) => {
        try {
          const url = `https://quickchart.io/chart?bkg=white&w=500&h=300&c=${encodeURIComponent(JSON.stringify(config))}`
          const res = await fetch(url)
          const blob = await res.blob()
          return new Promise(resolve => {
            const reader = new FileReader()
            reader.onloadend = () => resolve(reader.result)
            reader.readAsDataURL(blob)
          })
        } catch { return null }
      }

      const rawIncome = transactions.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0)
      const rawExpenses = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0)

      const pieConfig = {
        type: 'outlabeledPie',
        data: {
          labels: top5.map(c => { const k = `cat_${c[0].toLowerCase().replace(' ', '_')}`; const tr = t(k); return tr === k ? c[0] : tr }),
          datasets: [{ backgroundColor: COLORS, data: top5.map(c => c[1]) }]
        },
        options: { plugins: { legend: false } }
      }
      const barConfig = {
        type: 'bar',
        data: {
          labels: [rInc, rExp],
          datasets: [{ label: 'Amount', backgroundColor: ['#34C759', '#FF3B30'], data: [rawIncome, rawExpenses] }]
        },
        options: { plugins: { legend: false }, scales: { y: { beginAtZero: true } } }
      }

      const pieBase64 = await fetchChartBase64(pieConfig)
      const barBase64 = await fetchChartBase64(barConfig)

      const doc = new jsPDF()
      doc.setFontSize(22); doc.setTextColor(40, 40, 40)
      doc.text(`Moni - ${rMth}`, 14, 20)
      doc.setFontSize(11); doc.setTextColor(100)
      doc.text(`${tOrFallback('user', 'User')}: ${user.email}`, 14, 30)
      doc.text(`${tOrFallback('period', 'Period')}: ${now.toLocaleString(language === 'es' ? 'es-ES' : 'en-US', { month: 'long', year: 'numeric' })}`, 14, 37)
      doc.text(`${tOrFallback('generated', 'Generated')}: ${now.toLocaleDateString()}`, 14, 44)

      doc.setFontSize(14); doc.setTextColor(0)
      doc.text(rSum, 14, 58)
      autoTable(doc, {
        startY: 63,
        head: [[rSum, tOrFallback('amount', 'Amount')]],
        body: [
          [rInc, formatCurrency(rawIncome)],
          [rExp, formatCurrency(rawExpenses)],
          [rBal, formatCurrency(rawIncome - rawExpenses)],
          [rDebt, formatCurrency(debts.reduce((s, d) => s + Number(d.amount), 0))],
        ],
        theme: 'grid',
        headStyles: { fillColor: [52, 152, 219] },
      })

      let cursorY = doc.lastAutoTable.finalY + 15
      if (pieBase64 && barBase64) {
        doc.text(rTop + ' (Pie)', 14, cursorY)
        doc.text(rInc + ' vs ' + rExp, 110, cursorY)
        cursorY += 5
        doc.addImage(pieBase64, 'PNG', 14, cursorY, 80, 48)
        doc.addImage(barBase64, 'PNG', 110, cursorY, 80, 48)
        cursorY += 60
      }

      if (top5.length > 0) {
        if (cursorY > 230) { doc.addPage(); cursorY = 20 }
        doc.text(rTop, 14, cursorY)
        autoTable(doc, {
          startY: cursorY + 5,
          head: [[rTop, tOrFallback('amount', 'Amount'), '%']],
          body: top5.map(([cat, amt]) => {
            const k = `cat_${cat.toLowerCase().replace(' ', '_')}`; const tr = t(k)
            return [tr === k ? cat : tr, formatCurrency(amt / (exchangeRate || 1)), rawExpenses > 0 ? `${((amt / rawExpenses) * 100).toFixed(1)}%` : '0%']
          }),
          theme: 'grid',
          headStyles: { fillColor: [52, 152, 219] },
          didParseCell: (data) => {
            if (data.section === 'body' && data.column.index === 0) {
              data.cell.styles.textColor = COLORS[data.row.index % COLORS.length].match(/\w\w/g).map(x => parseInt(x, 16))
              data.cell.styles.fontStyle = 'bold'
            }
          }
        })
        cursorY = doc.lastAutoTable.finalY + 15
      }

      if (debts.length > 0) {
        if (cursorY > 230) { doc.addPage(); cursorY = 20 }
        doc.text(rDebt, 14, cursorY)
        autoTable(doc, {
          startY: cursorY + 5,
          head: [[tOrFallback('creditor', 'Creditor'), tOrFallback('amount', 'Amount'), tOrFallback('due_date', 'Due Date')]],
          body: debts.map(d => [d.creditor, formatCurrency(d.amount), d.due_date || '-']),
          theme: 'grid',
          headStyles: { fillColor: [231, 76, 60] },
        })
      }

      doc.save(`moni-report-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}.pdf`)
      setAlert({ type: 'success', message: tOrFallback('pdf_exported', 'PDF exported successfully!') })
    } catch (e) {
      console.error(e)
      setAlert({ type: 'error', message: 'Failed to export PDF.' })
    }
    setExporting(false)
  }

  const monthLabel = now.toLocaleString(language === 'es' ? 'es-419' : 'en-US', { month: 'long', year: 'numeric' })

  const summaryCards = [
    { label: tOrFallback('total_income', 'Ingresos'), value: income, color: 'var(--green)', icon: <TrendingUp size={18} />, bg: 'rgba(52,199,89,0.1)' },
    { label: tOrFallback('total_expenses', 'Gastos'), value: expenses, color: 'var(--red)', icon: <TrendingDown size={18} />, bg: 'rgba(255,59,48,0.1)' },
    { label: tOrFallback('available_balance', 'Balance'), value: net, color: net >= 0 ? 'var(--green)' : 'var(--red)', icon: <DollarSign size={18} />, bg: 'rgba(0,122,255,0.1)' },
    { label: tOrFallback('total_debt', 'Deudas Activas'), value: totalDebt, color: 'var(--blue)', icon: <AlertCircle size={18} />, bg: 'rgba(100,149,237,0.1)' },
  ]

  return (
    <div className="space-y-6 px-3 py-4 sm:p-6 pb-28">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4">
        <div>
          <span className="text-[11px] text-[var(--text-secondary)] uppercase tracking-[1.5px]">
            {language === 'es' ? 'Finanzas' : 'Finance'}
          </span>
          <h1 className="page-heading">
            {tOrFallback('monthly_report', 'Reporte Mensual')}
          </h1>
          <p className="text-[13px] text-[var(--text-secondary)] mt-1 capitalize">{monthLabel}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={fetchData} disabled={loading}>
            <RefreshCw size={14} className={`mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            {language === 'es' ? 'Actualizar' : 'Refresh'}
          </Button>
          <Button size="sm" onClick={handleExportPDF} loading={exporting}>
            <FileDown size={14} className="mr-1.5" />
            {language === 'es' ? 'Exportar PDF' : 'Export PDF'}
          </Button>
        </div>
      </div>

      {alert && <Alert type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      {loading ? (
        <div className="flex items-center justify-center h-64"><LoadingSpinner size="lg" /></div>
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {summaryCards.map(card => (
              <Card key={card.label} className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-[var(--text-secondary)] uppercase tracking-wide">{card.label}</span>
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: card.bg, color: card.color }}>
                    {card.icon}
                  </div>
                </div>
                <p className="text-[20px] font-bold tracking-tight" style={{ color: card.color }}>{formatLocal(card.value)}</p>
              </Card>
            ))}
          </div>

          {transactions.length === 0 ? (
            <Card className="text-center py-16">
              <p className="text-[var(--text-secondary)]">{language === 'es' ? 'Sin transacciones este mes.' : 'No transactions this month.'}</p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Pie Chart */}
              <Card>
                <h2 className="section-heading mb-4">{tOrFallback('top_expenses', 'Gastos por Categoría')}</h2>
                {pieData.length === 0 ? (
                  <p className="text-center text-[var(--text-secondary)] py-12">{language === 'es' ? 'Sin gastos aún.' : 'No expense data.'}</p>
                ) : (
                  <ResponsiveContainer width="100%" height={280}>
                    <PieChart>
                      <Pie data={pieData} cx="50%" cy="50%" innerRadius={55} outerRadius={95} paddingAngle={3} dataKey="value">
                        {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                      <Tooltip formatter={(v) => formatLocal(v)} contentStyle={tooltipStyle} />
                      <Legend formatter={(value) => <span style={{ color: 'var(--text-secondary)', fontSize: '12px' }}>{value}</span>} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </Card>

              {/* Bar Chart */}
              <Card>
                <h2 className="section-heading mb-4">{tOrFallback('total_income', 'Ingresos')} vs {tOrFallback('total_expenses', 'Gastos')}</h2>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={[{ name: monthLabel, income, expenses }]} barGap={8}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="name" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis width={85} tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={formatLocal} />
                    <Tooltip formatter={(v) => formatLocal(v)} contentStyle={tooltipStyle} />
                    <Legend formatter={(value) => <span style={{ color: 'var(--text-secondary)', fontSize: '12px' }}>{value === 'income' ? tOrFallback('total_income','Income') : tOrFallback('total_expenses','Expenses')}</span>} />
                    <Bar dataKey="income" fill="#4ade80" radius={[6, 6, 0, 0]} name="income" />
                    <Bar dataKey="expenses" fill="#f87171" radius={[6, 6, 0, 0]} name="expenses" />
                  </BarChart>
                </ResponsiveContainer>
              </Card>
            </div>
          )}

          {/* Category Breakdown Table */}
          {top5.length > 0 && (
            <Card>
              <h2 className="section-heading mb-4">{tOrFallback('top_expenses', 'Desglose de Gastos')}</h2>
              <div className="divide-y divide-[var(--border)]">
                {top5.map(([cat, amt], i) => {
                  const k = `cat_${cat.toLowerCase().replace(' ', '_')}`
                  const name = (() => { const tr = t(k); return tr === k ? cat : tr })()
                  const pct = expenses > 0 ? ((amt / expenses) * 100).toFixed(1) : 0
                  return (
                    <div key={cat} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
                      <span className="flex-1 text-[13px] font-medium text-[var(--text-primary)]">{name}</span>
                      <div className="flex-1 h-1.5 bg-[var(--surface2)] rounded-full overflow-hidden mx-2">
                        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: COLORS[i % COLORS.length] }} />
                      </div>
                      <span className="text-[12px] text-[var(--text-secondary)] w-10 text-right">{pct}%</span>
                      <span className="text-[13px] font-semibold text-[var(--text-primary)] w-24 text-right">{formatLocal(amt)}</span>
                    </div>
                  )
                })}
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  )
}
