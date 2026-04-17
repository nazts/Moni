import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { useSettings } from '../context/SettingsContext'
import { useTranslation } from 'react-i18next'
import Card from '../components/ui/Card'
import Button from '../components/ui/Button'
import Alert from '../components/ui/Alert'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import { User, Lock, Palette, LogOut, ChevronRight, Mail, ShieldCheck, FileDown, Wallet, BellRing, Trash2, CheckCircle2, Circle } from 'lucide-react'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import Input from '../components/ui/Input'

export default function Settings() {
  const { user, profile, signOut, updateProfile, updatePassword } = useAuth()
  const { formatCurrency, currency } = useSettings()
  const { t } = useTranslation()
  const { theme, toggleTheme } = useTheme()
  const [rule, setRule] = useState({ necessities_pct: 50, wants_pct: 30, savings_pct: 20 })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [alert, setAlert] = useState(null)
  const [ruleError, setRuleError] = useState('')

  // Profile Form
  const [profileForm, setProfileForm] = useState({
    firstName: profile?.first_name || '',
    lastName: profile?.last_name || ''
  })
  const [updatingProfile, setUpdatingProfile] = useState(false)

  // Password Form
  const [passwordForm, setPasswordForm] = useState({
    newPassword: '',
    confirmPassword: ''
  })
  const [updatingPassword, setUpdatingPassword] = useState(false)
  const [recoveringPassword, setRecoveringPassword] = useState(false)
  const budgetRuleComingSoon = true
  const monthlyBudgetsComingSoon = true

  const [monthlyBudgets, setMonthlyBudgets] = useState([])
  const [budgetTransactions, setBudgetTransactions] = useState([])
  const [budgetForm, setBudgetForm] = useState({ category: '', limit_amount: '', month: new Date().toISOString().slice(0, 7) })
  const [savingBudget, setSavingBudget] = useState(false)

  const [paymentReminders, setPaymentReminders] = useState([])
  const year = new Date().getFullYear()

  const budgetCategories = [
    t('cat_food'),
    t('cat_housing'),
    t('cat_transport'),
    t('cat_entertainment'),
    t('cat_health'),
    t('cat_education'),
    t('cat_shopping'),
    t('cat_utilities'),
    t('cat_other')
  ]

  useEffect(() => {
    if (profile) {
      setProfileForm({
        firstName: profile.first_name || '',
        lastName: profile.last_name || ''
      })
    }
  }, [profile])

  async function fetchRule() {
    const monthAgo = new Date()
    monthAgo.setMonth(monthAgo.getMonth() - 12)
    const monthAgoISO = monthAgo.toISOString().split('T')[0]

    const [ruleRes, budgetsRes, remindersRes, txRes] = await Promise.all([
      supabase.from('savings_rule').select('*').eq('user_id', user.id).single(),
      supabase.from('monthly_budgets').select('*').eq('user_id', user.id).order('month_start', { ascending: false }),
      supabase.from('payment_reminders').select('*').eq('user_id', user.id).order('due_date', { ascending: true }),
      supabase
        .from('transactions')
        .select('category, amount, date, type')
        .eq('user_id', user.id)
        .eq('type', 'expense')
        .gte('date', monthAgoISO)
    ])

    const data = ruleRes.data
    if (data) setRule({ necessities_pct: data.necessities_pct, wants_pct: data.wants_pct, savings_pct: data.savings_pct })

    setMonthlyBudgets(budgetsRes.data || [])
    setPaymentReminders(remindersRes.data || [])
    setBudgetTransactions(txRes.data || [])

    setLoading(false)
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (user) fetchRule() }, [user])

  const total = rule.necessities_pct + rule.wants_pct + rule.savings_pct

  const handleUpdateProfile = async (e) => {
    e.preventDefault()
    setUpdatingProfile(true)
    const { error } = await updateProfile({
      first_name: profileForm.firstName,
      last_name: profileForm.lastName,
    })
    if (error) setAlert({ type: 'error', message: error.message })
    else setAlert({ type: 'success', message: t('profile_updated') || 'Perfil actualizado correctamente.' })
    setUpdatingProfile(false)
  }

  const handleUpdatePassword = async (e) => {
    e.preventDefault()
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setAlert({ type: 'error', message: t('passwords_dont_match') || 'Las contraseñas no coinciden.' })
      return
    }
    setUpdatingPassword(true)
    const { error } = await updatePassword(passwordForm.newPassword)
    if (error) setAlert({ type: 'error', message: error.message })
    else {
      setAlert({ type: 'success', message: t('password_updated') || 'Contraseña actualizada correctamente.' })
      setPasswordForm({ newPassword: '', confirmPassword: '' })
    }
    setUpdatingPassword(false)
  }

  const handleRecoverPassword = async () => {
    if (!user?.email) {
      setAlert({ type: 'error', message: t('error') || 'Error' })
      return
    }

    setRecoveringPassword(true)
    const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
      redirectTo: `${window.location.origin}/login`,
    })

    if (error) {
      setAlert({ type: 'error', message: error.message })
    } else {
      setAlert({ type: 'success', message: t('password_recovery_sent') || 'Te enviamos un correo para recuperar tu contraseña.' })
    }
    setRecoveringPassword(false)
  }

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

  const budgetSpentByMonthCategory = budgetTransactions.reduce((acc, tx) => {
    const monthKey = String(tx.date).slice(0, 7)
    const key = `${monthKey}::${tx.category}`
    acc[key] = (acc[key] || 0) + Number(tx.amount || 0)
    return acc
  }, {})

  const handleSaveMonthlyBudget = async (e) => {
    e.preventDefault()
    const category = budgetForm.category
    const limitAmount = Number(budgetForm.limit_amount)
    if (!category || !limitAmount || limitAmount <= 0 || !budgetForm.month) {
      setAlert({ type: 'error', message: t('complete_required_fields') || 'Completa los campos requeridos.' })
      return
    }

    setSavingBudget(true)

    const monthStart = `${budgetForm.month}-01`
    const { data: existing } = await supabase
      .from('monthly_budgets')
      .select('id')
      .eq('user_id', user.id)
      .eq('category', category)
      .eq('month_start', monthStart)
      .maybeSingle()

    let error
    if (existing?.id) {
      ({ error } = await supabase
        .from('monthly_budgets')
        .update({ limit_amount: limitAmount, updated_at: new Date().toISOString() })
        .eq('id', existing.id))
    } else {
      ({ error } = await supabase.from('monthly_budgets').insert({
        user_id: user.id,
        category,
        limit_amount: limitAmount,
        month_start: monthStart
      }))
    }

    if (error) {
      setAlert({ type: 'error', message: error.message })
    } else {
      setAlert({ type: 'success', message: t('monthly_budget_saved') || 'Presupuesto mensual guardado.' })
      setBudgetForm({ category: '', limit_amount: '', month: new Date().toISOString().slice(0, 7) })
      fetchRule()
    }

    setSavingBudget(false)
  }

  const handleDeleteMonthlyBudget = async (id) => {
    const { error } = await supabase.from('monthly_budgets').delete().eq('id', id)
    if (error) setAlert({ type: 'error', message: error.message })
    else {
      setMonthlyBudgets(prev => prev.filter((b) => b.id !== id))
      setAlert({ type: 'success', message: t('monthly_budget_deleted') || 'Presupuesto eliminado.' })
    }
  }

  const handleToggleReminderDone = async (reminder) => {
    const nextDone = !reminder.is_done
    const { error } = await supabase
      .from('payment_reminders')
      .update({ is_done: nextDone, updated_at: new Date().toISOString() })
      .eq('id', reminder.id)

    if (error) {
      setAlert({ type: 'error', message: error.message })
      return
    }

    setPaymentReminders(prev => prev.map((r) => r.id === reminder.id ? { ...r, is_done: nextDone } : r))
  }

  const handleDeleteReminder = async (id) => {
    const { error } = await supabase.from('payment_reminders').delete().eq('id', id)
    if (error) setAlert({ type: 'error', message: error.message })
    else {
      setPaymentReminders(prev => prev.filter((r) => r.id !== id))
      setAlert({ type: 'success', message: t('reminder_deleted') || 'Recordatorio eliminado.' })
    }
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
        .reduce((acc, t) => { 
          const name = t.category || 'other'
          acc[name] = (acc[name] || 0) + Number(t.amount); 
          return acc 
        }, {})
        
      const sortedCats = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1])
      const top5 = sortedCats.slice(0, 5)

      const tOrFallback = (key, fallback) => {
        const translated = t(key);
        return translated === key ? fallback : translated;
      };

      // Translations using t() with fallbacks
      const rMth = tOrFallback('monthly_report', 'Monthly Report')
      const rSum = tOrFallback('summary', 'Summary')
      const rInc = tOrFallback('total_income', 'Total Income')
      const rExp = tOrFallback('total_expenses', 'Total Expenses')
      const rBal = tOrFallback('available_balance', 'Net Balance')
      const rDebt = tOrFallback('total_debt', 'Active Debts')
      const rTop = tOrFallback('top_expenses', 'Top Expenses')

      // Helper to fetch chart img base64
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

      // 1. Pie Chart Configuration (Expenses by Category)
      const pieLabels = top5.map(c => {
         const key = `cat_${c[0].toLowerCase().replace(' ', '_')}`;
         const tr = t(key);
         return tr === key ? c[0] : tr;
      })
      const pieData = top5.map(c => c[1])
      const pieConfig = {
        type: 'outlabeledPie',
        data: {
          labels: pieLabels.length ? pieLabels : ['No Data'],
          datasets: [{ backgroundColor: ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF'], data: pieData.length ? pieData : [1] }]
        },
        options: { plugins: { legend: false } }
      }

      // 2. Bar Chart Configuration (Income vs Expenses)
      const barConfig = {
        type: 'bar',
        data: {
          labels: [rInc, rExp],
          datasets: [{ 
            label: 'Amount', 
            backgroundColor: ['#34C759', '#FF3B30'], 
            data: [income, expenses] 
          }]
        },
        options: { plugins: { legend: false }, scales: { y: { beginAtZero: true } } }
      }

      // Fetch images
      const pieBase64 = await fetchChartBase64(pieConfig)
      const barBase64 = await fetchChartBase64(barConfig)

      const doc = new jsPDF()
      doc.setFontSize(22)
      doc.setTextColor(40, 40, 40)
      doc.text(`Moni - ${rMth}`, 14, 20)
      
      doc.setFontSize(11)
      doc.setTextColor(100)
      doc.text(`${tOrFallback('user', 'User')}: ${user.email}`, 14, 30)
      doc.text(`${tOrFallback('period', 'Period')}: ${now.toLocaleString(t('language') === 'Language' ? 'en' : 'es', { month: 'long', year: 'numeric' })}`, 14, 37)
      doc.text(`${tOrFallback('generated', 'Generated')}: ${now.toLocaleDateString()}`, 14, 44)

      doc.setFontSize(14)
      doc.setTextColor(0)
      doc.text(rSum, 14, 58)
      
      autoTable(doc, {
        startY: 63,
        head: [[rSum, tOrFallback('amount', 'Amount')]],
        body: [
          [rInc, formatCurrency(income)],
          [rExp, formatCurrency(expenses)],
          [rBal, formatCurrency(netBalance)],
          [rDebt, formatCurrency(debts.reduce((s, d) => s + Number(d.amount), 0))],
        ],
        theme: 'grid',
        headStyles: { fillColor: [52, 152, 219] },
      })

      let cursorY = doc.lastAutoTable.finalY + 15

      // Insert charts if fetched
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
            const key = `cat_${cat.toLowerCase().replace(' ', '_')}`;
            const tr = t(key);
            const finalName = tr === key ? cat : tr;
            return [finalName, formatCurrency(amt), expenses > 0 ? `${((amt / expenses) * 100).toFixed(1)}%` : '0%'];
          }),
          theme: 'grid',
          headStyles: { fillColor: [52, 152, 219] },
          didParseCell: (data) => {
            if (data.section === 'body' && data.column.index === 0) {
               const colors = [
                 [255, 99, 132], // #FF6384
                 [54, 162, 235], // #36A2EB
                 [255, 206, 86], // #FFCE56
                 [75, 192, 192], // #4BC0C0
                 [153, 102, 255] // #9966FF
               ];
               data.cell.styles.textColor = colors[data.row.index % colors.length];
               data.cell.styles.fontStyle = 'bold';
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
      setAlert({ type: 'success', message: 'PDF exported successfully!' })
    } catch (e) {
      console.error(e)
      setAlert({ type: 'error', message: 'Failed to export PDF.' })
    }
    setExporting(false)
  }

  if (loading) return <LoadingSpinner />

  return (
    <div className="space-y-6 max-w-2xl px-3 py-4 sm:p-6 pb-28">
      <div>
        <span className="text-[11px] text-[var(--text-secondary)] uppercase tracking-[1.5px]">{t('preferences')}</span>
        <h1 className="page-heading">{t('settings')}</h1>
      </div>

      {alert && <Alert type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      {/* Personal + Security in one window */}
      <Card className="overflow-hidden">
        <div className="flex items-center gap-2.5 mb-5">
          <div className="w-8 h-8 rounded-lg bg-[var(--accent)] flex items-center justify-center text-white">
            <User size={18} />
          </div>
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">{t('personal_info') || 'Información Personal'}</h2>
        </div>
        
        <form onSubmit={handleUpdateProfile} className="space-y-4">
          <div className="flex items-center gap-3 p-3 bg-[var(--surface2)] rounded-xl border border-[var(--border)] mb-2">
            <div className="w-10 h-10 rounded-full bg-[var(--accent)] flex items-center justify-center text-white font-bold text-lg">
              {profile?.first_name?.[0] || user?.email?.[0]?.toUpperCase()}
            </div>
            <div>
              <p className="text-[14px] font-semibold text-[var(--text-primary)]">{profile?.first_name} {profile?.last_name}</p>
              <div className="flex items-center gap-1.5 text-[12px] text-[var(--text-secondary)]">
                <Mail size={12} strokeWidth={1.6} /> {user?.email}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Input 
              label={t('first_name') || 'Nombre'} 
              value={profileForm.firstName} 
              onChange={e => setProfileForm(f => ({...f, firstName: e.target.value}))}
              placeholder="Juan"
            />
            <Input 
              label={t('last_name') || 'Apellido'} 
              value={profileForm.lastName} 
              onChange={e => setProfileForm(f => ({...f, lastName: e.target.value}))}
              placeholder="Pérez"
            />
          </div>
          <Button type="submit" loading={updatingProfile} className="w-full sm:w-auto">
            {t('save_changes') || 'Guardar cambios'}
          </Button>
        </form>

        <div className="mt-6 pt-5 border-t border-[var(--border)]">
          <div className="flex items-center gap-2.5 mb-5">
            <div className="w-8 h-8 rounded-lg bg-[#6495ed] flex items-center justify-center text-white">
              <Lock size={18} />
            </div>
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">{t('security') || 'Seguridad'}</h2>
          </div>

          <form onSubmit={handleUpdatePassword} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Input 
                label={t('new_password') || 'Nueva Contraseña'} 
                type="password"
                value={passwordForm.newPassword} 
                onChange={e => setPasswordForm(f => ({...f, newPassword: e.target.value}))}
                placeholder="••••••••"
              />
              <Input 
                label={t('confirm_password') || 'Confirmar Contraseña'} 
                type="password"
                value={passwordForm.confirmPassword} 
                onChange={e => setPasswordForm(f => ({...f, confirmPassword: e.target.value}))}
                placeholder="••••••••"
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <Button type="submit" loading={updatingPassword} variant="secondary" className="w-full sm:w-auto whitespace-nowrap">
                <ShieldCheck size={16} strokeWidth={1.6} className="mr-2" /> {t('update_password') || 'Actualizar Contraseña'}
              </Button>
              <Button type="button" onClick={handleRecoverPassword} loading={recoveringPassword} variant="ghost" className="w-full sm:w-auto whitespace-nowrap">
                <Mail size={16} strokeWidth={1.6} className="mr-2" /> {t('recover_password') || 'Recuperar contraseña'}
              </Button>
            </div>
          </form>
          <p className="text-[11px] text-[var(--text-secondary)] mt-2">
            {t('recover_password_hint') || 'Te enviaremos un correo para restablecer tu contraseña en Supabase.'}
          </p>
        </div>
      </Card>

      {/* Account Settings Redesign */}
      <Card className="p-0 overflow-hidden">
        <div className="p-5 border-b border-[var(--border)]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#f0b429] flex items-center justify-center text-white">
              <Palette size={18} />
            </div>
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">{t('app_preferences') || 'Preferencias de la App'}</h2>
          </div>
        </div>

        <div className="divide-y divide-[var(--border)]">
          {/* Theme Toggle */}
          <button 
            onClick={toggleTheme}
            className="w-full flex items-center justify-between p-5 hover:bg-[var(--surface2)] transition-colors group"
          >
            <div className="flex items-center gap-4 text-left">
              <div className="w-10 h-10 rounded-xl bg-[var(--surface2)] group-hover:bg-[var(--surface)] flex items-center justify-center text-[var(--text-secondary)] transition-colors">
                <Palette size={20} />
              </div>
              <div>
                <p className="text-[14px] font-medium text-[var(--text-primary)]">{t('theme') || 'Tema'}</p>
                <p className="text-[12px] text-[var(--text-secondary)] capitalize">{theme === 'dark' ? t('dark_mode') || 'Oscuro' : t('light_mode') || 'Claro'}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[12px] font-medium text-[var(--accent)] px-2.5 py-1 rounded-full bg-[var(--surface2)] border border-[var(--border)]">
                {t('switch_theme') || 'Cambiar'}
              </span>
              <ChevronRight size={16} className="text-[var(--text-secondary)]" />
            </div>
          </button>

          {/* Sign Out */}
          <button 
            onClick={signOut}
            className="w-full flex items-center justify-between p-5 hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors group"
          >
            <div className="flex items-center gap-4 text-left">
              <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/30 group-hover:bg-red-100 dark:group-hover:bg-red-900/40 flex items-center justify-center text-red-500 transition-colors">
                <LogOut size={20} />
              </div>
              <div>
                <p className="text-[14px] font-medium text-red-500">{t('sign_out') || 'Cerrar Sesión'}</p>
                <p className="text-[12px] text-[var(--text-secondary)]">{t('logout_description') || 'Salir de tu cuenta de forma segura'}</p>
              </div>
            </div>
            <ChevronRight size={16} className="text-[var(--text-secondary)]" />
          </button>
        </div>
      </Card>

      <Card className="relative overflow-hidden">
        {budgetRuleComingSoon && (
          <div className="absolute top-3 right-3 z-10 px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-[0.8px] bg-[var(--accent)] text-white shadow-sm">
            Proximamente
          </div>
        )}
        {budgetRuleComingSoon && (
          <div
            className="absolute inset-0 z-[9] pointer-events-auto backdrop-blur-[3px]"
            style={{ background: 'var(--surface)', opacity: 0.58 }}
          />
        )}
        <div className={budgetRuleComingSoon ? 'pointer-events-none select-none blur-[7px] opacity-25' : ''}>
        <div className="flex items-center gap-2.5 mb-5">
          <div className="w-8 h-8 rounded-lg bg-[var(--accent)] flex items-center justify-center text-white">
            <span className="text-[13px] font-bold">50</span>
          </div>
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">{t('budget_rule') || 'Regla 50/30/20'}</h2>
        </div>
        <p className="text-xs text-[var(--text-secondary)] mb-4">{t('rule_description') || 'Distribución de ingresos según la regla 50/30/20.'}</p>
        <div className="space-y-4">
          {[
            { key: 'necessities_pct', label: t('necessities') || 'Necesidades', color: 'bg-blue-500' },
            { key: 'wants_pct', label: t('wants') || 'Deseos', color: 'bg-purple-500' },
            { key: 'savings_pct', label: t('savings') || 'Ahorro', color: 'bg-green-500' },
          ].map(({ key, label, color }) => (
            <div key={key} className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className={`w-2.5 h-2.5 rounded-full ${color}`} />
                  <label className="text-[13px] text-[var(--text-secondary)]">{label}</label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    disabled={budgetRuleComingSoon}
                    className="w-16 px-2 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface2)] text-[var(--text-primary)] text-[13px] font-semibold text-center outline-none focus:border-[var(--accent)]"
                    value={rule[key]}
                    onChange={e => setRule(r => ({...r, [key]: Number(e.target.value)}))}
                  />
                  <span className="text-[13px] text-[var(--text-secondary)]">%</span>
                </div>
              </div>
              <div className="h-1.5 bg-[var(--surface2)] rounded-full overflow-hidden">
                <div className={`h-full ${color} rounded-full transition-all duration-300`} style={{ width: `${Math.min(100, rule[key])}%` }} />
              </div>
            </div>
          ))}
        </div>
        <div className={`mt-4 p-3 rounded-xl text-center text-[13px] font-medium transition-colors ${total === 100 ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>
          {t('total')}: {total}% {total !== 100 && `(${t('must_be_100') || 'debe sumar 100%'})`}
        </div>
        {ruleError && <p className="text-xs text-red-500 mt-2 text-center">{ruleError}</p>}
        <Button className="mt-5 w-full" onClick={handleSaveRule} loading={saving} disabled={budgetRuleComingSoon || total !== 100}>
          {t('save_preferences') || 'Guardar Preferencias'}
        </Button>
        </div>
      </Card>

      <Card className="relative overflow-hidden">
        {monthlyBudgetsComingSoon && (
          <div className="absolute top-3 right-3 z-10 px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-[0.8px] bg-[var(--accent)] text-white shadow-sm">
            Proximamente
          </div>
        )}
        {monthlyBudgetsComingSoon && (
          <div
            className="absolute inset-0 z-[9] pointer-events-auto backdrop-blur-[3px]"
            style={{ background: 'var(--surface)', opacity: 0.58 }}
          />
        )}
        <div className={monthlyBudgetsComingSoon ? 'pointer-events-none select-none blur-[7px] opacity-25' : ''}>
        <div className="flex items-center gap-2.5 mb-5">
          <div className="w-8 h-8 rounded-lg bg-[#34c759] flex items-center justify-center text-white">
            <Wallet size={18} strokeWidth={1.6} />
          </div>
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">{t('monthly_budgets') || 'Presupuestos mensuales'}</h2>
        </div>

        <form onSubmit={handleSaveMonthlyBudget} className="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-4">
          <div className="sm:col-span-2">
            <label className="text-[11px] text-[var(--text-secondary)] uppercase tracking-[1px] mb-1.5 block">{t('category')}</label>
            <select
              className="action-input w-full px-3.5 py-2.5 text-[14px] outline-none"
              value={budgetForm.category}
              disabled={monthlyBudgetsComingSoon}
              onChange={(e) => setBudgetForm((prev) => ({ ...prev, category: e.target.value }))}
            >
              <option value="">{t('select_category')}</option>
              {budgetCategories.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <Input
            label={t('budget_limit') || 'Limite'}
            type="number"
            min="0.01"
            step="0.01"
            placeholder="0.00"
            value={budgetForm.limit_amount}
            disabled={monthlyBudgetsComingSoon}
            onChange={(e) => setBudgetForm((prev) => ({ ...prev, limit_amount: e.target.value }))}
          />

          <Input
            label={t('month') || 'Mes'}
            type="month"
            value={budgetForm.month}
            disabled={monthlyBudgetsComingSoon}
            onChange={(e) => setBudgetForm((prev) => ({ ...prev, month: e.target.value }))}
          />

          <div className="sm:col-span-4">
            <Button type="submit" className="w-full sm:w-auto" loading={savingBudget} disabled={monthlyBudgetsComingSoon}>
              {t('save_monthly_budget') || 'Guardar presupuesto'}
            </Button>
          </div>
        </form>

        {monthlyBudgets.length === 0 ? (
          <p className="text-[13px] text-[var(--text-secondary)]">{t('no_monthly_budgets') || 'No hay presupuestos configurados.'}</p>
        ) : (
          <div className="space-y-2">
            {monthlyBudgets.map((budget) => {
              const monthKey = String(budget.month_start || '').slice(0, 7)
              const spent = Number(budgetSpentByMonthCategory[`${monthKey}::${budget.category}`] || 0)
              const limit = Number(budget.limit_amount || 0)
              const progress = limit > 0 ? Math.min((spent / limit) * 100, 100) : 0
              const isExceeded = spent > limit

              return (
                <div key={budget.id} className="p-3 rounded-[12px] border border-[var(--border)] bg-[var(--surface2)]">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[14px] font-semibold text-[var(--text-primary)]">{budget.category}</p>
                      <p className="text-[12px] text-[var(--text-secondary)]">{monthKey}</p>
                    </div>
                    <button onClick={() => handleDeleteMonthlyBudget(budget.id)} className="text-[var(--text-secondary)] hover:text-[var(--red)] transition-colors p-1" type="button">
                      <Trash2 size={15} strokeWidth={1.6} />
                    </button>
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[12px]">
                    <span className="text-[var(--text-secondary)]">{t('spent') || 'Gastado'}: {formatCurrency(spent)}</span>
                    <span className={isExceeded ? 'text-[var(--red)] font-semibold' : 'text-[var(--text-primary)]'}>{t('budget_limit') || 'Limite'}: {formatCurrency(limit)}</span>
                  </div>

                  <div className="h-2 rounded-full bg-[var(--surface)] border border-[var(--border)] overflow-hidden mt-2">
                    <div className={`h-full rounded-full transition-all duration-300 ${isExceeded ? 'bg-[var(--red)]' : 'bg-[var(--green)]'}`} style={{ width: `${progress}%` }} />
                  </div>

                  {isExceeded && (
                    <p className="text-[11px] text-[var(--red)] mt-2">{t('budget_exceeded') || 'Superaste el limite mensual de esta categoria.'}</p>
                  )}
                </div>
              )
            })}
          </div>
        )}
        </div>
      </Card>

      <Card>
        <div className="flex items-center gap-2.5 mb-5">
          <div className="w-8 h-8 rounded-lg bg-[#f59e0b] flex items-center justify-center text-white">
            <BellRing size={18} strokeWidth={1.6} />
          </div>
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">{t('payment_reminders') || 'Recordatorios de pago'}</h2>
        </div>
        <div className="mb-4 p-3 rounded-[12px] border border-[var(--border)] bg-[var(--surface2)]">
          <p className="text-[13px] text-[var(--text-secondary)]">
            {t('cutoff_registration_moved') || 'Los recordatorios de pago ahora se gestionan desde Cuentas.'}
          </p>
          <Link to="/accounts" className="inline-flex mt-3">
            <Button type="button" variant="secondary" className="w-full sm:w-auto">
              {t('go_to_accounts') || 'Ir a Cuentas'}
            </Button>
          </Link>
        </div>

        {paymentReminders.length === 0 ? (
          <p className="text-[13px] text-[var(--text-secondary)]">{t('no_payment_reminders') || 'No hay recordatorios activos.'}</p>
        ) : (
          <div className="space-y-2">
            {paymentReminders.map((reminder) => {
              const dueDate = new Date(`${reminder.due_date}T00:00:00`)
              const notifyDate = new Date(dueDate)
              notifyDate.setDate(notifyDate.getDate() - Number(reminder.remind_days_before || 0))
              const isDueSoon = new Date() >= notifyDate && !reminder.is_done

              return (
                <div key={reminder.id} className={`p-3 rounded-[12px] border ${isDueSoon ? 'border-[var(--accent)]' : 'border-[var(--border)]'} bg-[var(--surface2)]`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className={`text-[14px] font-semibold ${reminder.is_done ? 'line-through text-[var(--text-secondary)]' : 'text-[var(--text-primary)]'}`}>{reminder.title}</p>
                      <p className="text-[12px] text-[var(--text-secondary)]">{reminder.kind === 'credit_card' ? (t('credit_card_cutoff') || 'Corte de tarjeta') : (t('debt_due_person') || 'Deuda con persona')} · {new Date(reminder.due_date).toLocaleDateString()}</p>
                      {reminder.notes && <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">{reminder.notes}</p>}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button type="button" onClick={() => handleToggleReminderDone(reminder)} className="text-[var(--text-secondary)] hover:text-[var(--green)] transition-colors p-1">
                          {reminder.is_done ? <CheckCircle2 size={16} strokeWidth={1.6} /> : <Circle size={16} strokeWidth={1.6} />}
                      </button>
                      <button type="button" onClick={() => handleDeleteReminder(reminder.id)} className="text-[var(--text-secondary)] hover:text-[var(--red)] transition-colors p-1">
                          <Trash2 size={15} strokeWidth={1.6} />
                      </button>
                    </div>
                  </div>

                  {isDueSoon && (
                    <p className="text-[11px] text-[var(--accent)] mt-2">{t('due_soon') || 'Recordatorio activo: pago proximo.'}</p>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </Card>

      <Card>
        <div className="flex items-center gap-2.5 mb-5">
          <div className="w-8 h-8 rounded-lg bg-[var(--text-secondary)] flex items-center justify-center text-white">
            <FileDown size={18} />
          </div>
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">{t('reports') || 'Reportes'}</h2>
        </div>
        <p className="text-[13px] text-[var(--text-secondary)] mb-5">
          {t('export_description') || 'Descarga un informe detallado en PDF con el resumen de tus finanzas del mes actual.'}
        </p>
        <Button onClick={handleExportPDF} loading={exporting} variant="secondary" className="w-full">
          <FileDown size={16} className="mr-2" /> {t('export_pdf_button') || 'Exportar Reporte Mensual'}
        </Button>
      </Card>

      <div className="sm:hidden pt-2 pb-3">
        <p className="text-center text-[11px] text-[var(--text-secondary)] opacity-80">
          {`© ${year} Nazt. Todos los derechos reservados.`}
        </p>
      </div>
    </div>
  )
}
