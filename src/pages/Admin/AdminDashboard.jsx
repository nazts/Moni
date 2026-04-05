import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import Card from '../../components/ui/Card'
import Button from '../../components/ui/Button'
import LoadingSpinner from '../../components/ui/LoadingSpinner'
import { 
  BarChart, Users, DollarSign, FolderTree, Bell, Shield, 
  Settings, Search, ArrowLeftRight, CheckCircle, Ban, Mail, AlertTriangle, Eye, ShieldAlert, Activity, Plus
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

// --- Sub-components ---

function OverviewTab({ stats }) {
  if (!stats) return <p className="text-[var(--text-secondary)]">Loading stats...</p>
  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-[var(--text-primary)]">Overview & Growth</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-gradient-to-br from-blue-500/10 to-transparent border-blue-500/20">
          <p className="text-sm text-blue-400 font-medium">Total Registered Users</p>
          <p className="text-3xl font-bold text-[var(--text-primary)] mt-2">{stats?.total_users || 0}</p>
        </Card>
        <Card className="bg-gradient-to-br from-green-500/10 to-transparent border-green-500/20">
          <p className="text-sm text-green-400 font-medium">Active Today</p>
          <p className="text-3xl font-bold text-[var(--text-primary)] mt-2">{stats?.active_today || 0}</p>
        </Card>
        <Card className="bg-gradient-to-br from-orange-500/10 to-transparent border-orange-500/20">
          <p className="text-sm text-orange-400 font-medium">Inactive &gt; 30 Days</p>
          <p className="text-3xl font-bold text-[var(--text-primary)] mt-2">{stats?.inactive_30_days || 0}</p>
        </Card>
      </div>
      <Card>
        <h3 className="font-semibold text-[var(--text-primary)] mb-4">Registration Trend</h3>
        <div className="h-64 w-full bg-[var(--surface2)] rounded-lg flex flex-col items-center justify-center border border-dashed border-[var(--border)]">
          <BarChart className="text-[var(--text-secondary)] mb-2" size={32} />
          <p className="text-[var(--text-secondary)] text-sm">Waiting for metric charts module activation.</p>
        </div>
      </Card>
    </div>
  )
}

