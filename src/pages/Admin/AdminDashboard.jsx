import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import Card from '../../components/ui/Card'
import Button from '../../components/ui/Button'
import LoadingSpinner from '../../components/ui/LoadingSpinner'
import { Bell, Shield, Users, Activity, BarChart3 } from 'lucide-react'

const APP_BOOT_TIME = Date.now()

function StatCard({ title, value, tone = 'default' }) {
  const toneClass = tone === 'success'
    ? 'text-green-400'
    : tone === 'warning'
      ? 'text-orange-400'
      : 'text-[var(--text-primary)]'

  return (
    <Card>
      <p className="text-xs uppercase tracking-[1px] text-[var(--text-secondary)]">{title}</p>
      <p className={`text-2xl font-bold mt-1 ${toneClass}`}>{value}</p>
    </Card>
  )
}

function OverviewTab({ users, movements }) {
  const activeUsers = users.filter((u) => {
    if (!u.last_seen) return false
    return APP_BOOT_TIME - new Date(u.last_seen).getTime() <= 1000 * 60 * 60 * 24 * 7
  }).length

  const totalMovements = movements.length
  const totalIncome = movements
    .filter((m) => m.type === 'income')
    .reduce((sum, m) => sum + Number(m.amount || 0), 0)
  const totalExpense = movements
    .filter((m) => m.type === 'expense')
    .reduce((sum, m) => sum + Number(m.amount || 0), 0)

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-[var(--text-primary)]">Resumen general</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Usuarios registrados" value={users.length} />
        <StatCard title="Usuarios activos (7 dias)" value={activeUsers} tone="success" />
        <StatCard title="Movimientos recientes" value={totalMovements} />
        <StatCard title="Gasto neto" value={`$${(totalExpense - totalIncome).toFixed(2)}`} tone="warning" />
      </div>
    </div>
  )
}

function UsersTab({ users }) {
  const [search, setSearch] = useState('')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return users
    return users.filter((u) => String(u.email || '').toLowerCase().includes(q))
  }, [users, search])

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-[var(--text-primary)]">Usuarios registrados</h2>
      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Buscar por correo..."
        className="w-full md:w-80 px-3 py-2 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--text-primary)]"
      />
      <Card className="!p-0 overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-[var(--surface2)] text-[var(--text-secondary)] text-xs uppercase">
            <tr>
              <th className="px-4 py-3">Correo</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3">Ultima actividad</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {filtered.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3 text-[var(--text-primary)]">{u.email}</td>
                <td className="px-4 py-3">
                  {u.is_banned ? (
                    <span className="text-red-400 text-xs font-semibold bg-red-400/10 px-2 py-1 rounded">BLOQUEADO</span>
                  ) : (
                    <span className="text-green-400 text-xs font-semibold bg-green-400/10 px-2 py-1 rounded">ACTIVO</span>
                  )}
                </td>
                <td className="px-4 py-3 text-[var(--text-secondary)]">
                  {u.last_seen ? new Date(u.last_seen).toLocaleString() : 'Sin registro'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  )
}

