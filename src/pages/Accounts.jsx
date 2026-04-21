import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Trash2, Wallet, CreditCard, WifiOff, BellRing, CalendarDays, ChevronLeft, ChevronRight, Repeat, Landmark, CircleDollarSign } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../context/SettingsContext'
import { useOfflineQueue } from '../context/OfflineQueueContext'
import { readRecentTransactionsCache, writeRecentTransactionsCache } from '../lib/offlineCache'
import { syncAndroidReminderNotifications } from '../lib/systemNotifications'
import { useTranslation } from 'react-i18next'
import Card from '../components/ui/Card'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Modal from '../components/ui/Modal'
import Alert from '../components/ui/Alert'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import { useConfirm } from '../components/ui/ConfirmModal'

const defaultForm = {
  name: '',
  type: 'debit',
  initial_balance: '',
  credit_limit: '',
  currency_code: 'DOP',
  color: '#34c759',
}

const ACCOUNT_CURRENCY_OPTIONS = ['DOP', 'USD', 'EUR', 'MXN', 'COP', 'GBP']

export default function Accounts() {
  const { user } = useAuth()
  const { formatCurrency } = useSettings()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { mutate, isOnline, getOfflineTableData } = useOfflineQueue()
  const [accounts, setAccounts] = useState([])
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState(defaultForm)
  const [submitting, setSubmitting] = useState(false)
  const [alert, setAlert] = useState(null)
  const [errors, setErrors] = useState({})
  const [paymentReminders, setPaymentReminders] = useState([])
  const [savingReminder, setSavingReminder] = useState(false)
  const [reminderForm, setReminderForm] = useState({
    title: '',
    kind: 'payment',
    account_id: '',
    due_date: new Date().toISOString().split('T')[0],
    remind_days_before: 7,
    notes: '',
  })
  const [calendarMonth, setCalendarMonth] = useState(new Date())
  const [selectedDay, setSelectedDay] = useState(new Date().toISOString().split('T')[0])
  const [showReminderModal, setShowReminderModal] = useState(false)
  const { confirmModal, requestConfirm } = useConfirm()

  const ACCOUNTS_CACHE_KEY = `accounts_${user?.id}`
  const REMINDERS_CACHE_KEY = `payment_reminders_${user?.id}`

  const persistAccounts = (next) => {
    setAccounts(next)
    localStorage.setItem(ACCOUNTS_CACHE_KEY, JSON.stringify(next))
  }

  const persistReminders = (next) => {
    setPaymentReminders(next)
    localStorage.setItem(REMINDERS_CACHE_KEY, JSON.stringify(next))
  }

  const normalizeAmount = (value) => {
    const n = Number(value)
    if (!Number.isFinite(n)) return 0
    return n
  }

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

  async function fetchData() {
    const cachedAccounts = localStorage.getItem(ACCOUNTS_CACHE_KEY)
    const cachedTx = readRecentTransactionsCache(user?.id)
    const cachedReminders = localStorage.getItem(REMINDERS_CACHE_KEY)

    if (cachedAccounts) {
      try { setAccounts(JSON.parse(cachedAccounts)) } catch (_e) { /* ignore invalid cache */ }
    }
    if (cachedTx.length > 0) {
      setTransactions(cachedTx)
    }
    if (cachedReminders) {
      try { setPaymentReminders(JSON.parse(cachedReminders)) } catch (_e) { /* ignore invalid cache */ }
    }

    if (!cachedAccounts && user?.id) {
      const offlineAccounts = getOfflineTableData('accounts', user.id)
      if (offlineAccounts.length > 0) setAccounts(offlineAccounts)
    }
    if (cachedTx.length === 0 && user?.id) {
      const offlineTx = getOfflineTableData('transactions', user.id)
      if (offlineTx.length > 0) setTransactions(offlineTx)
    }
    if (!cachedReminders && user?.id) {
      const offlineReminders = getOfflineTableData('payment_reminders', user.id)
      if (offlineReminders.length > 0) setPaymentReminders(offlineReminders)
    }

    setLoading(!cachedAccounts)

    if (!isOnline) {
      setLoading(false)
      return
    }

    try {
      const [accountsRes, txRes, remindersRes] = await Promise.all([
        supabase.from('accounts').select('*').eq('user_id', user.id).order('created_at', { ascending: true }),
        supabase.from('transactions').select('*').eq('user_id', user.id).order('date', { ascending: false }),
        supabase.from('payment_reminders').select('*').eq('user_id', user.id).order('due_date', { ascending: true }),
      ])

      if (accountsRes.data) {
        setAccounts(accountsRes.data)
        localStorage.setItem(ACCOUNTS_CACHE_KEY, JSON.stringify(accountsRes.data))
      }
      if (txRes.data) {
        setTransactions(txRes.data)
        writeRecentTransactionsCache(user.id, txRes.data)
      }
      if (remindersRes.data) {
        setPaymentReminders(remindersRes.data)
        localStorage.setItem(REMINDERS_CACHE_KEY, JSON.stringify(remindersRes.data))
      }
      if (accountsRes.data) {
        const firstCreditAccount = accountsRes.data.find((a) => a.type === 'credit')
        if (firstCreditAccount) {
          setReminderForm((prev) => ({ ...prev, account_id: prev.account_id || firstCreditAccount.id }))
        }
      }
      if (txRes.error) console.error(txRes.error)
      if (accountsRes.error) console.error(accountsRes.error)
      if (remindersRes.error) console.error(remindersRes.error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (user) fetchData()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isOnline])

  useEffect(() => {
    if (reminderForm.kind === 'subscription') {
      setReminderForm((prev) => ({ ...prev, remind_days_before: 7 }))
    }
  }, [reminderForm.kind])

  useEffect(() => {
    if (!user?.id || paymentReminders.length === 0) return
    syncAndroidReminderNotifications(paymentReminders)
  }, [user?.id, paymentReminders])

  useEffect(() => {
    setReminderForm((prev) => ({ ...prev, due_date: selectedDay }))
  }, [selectedDay])

  const accountsWithBalance = useMemo(() => {
    return accounts.map((account) => {
      const accountTx = transactions.filter((tx) => tx.account_id === account.id)
      const incomes = accountTx.filter((tx) => tx.type === 'income').reduce((sum, tx) => sum + Number(tx.amount || 0), 0)
      const expenses = accountTx.filter((tx) => tx.type === 'expense').reduce((sum, tx) => sum + Number(tx.amount || 0), 0)
      const base = Number(account.initial_balance || 0)
      const balance = base + incomes - expenses

      return {
        ...account,
        balance,
        usedCredit: account.type === 'credit' ? Math.max(0, -balance) : 0,
      }
    })
  }, [accounts, transactions])

  const totalBalance = useMemo(() => {
    return accountsWithBalance.reduce((sum, account) => sum + Number(account.balance || 0), 0)
  }, [accountsWithBalance])

  const creditAccounts = useMemo(() => {
    return accounts.filter((account) => account.type === 'credit')
  }, [accounts])

  const remindersByDate = useMemo(() => {
    return paymentReminders.reduce((acc, reminder) => {
      const key = String(reminder.due_date || '')
      if (!key) return acc
      if (!acc[key]) acc[key] = []
      acc[key].push(reminder)
      return acc
    }, {})
  }, [paymentReminders])

  const selectedDateReminders = remindersByDate[selectedDay] || []

  const calendarMeta = useMemo(() => {
    const year = calendarMonth.getFullYear()
    const month = calendarMonth.getMonth()
    const firstWeekDay = new Date(year, month, 1).getDay()
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const daySlots = []

    for (let i = 0; i < firstWeekDay; i += 1) daySlots.push(null)
    for (let day = 1; day <= daysInMonth; day += 1) {
      const date = new Date(year, month, day)
      const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
      daySlots.push({ day, iso })
    }

    return {
      label: new Intl.DateTimeFormat(t('language') === 'Language' ? 'en-US' : 'es-ES', { month: 'long', year: 'numeric' }).format(new Date(year, month, 1)),
      daySlots,
    }
  }, [calendarMonth, t])

  const validate = () => {
    const nextErrors = {}
    if (!form.name.trim()) nextErrors.name = t('account_name_required') || 'El nombre es requerido'
    if (form.type === 'credit' && form.credit_limit && Number(form.credit_limit) < 0) {
      nextErrors.credit_limit = t('enter_valid_amount')
    }
    if (form.initial_balance && Number(form.initial_balance) < 0 && form.type === 'debit') {
      nextErrors.initial_balance = t('enter_valid_amount')
    }
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleAddAccount = async (e) => {
    e.preventDefault()
    if (!validate()) return
    setSubmitting(true)

    const payload = {
      user_id: user.id,
      name: form.name.trim(),
      type: form.type,
      initial_balance: normalizeAmount(form.initial_balance),
      credit_limit: form.type === 'credit' ? normalizeAmount(form.credit_limit) : 0,
      currency_code: form.currency_code || 'DOP',
      color: form.color || '#34c759',
      is_active: true,
    }

    const { offline, localId } = await mutate('accounts', 'insert', payload)

    if (offline) {
      const localRecord = {
        ...payload,
        id: localId,
        _local: true,
        created_at: new Date().toISOString(),
      }
      persistAccounts([...accounts, localRecord])
      setAlert({ type: 'warning', message: t('saved_offline') || 'Guardado localmente. Se sincronizara luego.' })
    } else {
      setAlert({ type: 'success', message: t('account_created') || 'Cuenta creada' })
      fetchData()
    }

    setShowModal(false)
    setForm(defaultForm)
    setSubmitting(false)
  }

  const handleDeleteAccount = async (account) => {
    const hasMovements = transactions.some((tx) => tx.account_id === account.id)
    if (hasMovements) {
      setAlert({
        type: 'warning',
        message: t('account_has_transactions') || 'Esta cuenta ya tiene movimientos y no se puede eliminar.',
      })
      return
    }

    const ok = await requestConfirm(t('delete_account_confirm') || 'Eliminar esta cuenta?')
    if (!ok) return

    if (account._local) {
      persistAccounts(accounts.filter((a) => a.id !== account.id))
      return
    }

    const { offline } = await mutate('accounts', 'delete', null, { column: 'id', value: account.id })

    persistAccounts(accounts.filter((a) => a.id !== account.id))
    setAlert({
      type: offline ? 'warning' : 'success',
      message: offline ? (t('deleted_offline') || 'Eliminado localmente.') : (t('account_deleted') || 'Cuenta eliminada'),
    })
  }

  const handleOpenAccountTransactions = (accountId) => {
    navigate('/transactions', { state: { accountId } })
  }

  const handleSaveReminder = async (e) => {
    e.preventDefault()
    if (!reminderForm.title.trim() || !reminderForm.due_date || !reminderForm.kind) {
      setAlert({ type: 'error', message: t('complete_required_fields') || 'Completa los campos requeridos.' })
      return
    }

    if (reminderForm.kind === 'credit_card' && !reminderForm.account_id) {
      setAlert({ type: 'error', message: t('select_account') || 'Seleccionar cuenta' })
      return
    }

    setSavingReminder(true)

    const selectedAccount = creditAccounts.find((account) => account.id === reminderForm.account_id)

    const payload = {
      user_id: user.id,
      title: reminderForm.title.trim(),
      kind: reminderForm.kind,
      due_date: reminderForm.due_date,
      remind_days_before: Number(reminderForm.kind === 'subscription' ? 7 : (reminderForm.remind_days_before || 7)),
      notes: reminderForm.notes.trim() || null,
      is_done: false,
    }

    if (selectedAccount) {
      payload.notes = [payload.notes, `[ACCOUNT_ID] ${selectedAccount.id}`].filter(Boolean).join(' | ')
    }

    const { offline, localId } = await mutate('payment_reminders', 'insert', payload)

    if (offline) {
      const next = [{ ...payload, id: localId, _local: true, created_at: new Date().toISOString() }, ...paymentReminders]
      persistReminders(next)
      setAlert({ type: 'warning', message: t('saved_offline') || 'Guardado localmente. Se sincronizara luego.' })
    } else {
      setAlert({ type: 'success', message: t('reminder_saved') || 'Recordatorio guardado.' })
      fetchData()
    }

    setReminderForm({
      title: '',
      kind: 'payment',
      account_id: reminderForm.kind === 'credit_card' ? reminderForm.account_id : '',
      due_date: selectedDay,
      remind_days_before: 7,
      notes: '',
    })
    setShowReminderModal(false)
    setSavingReminder(false)
  }

  const handlePrevMonth = () => {
    setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
  }

  const handleNextMonth = () => {
    setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
  }

  const openReminderModalForDate = (isoDate) => {
    setSelectedDay(isoDate)
    setReminderForm((prev) => ({ ...prev, due_date: isoDate }))
    setShowReminderModal(true)
  }

  const getReminderTypeMeta = (kind) => {
    if (kind === 'subscription') return { icon: <Repeat size={14} strokeWidth={1.6} />, label: t('subscription') || 'Suscripcion' }
    if (kind === 'credit_card') return { icon: <Landmark size={14} strokeWidth={1.6} />, label: t('credit_card_cutoff') || 'Corte de tarjeta' }
    return { icon: <CircleDollarSign size={14} strokeWidth={1.6} />, label: t('payment') || 'Pago' }
  }

  const handleDeleteReminder = async (reminderId) => {
    const ok = await requestConfirm(t('delete_reminder_confirm') || 'Eliminar este recordatorio?')
    if (!ok) return

    const reminder = paymentReminders.find((item) => item.id === reminderId)
    if (reminder?._local) {
      persistReminders(paymentReminders.filter((item) => item.id !== reminderId))
      return
    }

    const { offline } = await mutate('payment_reminders', 'delete', null, { column: 'id', value: reminderId })
    persistReminders(paymentReminders.filter((item) => item.id !== reminderId))
    setAlert({
      type: offline ? 'warning' : 'success',
      message: offline ? (t('deleted_offline') || 'Eliminado localmente.') : (t('reminder_deleted') || 'Recordatorio eliminado.'),
    })
  }

  return (
    <div className="space-y-6 px-3 py-4 sm:p-6 pb-28">
      <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4">
        <div>
          <span className="text-[11px] text-[var(--text-secondary)] uppercase tracking-[1.5px]">{t('finance')}</span>
          <h1 className="page-heading">{t('accounts_module') || 'Cuentas'}</h1>
        </div>
        <Button size="sm" onClick={() => { setShowModal(true); setErrors({}); setForm(defaultForm) }}>
          <Plus size={16} strokeWidth={1.6} className="mr-1" /> {t('add_account') || 'Nueva cuenta'}
        </Button>
      </div>

      {!isOnline && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-zinc-800/60 border border-zinc-700 text-zinc-400 text-xs">
          <WifiOff size={13} strokeWidth={1.6} /> Sin conexion - los cambios se guardaran localmente
        </div>
      )}

      {alert && <Alert type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      {!loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Card>
            <p className="text-[11px] text-[var(--text-secondary)] uppercase tracking-wide">{t('total_balance') || 'Balance total'}</p>
            <p className={`text-2xl font-bold mt-1 ${totalBalance >= 0 ? 'text-green-400' : 'text-red-400'}`}>{formatCurrency(totalBalance)}</p>
          </Card>
          <Card>
            <p className="text-[11px] text-[var(--text-secondary)] uppercase tracking-wide">{t('accounts_count') || 'Cuentas activas'}</p>
            <p className="text-2xl font-bold mt-1 text-[var(--text-primary)]">{accountsWithBalance.length}</p>
          </Card>
        </div>
      )}

      {loading ? (
        <LoadingSpinner />
      ) : accountsWithBalance.length === 0 ? (
        <Card className="text-center py-12">
          <p className="text-[var(--text-secondary)]">{t('no_accounts') || 'Aun no tienes cuentas creadas.'}</p>
          <Button size="sm" className="mt-3" onClick={() => setShowModal(true)}>
            <Plus size={14} strokeWidth={1.6} className="mr-1" /> {t('add_account') || 'Crear cuenta'}
          </Button>
        </Card>
      ) : (
        <div className="space-y-3">
          {accountsWithBalance.map((account) => (
            <Card
              key={account.id}
              onClick={() => handleOpenAccountTransactions(account.id)}
              className="cursor-pointer hover:border-[var(--text-secondary)] transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: `${account.color || '#34c759'}22`, color: account.color || '#34c759' }}
                  >
                    {account.type === 'credit' ? <CreditCard size={18} strokeWidth={1.6} /> : <Wallet size={18} strokeWidth={1.6} />}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-[var(--text-primary)] truncate">{account.name}</h3>
                      <span className="text-[10px] px-1.5 py-0.5 rounded border border-[var(--border)] text-[var(--text-secondary)] capitalize">
                        {account.type === 'credit' ? (t('credit_account') || 'credito') : (t('debit_account') || 'debito')}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded border border-[var(--border)] text-[var(--text-secondary)] uppercase">
                        {account.currency_code || 'DOP'}
                      </span>
                    </div>
                    {account.type === 'credit' && (
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                        {t('credit_limit') || 'Limite'}: {formatByCurrency(account.credit_limit || 0, account.currency_code || 'DOP')} · {t('used') || 'Usado'}: {formatByCurrency(account.usedCredit || 0, account.currency_code || 'DOP')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 flex-shrink-0">
                  <span className={`font-semibold ${Number(account.balance) >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {formatByCurrency(account.balance, account.currency_code || 'DOP')}
                  </span>
                  <button
                    onClick={(e) => { e.stopPropagation(); handleDeleteAccount(account) }}
                    className="text-[var(--text-secondary)] hover:text-red-400 transition-colors p-1"
                    title={t('delete') || 'Eliminar'}
                  >
                    <Trash2 size={15} strokeWidth={1.6} />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Card>
        <div className="flex items-center gap-2.5 mb-5">
          <div className="w-8 h-8 rounded-lg bg-[#f59e0b] flex items-center justify-center text-white">
            <BellRing size={18} strokeWidth={1.6} />
          </div>
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">{t('payment_reminders') || 'Recordatorios de pago'}</h2>
        </div>

        <div className="flex items-center justify-between mb-3">
          <p className="text-[12px] text-[var(--text-secondary)]">{t('calendar_click_day_hint') || 'Selecciona un dia para ver la vista previa de tus recordatorios.'}</p>
          <Button type="button" variant="secondary" size="sm" onClick={() => openReminderModalForDate(selectedDay)}>
            <Plus size={14} strokeWidth={1.6} className="mr-1" /> {t('add') || 'Agregar'}
          </Button>
        </div>

        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
          <div className="flex items-center justify-between px-3 pt-3 pb-2">
            <button type="button" onClick={handlePrevMonth} className="w-8 h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
              <ChevronLeft size={16} strokeWidth={1.6} />
            </button>
            <p className="text-[13px] font-semibold text-[var(--text-primary)] capitalize">{calendarMeta.label}</p>
            <button type="button" onClick={handleNextMonth} className="w-8 h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
              <ChevronRight size={16} strokeWidth={1.6} />
            </button>
          </div>

          <div className="grid grid-cols-7 border-t border-[var(--border)] border-b border-[var(--border)] text-center">
            {(t('calendar_weekdays_short') || 'Do,Lu,Ma,Mi,Ju,Vi,Sa').split(',').map((wd) => (
              <div key={wd} className="text-[10px] uppercase tracking-[0.8px] text-[var(--text-secondary)] py-2 border-r last:border-r-0 border-[var(--border)]">{wd}</div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {calendarMeta.daySlots.map((slot, idx) => {
              if (!slot) {
                return <div key={`empty_${idx}`} className="min-h-[86px] border-r border-b last:border-r-0 border-[var(--border)] bg-[var(--surface)]/40" />
              }

              const reminders = remindersByDate[slot.iso] || []
              const count = reminders.length
              const isSelected = selectedDay === slot.iso
              return (
                <button
                  key={slot.iso}
                  type="button"
                  onClick={() => setSelectedDay(slot.iso)}
                  className={`min-h-[86px] sm:min-h-[98px] border-r border-b border-[var(--border)] p-1.5 text-left align-top transition-colors ${isSelected ? 'bg-[var(--surface2)]' : 'bg-[var(--surface)] hover:bg-[var(--surface2)]/60'}`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`text-[11px] ${isSelected ? 'text-[var(--text-primary)] font-semibold' : 'text-[var(--text-secondary)]'}`}>{slot.day}</span>
                    {count > 0 && <span className="min-w-4 h-4 px-1 rounded-full bg-[var(--accent)] text-white text-[10px] leading-4 text-center">{count}</span>}
                  </div>
                  <div className="mt-1 space-y-1">
                    {reminders.slice(0, 2).map((reminder) => (
                      <div key={reminder.id} className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--surface2)] text-[var(--text-primary)] truncate border border-[var(--border)]">
                        {reminder.title}
                      </div>
                    ))}
                    {count > 2 && <div className="text-[10px] text-[var(--text-secondary)]">+{count - 2} mas</div>}
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        <div className="mt-4">
          <p className="text-[12px] uppercase tracking-[1px] text-[var(--text-secondary)] mb-2">{t('reminders_for_date') || 'Recordatorios para la fecha'}: {new Date(`${selectedDay}T00:00:00`).toLocaleDateString()}</p>
          {selectedDateReminders.length === 0 ? (
            <p className="text-[13px] text-[var(--text-secondary)]">{t('no_payment_reminders') || 'No hay recordatorios activos.'}</p>
          ) : (
            <div className="space-y-2">
              {selectedDateReminders.map((reminder) => {
                const kindMeta = getReminderTypeMeta(reminder.kind)
                return (
                  <div key={reminder.id} className="p-3 rounded-[12px] border border-[var(--border)] bg-[var(--surface2)]">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[14px] font-semibold text-[var(--text-primary)] truncate">{reminder.title}</p>
                        <p className="text-[12px] text-[var(--text-secondary)] flex items-center gap-1.5 mt-0.5">
                          {kindMeta.icon} {kindMeta.label} · <CalendarDays size={13} strokeWidth={1.6} /> {new Date(reminder.due_date).toLocaleDateString()} · {t('days_before') || 'Dias antes'}: {reminder.kind === 'subscription' ? 7 : (reminder.remind_days_before || 0)}
                        </p>
                        {reminder.notes && <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">{reminder.notes}</p>}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteReminder(reminder.id)}
                        className="text-[var(--text-secondary)] hover:text-[var(--red)] transition-colors p-1"
                      >
                        <Trash2 size={15} strokeWidth={1.6} />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </Card>

      <Modal isOpen={showReminderModal} onClose={() => setShowReminderModal(false)} title={`${t('payment_reminders') || 'Recordatorios de pago'} · ${new Date(`${selectedDay}T00:00:00`).toLocaleDateString()}`}>
        <form onSubmit={handleSaveReminder} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label={t('title') || 'Titulo'}
            placeholder={t('reminder_title_placeholder') || 'Ej: Netflix / Corte tarjeta / Prestamo'}
            value={reminderForm.title}
            onChange={(e) => setReminderForm((prev) => ({ ...prev, title: e.target.value }))}
          />

          <div>
            <label className="text-[11px] text-[var(--text-secondary)] uppercase tracking-[1px] mb-1.5 block">{t('type') || 'Tipo'}</label>
            <select
              className="action-input w-full px-3.5 py-2.5 text-[14px] outline-none"
              value={reminderForm.kind}
              onChange={(e) => setReminderForm((prev) => ({ ...prev, kind: e.target.value }))}
            >
              <option value="payment">{t('payment') || 'Pago'}</option>
              <option value="subscription">{t('subscription') || 'Suscripcion'}</option>
              <option value="credit_card">{t('credit_card_cutoff') || 'Corte de tarjeta'}</option>
              <option value="debt_person">{t('debt_due_person') || 'Deuda con persona'}</option>
            </select>
          </div>

          {reminderForm.kind === 'credit_card' && (
            <div className="sm:col-span-2">
              <label className="text-[11px] text-[var(--text-secondary)] uppercase tracking-[1px] mb-1.5 block">{t('credit_account') || 'Cuenta de credito'}</label>
              <select
                className="action-input w-full px-3.5 py-2.5 text-[14px] outline-none"
                value={reminderForm.account_id}
                onChange={(e) => setReminderForm((prev) => ({ ...prev, account_id: e.target.value }))}
              >
                <option value="">{t('select_account') || 'Seleccionar cuenta'}</option>
                {creditAccounts.map((account) => (
                  <option key={account.id} value={account.id}>{account.name}</option>
                ))}
              </select>
            </div>
          )}

          <Input
            label={t('due_date') || 'Fecha'}
            type="date"
            value={reminderForm.due_date}
            onChange={(e) => {
              setReminderForm((prev) => ({ ...prev, due_date: e.target.value }))
              setSelectedDay(e.target.value)
            }}
          />

          <Input
            label={t('days_before') || 'Dias antes'}
            type="number"
            min="0"
            max="30"
            disabled={reminderForm.kind === 'subscription'}
            value={reminderForm.remind_days_before}
            onChange={(e) => setReminderForm((prev) => ({ ...prev, remind_days_before: e.target.value }))}
          />

          <div className="sm:col-span-2">
            <Input
              label={t('notes_optional') || 'Notas (opcional)'}
              placeholder={t('brief_description')}
              value={reminderForm.notes}
              onChange={(e) => setReminderForm((prev) => ({ ...prev, notes: e.target.value }))}
            />
          </div>

          <div className="sm:col-span-2 flex items-center gap-2">
            <Button type="submit" className="w-full sm:w-auto" loading={savingReminder}>
              {t('save_reminder') || 'Guardar recordatorio'}
            </Button>
            {reminderForm.kind === 'subscription' && (
              <span className="action-helper">
                {t('subscription_week_alert') || 'Suscripciones: alerta automatica 7 dias antes.'}
              </span>
            )}
          </div>
        </form>
      </Modal>

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={t('add_account') || 'Nueva cuenta'}>
        <form onSubmit={handleAddAccount} className="space-y-4">
          <Input
            label={t('account_name') || 'Nombre de cuenta'}
            placeholder={t('account_name_placeholder') || 'Ej: Nomina, Ahorros, Tarjeta Oro'}
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            error={errors.name}
          />

          <div>
            <label className="text-sm text-[var(--text-secondary)] mb-2 block uppercase tracking-[1px]">{t('account_type') || 'Tipo'}</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[
                { value: 'debit', label: t('debit_account') || 'Debito/Efectivo' },
                { value: 'credit', label: t('credit_account') || 'Credito' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, type: opt.value }))}
                    className="action-segment py-2 text-sm font-medium"
                    data-active={form.type === opt.value}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <Input
            label={t('initial_balance') || 'Saldo inicial'}
            type="number"
            step="0.01"
            placeholder="0.00"
            value={form.initial_balance}
            onChange={(e) => setForm((f) => ({ ...f, initial_balance: e.target.value }))}
            error={errors.initial_balance}
          />

          {form.type === 'credit' && (
            <Input
              label={t('credit_limit') || 'Limite de credito'}
              type="number"
              step="0.01"
              min="0"
              placeholder="0.00"
              value={form.credit_limit}
              onChange={(e) => setForm((f) => ({ ...f, credit_limit: e.target.value }))}
              error={errors.credit_limit}
            />
          )}

          <div>
            <label className="text-sm text-[var(--text-secondary)] mb-1 block uppercase tracking-[1px]">Moneda de la cuenta</label>
            <select
              className="action-input w-full px-3 py-2.5 text-sm outline-none"
              value={form.currency_code}
              onChange={(e) => setForm((f) => ({ ...f, currency_code: e.target.value }))}
            >
              {ACCOUNT_CURRENCY_OPTIONS.map((code) => (
                <option key={code} value={code}>{code}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-sm text-[var(--text-secondary)] mb-1 block uppercase tracking-[1px]">{t('account_color') || 'Color'}</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={form.color}
                onChange={(e) => setForm((f) => ({ ...f, color: e.target.value }))}
                className="w-12 h-10 rounded-[12px] border border-[var(--border)] bg-transparent"
              />
              <span className="action-helper">{form.color}</span>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => setShowModal(false)}>{t('cancel')}</Button>
            <Button type="submit" className="flex-1" loading={submitting}>{t('save') || 'Guardar'}</Button>
          </div>
        </form>
      </Modal>

      {confirmModal}
    </div>
  )
}
