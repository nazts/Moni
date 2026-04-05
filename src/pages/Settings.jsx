import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { useSettings } from '../context/SettingsContext'
import { useTranslation } from 'react-i18next'
import Card from '../components/ui/Card'
import Button from '../components/ui/Button'
import Alert from '../components/ui/Alert'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'

export default function Settings() {
  const { user, signOut } = useAuth()
  const { formatCurrency } = useSettings()
  const { t } = useTranslation()
  const { theme, toggleTheme } = useTheme()
  const [rule, setRule] = useState({ necessities_pct: 50, wants_pct: 30, savings_pct: 20 })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [alert, setAlert] = useState(null)
  const [ruleError, setRuleError] = useState('')

  async function fetchRule() {
    const { data } = await supabase.from('savings_rule').select('*').eq('user_id', user.id).single()
    if (data) setRule({ necessities_pct: data.necessities_pct, wants_pct: data.wants_pct, savings_pct: data.savings_pct })
    setLoading(false)
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (user) fetchRule() }, [user])

  const total = rule.necessities_pct + rule.wants_pct + rule.savings_pct

  const handleSaveRule = async () => {
    if (total !== 100) { setRuleError('Percentages must sum to 100%'); return }
    setRuleError('')
    setSaving(true)
    const { data: existing } = await supabase.from('savings_rule').select('id').eq('user_id', user.id).single()
    let error
    if (existing) {
      ({ error } = await supabase.from('savings_rule').update({ ...rule, updated_at: new Date().toISOString() }).eq('user_id', user.id))
    } else {
      ({ error } = await supabase.from('savings_rule').insert({ ...rule, user_id: user.id }))
    }
    if (error) setAlert({ type: 'error', message: error.message })
    else setAlert({ type: 'success', message: 'Settings saved!' })
    setSaving(false)
  }

  const handleExportPDF = async () => {
    setExporting(true)
    try {
      const now = new Date()
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0]
      const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0]

      const [txRes, debtRes] = await Promise.all([
        supabase.from('transactions').select('*').eq('user_id', user.id).gte('date', monthStart).lte('date', monthEnd),
        supabase.from('debts').select('*').eq('user_id', user.id).eq('is_paid', false),
      ])

      const transactions = txRes.data || []
      const debts = debtRes.data || []

      const income = transactions.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0)
      const expenses = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0)
      const netBalance = income - expenses

      const categoryTotals = transactions
        .filter(t => t.type === 'expense')
        .reduce((acc, t) => { acc[t.category] = (acc[t.category] || 0) + Number(t.amount); return acc }, {})
      const top5 = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]).slice(0, 5)

      const doc = new jsPDF()
      doc.setFontSize(20)
      doc.text('Moni - Monthly Report', 14, 20)
      doc.setFontSize(11)
      doc.setTextColor(100)
      doc.text(`User: ${user.email}`, 14, 30)
      doc.text(`Period: ${now.toLocaleString('default', { month: 'long', year: 'numeric' })}`, 14, 37)
      doc.text(`Generated: ${now.toLocaleDateString()}`, 14, 44)

      doc.setFontSize(14)
      doc.setTextColor(0)
      doc.text('Summary', 14, 58)
      autoTable(doc, {
        startY: 63,
        head: [['Metric', 'Amount']],
        body: [
          ['Total Income', formatCurrency(income)],
          ['Total Expenses', formatCurrency(expenses)],
          ['Net Balance', formatCurrency(netBalance)],
          ['Active Debts', formatCurrency(debts.reduce((s, d) => s + Number(d.amount), 0))],
        ],
        theme: 'grid',
        headStyles: { fillColor: [68, 68, 68] },
      })

      if (top5.length > 0) {
        doc.text('Top Expense Categories', 14, doc.lastAutoTable.finalY + 15)
        autoTable(doc, {
          startY: doc.lastAutoTable.finalY + 20,
          head: [['Category', 'Amount', '% of Expenses']],
          body: top5.map(([cat, amt]) => [cat, formatCurrency(amt), expenses > 0 ? `${((amt / expenses) * 100).toFixed(1)}%` : '0%']),
          theme: 'grid',
          headStyles: { fillColor: [68, 68, 68] },
        })
      }

      if (debts.length > 0) {
        doc.text('Active Debts', 14, doc.lastAutoTable.finalY + 15)
        autoTable(doc, {
          startY: doc.lastAutoTable.finalY + 20,
          head: [['Creditor', 'Amount', 'Due Date', 'Description']],
          body: debts.map(d => [d.creditor, formatCurrency(d.amount), d.due_date || '-', d.description || '-']),
          theme: 'grid',
          headStyles: { fillColor: [68, 68, 68] },
        })
      }

      doc.save(`moni-report-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}.pdf`)
      setAlert({ type: 'success', message: 'PDF exported successfully!' })
    } catch (e) {
      console.error(e)
      setAlert({ type: 'error', message: 'Failed to export PDF.' })
    }
    setExporting(false)
  }

  if (loading) return <LoadingSpinner />

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="text-2xl font-bold text-[var(--text-primary)]">Settings</h1>

      {alert && <Alert type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      <Card>
        <h2 className="text-base font-semibold text-[var(--text-primary)] mb-1">Account</h2>
        <p className="text-sm text-[var(--text-secondary)] mb-4">{user?.email}</p>
        <div className="flex items-center justify-between py-3 border-t border-[var(--border)]">
          <div>
            <p className="text-sm font-medium text-[var(--text-primary)]">Theme</p>
            <p className="text-xs text-[var(--text-secondary)]">Currently: {theme}</p>
          </div>
          <Button variant="secondary" size="sm" onClick={toggleTheme}>
            Switch to {theme === 'dark' ? 'Light' : 'Dark'}
          </Button>
        </div>
        <div className="flex items-center justify-between py-3 border-t border-[var(--border)]">
          <p className="text-sm font-medium text-[var(--text-primary)]">Sign Out</p>
          <Button variant="danger" size="sm" onClick={signOut}>Sign Out</Button>
        </div>
      </Card>

      <Card>
        <h2 className="text-base font-semibold text-[var(--text-primary)] mb-1">50/30/20 Rule Preferences</h2>
        <p className="text-xs text-[var(--text-secondary)] mb-4">Customize how your income is distributed. Must sum to 100%.</p>
        <div className="space-y-3">
          {[
            { key: 'necessities_pct', label: 'Necessities', color: 'bg-blue-500' },
            { key: 'wants_pct', label: 'Wants', color: 'bg-purple-500' },
            { key: 'savings_pct', label: 'Savings', color: 'bg-green-500' },
          ].map(({ key, label, color }) => (
            <div key={key} className="flex items-center gap-4">
              <div className={`w-3 h-3 rounded-full flex-shrink-0 ${color}`} />
              <label className="text-sm text-[var(--text-secondary)] w-28">{label}</label>
              <input
                type="number"
                min="0"
                max="100"
                className="w-20 px-2 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] text-sm"
                value={rule[key]}
                onChange={e => setRule(r => ({...r, [key]: Number(e.target.value)}))}
              />
              <span className="text-sm text-[var(--text-secondary)]">%</span>
              <div className="flex-1 h-2 bg-[var(--surface2)] rounded-full overflow-hidden">
                <div className={`h-full ${color} rounded-full transition-all`} style={{ width: `${Math.min(100, rule[key])}%` }} />
              </div>
            </div>
          ))}
        </div>
        <div className={`mt-3 text-sm font-medium ${total === 100 ? 'text-green-400' : 'text-red-400'}`}>
          Total: {total}% {total !== 100 && '(must be 100%)'}
        </div>
        {ruleError && <p className="text-xs text-red-500 mt-1">{ruleError}</p>}
        <Button className="mt-4" onClick={handleSaveRule} loading={saving} disabled={total !== 100}>
          Save Preferences
        </Button>
      </Card>

      <Card>
        <h2 className="text-base font-semibold text-[var(--text-primary)] mb-1">Export Report</h2>
        <p className="text-sm text-[var(--text-secondary)] mb-4">
          Download a PDF report for the current month including income, expenses, and debt summary.
        </p>
        <Button onClick={handleExportPDF} loading={exporting} variant="secondary">
          Export Monthly PDF
        </Button>
      </Card>
    </div>
  )
}