function ActivityTab({ movements, users }) {
  const userEmailById = useMemo(() => {
    const map = {}
    for (const u of users) map[u.id] = u.email
    return map
  }, [users])

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-[var(--text-primary)]">Movimientos recientes</h2>
      <Card className="!p-0 overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-[var(--surface2)] text-[var(--text-secondary)] text-xs uppercase">
            <tr>
              <th className="px-4 py-3">Fecha</th>
              <th className="px-4 py-3">Usuario</th>
              <th className="px-4 py-3">Categoria</th>
              <th className="px-4 py-3">Tipo</th>
              <th className="px-4 py-3 text-right">Monto</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {movements.map((m) => (
              <tr key={m.id}>
                <td className="px-4 py-3 text-[var(--text-secondary)]">{new Date(m.date || m.created_at).toLocaleDateString()}</td>
                <td className="px-4 py-3 text-[var(--text-primary)]">{userEmailById[m.user_id] || m.user_id}</td>
                <td className="px-4 py-3 text-[var(--text-primary)]">{m.category || 'N/A'}</td>
                <td className="px-4 py-3">
                  <span className={m.type === 'income' ? 'text-green-400' : 'text-red-400'}>{m.type || 'N/A'}</span>
                </td>
                <td className="px-4 py-3 text-right font-semibold text-[var(--text-primary)]">${Number(m.amount || 0).toFixed(2)}</td>
              </tr>
            ))}
            {movements.length === 0 && (
              <tr>
                <td colSpan="5" className="px-4 py-8 text-center text-[var(--text-secondary)]">No hay movimientos disponibles para mostrar.</td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
    </div>
  )
}

function NotificationsTab() {
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [history, setHistory] = useState([])
  const [sending, setSending] = useState(false)

  useEffect(() => {
    supabase
      .from('sys_notifications')
      .select('*')
      .order('sent_at', { ascending: false })
      .limit(20)
      .then(({ data }) => setHistory(data || []))
  }, [])

  const handleSend = async () => {
    if (!title.trim() || !message.trim()) return

    setSending(true)
    const { data: userData } = await supabase.auth.getUser()
    const { data, error } = await supabase
      .from('sys_notifications')
      .insert([{ title: title.trim(), message: message.trim(), target_group: 'all', sender_id: userData.user.id }])
      .select()

    if (!error && data?.[0]) {
      setHistory((prev) => [data[0], ...prev])
      setTitle('')
      setMessage('')
    }

    setSending(false)
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-[var(--text-primary)]">Notificaciones del sistema</h2>
      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <div className="space-y-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Titulo"
              className="w-full px-3 py-2 rounded-lg bg-[var(--surface2)] border border-[var(--border)] text-[var(--text-primary)]"
            />
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Mensaje"
              className="w-full px-3 py-2 rounded-lg bg-[var(--surface2)] border border-[var(--border)] text-[var(--text-primary)] h-24"
            />
            <Button onClick={handleSend} loading={sending}>Enviar a todos</Button>
          </div>
        </Card>

        <Card>
          <ul className="space-y-2 max-h-72 overflow-y-auto">
            {history.map((item) => (
              <li key={item.id} className="p-3 rounded-lg bg-[var(--surface2)] border border-[var(--border)]">
                <p className="font-semibold text-[var(--text-primary)]">{item.title}</p>
                <p className="text-sm text-[var(--text-secondary)] mt-1">{item.message}</p>
              </li>
            ))}
            {history.length === 0 && <p className="text-[var(--text-secondary)]">No hay notificaciones enviadas.</p>}
          </ul>
        </Card>
      </div>
    </div>
  )
}

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('overview')
  const [loading, setLoading] = useState(true)
  const [users, setUsers] = useState([])
  const [movements, setMovements] = useState([])

  useEffect(() => {
    async function loadAdminData() {
      try {
        const [usersRes, txRes] = await Promise.all([
          supabase.rpc('admin_get_all_profiles'),
          supabase
            .from('transactions')
            .select('id, user_id, amount, type, category, date, created_at')
            .order('date', { ascending: false })
            .limit(150),
        ])

        if (usersRes.data) setUsers(usersRes.data)
        if (txRes.data) setMovements(txRes.data)
      } catch (e) {
        console.warn('Admin data load fallback:', e?.message || e)
      } finally {
        setLoading(false)
      }
    }

    loadAdminData()
  }, [])

  const tabs = [
    { id: 'overview', label: 'Resumen', icon: BarChart3 },
    { id: 'users', label: 'Usuarios', icon: Users },
    { id: 'activity', label: 'Movimientos', icon: Activity },
    { id: 'notifications', label: 'Notificaciones', icon: Bell },
  ]

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  return (
    <div className="flex flex-col md:flex-row gap-6 min-h-[80vh]">
      <div className="w-full md:w-64 flex-shrink-0 bg-[var(--surface)] border border-[var(--border)] rounded-xl p-3 h-fit">
        <div className="flex items-center gap-2 px-3 py-4 mb-2 border-b border-[var(--border)]">
          <Shield className="text-orange-400" size={22} />
          <h1 className="font-bold text-[var(--text-primary)] text-lg">Admin Center</h1>
        </div>

        <nav className="space-y-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                activeTab === tab.id
                  ? 'bg-orange-500/10 text-orange-400'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--surface2)]'
              }`}
            >
              <tab.icon size={17} />
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      <div className="flex-1">
        {activeTab === 'overview' && <OverviewTab users={users} movements={movements} />}
        {activeTab === 'users' && <UsersTab users={users} />}
        {activeTab === 'activity' && <ActivityTab users={users} movements={movements} />}
        {activeTab === 'notifications' && <NotificationsTab />}
      </div>
    </div>
  )
}
