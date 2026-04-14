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
import { User, Lock, Palette, LogOut, ChevronRight, Mail, ShieldCheck, FileDown } from 'lucide-react'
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

  useEffect(() => {
    if (profile) {
      setProfileForm({
        firstName: profile.first_name || '',
        lastName: profile.last_name || ''
      })
    }
  }, [profile])

  async function fetchRule() {
    const { data } = await supabase.from('savings_rule').select('*').eq('user_id', user.id).single()
    if (data) setRule({ necessities_pct: data.necessities_pct, wants_pct: data.wants_pct, savings_pct: data.savings_pct })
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
      updated_at: new Date().toISOString()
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
                <Mail size={12} /> {user?.email}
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
                <ShieldCheck size={16} className="mr-2" /> {t('update_password') || 'Actualizar Contraseña'}
              </Button>
              <Button type="button" onClick={handleRecoverPassword} loading={recoveringPassword} variant="ghost" className="w-full sm:w-auto whitespace-nowrap">
                <Mail size={16} className="mr-2" /> {t('recover_password') || 'Recuperar contraseña'}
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
    </div>
  )
}