function UsersTab({ users, onToggleBan }) {
  const [search, setSearch] = useState('')
  const filtered = users.filter(u => u.email.toLowerCase().includes(search.toLowerCase()))

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-[var(--text-primary)]">User Management</h2>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 text-[var(--text-secondary)]" size={18} />
          <input 
            type="text" placeholder="Search by email..." value={search} onChange={e => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          />
        </div>
      </div>
      <Card className="!p-0 overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-[var(--surface2)] text-[var(--text-secondary)] text-xs uppercase">
            <tr>
              <th className="px-4 py-3">User</th><th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Last Login</th><th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {filtered.map(u => (
              <tr key={u.id} className="hover:bg-[var(--surface2)]">
                <td className="px-4 py-3 font-medium text-[var(--text-primary)]">{u.email}</td>
                <td className="px-4 py-3">
                  {u.is_banned ? <span className="text-red-400 text-xs font-semibold bg-red-400/10 px-2 py-1 rounded">BANNED</span> : 
                   u.is_admin ? <span className="text-orange-400 text-xs font-semibold bg-orange-400/10 px-2 py-1 rounded">ADMIN</span> :
                   <span className="text-green-400 text-xs font-semibold bg-green-400/10 px-2 py-1 rounded">ACTIVE</span>}
                </td>
                <td className="px-4 py-3 text-[var(--text-secondary)]">
                  {u.last_seen ? new Date(u.last_seen).toLocaleDateString() : 'Never'}
                </td>
                <td className="px-4 py-3 flex justify-end gap-2">
                  <button className="text-[var(--text-secondary)] hover:text-blue-400"><Eye size={16}/></button>
                  {!u.is_admin && (
                    <button onClick={() => onToggleBan(u.id)} className={u.is_banned ? "text-green-400" : "text-red-400"}>
                      {u.is_banned ? <CheckCircle size={16}/> : <Ban size={16}/>}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  )
}

function FinancialTab({ stats }) {
  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-[var(--text-primary)]">Financial Usage Data</h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card><p className="text-xs text-[var(--text-secondary)] uppercase">Total Transactions</p><p className="text-2xl font-bold mt-1">{stats?.total_transactions || 0}</p></Card>
        <Card><p className="text-xs text-[var(--text-secondary)] uppercase">Avg TX per User</p><p className="text-2xl font-bold mt-1">{stats?.avg_tx_per_user || 0}</p></Card>
        <Card><p className="text-xs text-[var(--text-secondary)] uppercase">Top Category</p><p className="text-lg text-[var(--accent)] font-bold mt-1 truncate">{stats?.top_category || 'N/A'}</p></Card>
        <Card><p className="text-xs text-[var(--text-secondary)] uppercase">Users w/ Budgets</p><p className="text-2xl text-green-400 font-bold mt-1">{stats?.users_with_goals || 0}</p></Card>
      </div>
    </div>
  )
}

function ContentTab() {
  const [categories, setCategories] = useState([])
  const [showAdd, setShowAdd] = useState(false)
  const [newCat, setNewCat] = useState({ name: '', type: 'expense' })

  useEffect(() => {
    supabase.from('global_categories').select('*').then(({ data }) => {
      if (data) setCategories(data)
    })
  }, [])

  const handleAddCategory = async () => {
    if (!newCat.name) return
    const { data, error } = await supabase.from('global_categories').insert([{ name: newCat.name, type: newCat.type }]).select()
    if (!error && data) {
      setCategories([...categories, data[0]])
      setShowAdd(false)
      setNewCat({ name: '', type: 'expense' })
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-bold text-[var(--text-primary)]">CMS: Categories</h2>
        <Button size="sm" onClick={() => setShowAdd(!showAdd)}><Plus size={16} className="mr-1"/> Add Category</Button>
      </div>

      {showAdd && (
        <Card className="flex gap-3 bg-[var(--surface2)] border-l-4 border-l-[var(--accent)]">
          <input type="text" placeholder="Category Name" value={newCat.name} onChange={e => setNewCat({...newCat, name: e.target.value})} className="flex-1 bg-[var(--surface)] p-2 rounded text-[var(--text-primary)] border border-[var(--border)]" />
          <select value={newCat.type} onChange={e => setNewCat({...newCat, type: e.target.value})} className="bg-[var(--surface)] p-2 rounded text-[var(--text-primary)] border border-[var(--border)]">
            <option value="expense">Expense</option><option value="income">Income</option>
          </select>
          <Button onClick={handleAddCategory}>Save</Button>
        </Card>
      )}

      <Card className="!p-0 overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-[var(--surface2)] text-[var(--text-secondary)]">
            <tr><th className="px-4 py-3">Category Name</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Status</th></tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {categories.map(c => (
              <tr key={c.id}>
                <td className="px-4 py-3 font-medium text-[var(--text-primary)]">{c.name}</td>
                <td className="px-4 py-3 capitalize text-[var(--text-secondary)]">{c.type}</td>
                <td className="px-4 py-3"><span className="text-green-400 text-xs px-2 py-1 rounded bg-green-400/10">Active</span></td>
              </tr>
            ))}
            {categories.length === 0 && <tr><td colSpan="3" className="p-4 text-center text-[var(--text-secondary)]">No custom global categories yet.</td></tr>}
          </tbody>
        </table>
      </Card>
    </div>
  )
}

function NotificationsTab() {
  const [title, setTitle] = useState('')
  const [msg, setMsg] = useState('')
  const [history, setHistory] = useState([])

  useEffect(() => {
    supabase.from('sys_notifications').select('*').order('sent_at', { ascending: false }).then(({ data }) => setHistory(data || []))
  }, [])

  const handleSend = async () => {
    if (!title || !msg) return
    const { data: userData } = await supabase.auth.getUser()
    const { error, data } = await supabase.from('sys_notifications').insert([{ title, message: msg, target_group: 'all', sender_id: userData.user.id }]).select()
    if (!error && data) {
      setHistory([data[0], ...history])
      setTitle(''); setMsg('')
    } else alert('Error sending: Make sure admin migrations ran.')
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-[var(--text-primary)]">System Notifications</h2>
      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <h3 className="font-semibold text-[var(--text-primary)] mb-4 flex items-center gap-2"><Bell size={18}/> Send Announcement Blast</h3>
          <div className="space-y-3">
            <input type="text" value={title} onChange={e => setTitle(e.target.value)} placeholder="Notification Title" className="w-full bg-[var(--surface2)] p-2 rounded text-sm text-[var(--text-primary)] border border-[var(--border)]"/>
            <textarea value={msg} onChange={e => setMsg(e.target.value)} placeholder="Message body..." className="w-full bg-[var(--surface2)] p-2 rounded text-sm text-[var(--text-primary)] border border-[var(--border)] h-24"></textarea>
            <Button className="w-full" onClick={handleSend}>Blast to All Users</Button>
          </div>
        </Card>
        <Card>
          <h3 className="font-semibold text-[var(--text-primary)] mb-4">Notification History</h3>
          <ul className="space-y-2 text-sm max-h-64 overflow-y-auto">
            {history.map(h => (
               <li key={h.id} className="p-3 bg-[var(--surface2)] rounded">
                 <p className="font-semibold text-[var(--text-primary)]">{h.title}</p>
                 <p className="text-[var(--text-secondary)] mt-1">{h.message}</p>
               </li>
            ))}
            {history.length === 0 && <p className="text-[var(--text-secondary)]">No broadcasts sent yet.</p>}
          </ul>
        </Card>
      </div>
    </div>
  )
}

function SettingsTab() {
  const [maintenance, setMaintenance] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    supabase.from('system_settings').select('value').eq('key', 'maintenance_mode').single().then(({ data }) => {
      if (data) setMaintenance(data.value === 'true')
    })
  }, [])

  const saveSettings = async () => {
    setSaving(true)
    const { data: userd } = await supabase.auth.getUser()
    await supabase.from('system_settings').upsert({ key: 'maintenance_mode', value: maintenance ? 'true' : 'false', updated_by: userd.user.id })
    setSaving(false)
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-[var(--text-primary)]">Platform Config</h2>
      <Card>
        <div className="flex items-center justify-between pb-4 border-b border-[var(--border)]">
          <div>
            <p className="font-medium text-[var(--text-primary)] flex items-center gap-2"><AlertTriangle size={16} className="text-orange-400"/> Maintenance Mode</p>
            <p className="text-xs text-[var(--text-secondary)]">Blocks public access. Users see a maintenance page.</p>
          </div>
          <button onClick={() => setMaintenance(!maintenance)} className={`w-12 h-6 rounded-full relative transition-colors ${maintenance ? 'bg-red-500' : 'bg-[var(--surface2)] border border-[var(--border)]'}`}>
            <span className={`absolute top-1 w-4 h-4 rounded-full transition-all ${maintenance ? 'bg-white right-1' : 'bg-[var(--text-secondary)] left-1'}`}></span>
          </button>
        </div>
        <div className="mt-4">
          <Button onClick={saveSettings} loading={saving}>Save Changes</Button>
        </div>
      </Card>
    </div>
  )
}

function SecurityTab() {
  return (
     <div className="space-y-6">
      <h2 className="text-xl font-bold text-[var(--text-primary)]">Security Log</h2>
      <Card><p className="text-sm text-[var(--text-secondary)]">Audit logs pending full trigger implementation.</p></Card>
    </div>
  )
}

// --- Main component ---

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('overview')
  const [loading, setLoading] = useState(true)
  const [users, setUsers] = useState([])
  const [stats, setStats] = useState(null)

  useEffect(() => {
    async function load() {
      try {
        const [usersRes, statsRes] = await Promise.all([
          supabase.rpc('admin_get_all_profiles'),
          supabase.rpc('get_admin_advanced_stats')
        ])
        if (usersRes.data) setUsers(usersRes.data)
        if (statsRes.data) setStats(statsRes.data)
      } catch (e) {
        console.warn("Continuing gracefully: ", e.message)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const handleToggleBan = async (tId) => {
    try {
      await supabase.rpc('admin_toggle_ban', { target_id: tId })
      setUsers(users.map(u => u.id === tId ? {...u, is_banned: !u.is_banned} : u))
    } catch (e) {}
  }

  const tabs = [
    { id: 'overview', icon: BarChart, label: 'Overview' },
    { id: 'users', icon: Users, label: 'Users' },
    { id: 'financial', icon: DollarSign, label: 'Financial Data' },
    { id: 'content', icon: FolderTree, label: 'Content' },
    { id: 'notifications', icon: Bell, label: 'Notifications' },
    { id: 'security', icon: ShieldAlert, label: 'Security' },
    { id: 'settings', icon: Settings, label: 'Settings' },
  ]

  if (loading) return <div className="flex justify-center py-20"><LoadingSpinner size="lg" /></div>

  return (
    <div className="flex flex-col md:flex-row gap-6 min-h-[80vh]">
      <div className="w-full md:w-64 flex-shrink-0 bg-[var(--surface)] border border-[var(--border)] rounded-xl p-3 h-fit">
        <div className="flex items-center gap-2 px-3 py-4 mb-2 border-b border-[var(--border)]">
          <Shield className="text-orange-400" size={24} />
          <h1 className="font-bold text-[var(--text-primary)] text-lg">Admin Center</h1>
        </div>
        <nav className="space-y-1">
          {tabs.map(t =>(
            <button key={t.id} onClick={() => setActiveTab(t.id)} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${activeTab === t.id ? 'bg-orange-500/10 text-orange-400' : 'text-[var(--text-secondary)] hover:bg-[var(--surface2)]'}`}>
              <t.icon size={18} /> {t.label}
            </button>
          ))}
        </nav>
      </div>

      <div className="flex-1 bg-[var(--bg)] overflow-hidden relative">
        <AnimatePresence mode="wait">
          <motion.div key={activeTab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
            {activeTab === 'overview' && <OverviewTab stats={stats} />}
            {activeTab === 'users' && <UsersTab users={users} onToggleBan={handleToggleBan} />}
            {activeTab === 'financial' && <FinancialTab stats={stats} />}
            {activeTab === 'content' && <ContentTab />}
            {activeTab === 'notifications' && <NotificationsTab />}
            {activeTab === 'security' && <SecurityTab />}
            {activeTab === 'settings' && <SettingsTab />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}
