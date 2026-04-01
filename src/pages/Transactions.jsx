import { useEffect, useState } from 'react'
import { Plus, Trash2, Filter, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import Card from '../components/ui/Card'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Modal from '../components/ui/Modal'
import Alert from '../components/ui/Alert'
import LoadingSpinner from '../components/ui/LoadingSpinner'

const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Investment', 'Gift', 'Other']
const EXPENSE_CATEGORIES = ['Food', 'Housing', 'Transport', 'Entertainment', 'Health', 'Education', 'Shopping', 'Utilities', 'Debt Payment', 'Savings', 'Other']

function formatCurrency(amount) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)
}

const defaultForm = { type: 'expense', amount: '', category: '', description: '', date: new Date().toISOString().split('T')[0] }

export default function Transactions() {
  const { user } = useAuth()
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState(defaultForm)
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [alert, setAlert] = useState(null)
  const [filters, setFilters] = useState({ type: '', category: '', dateFrom: '', dateTo: '' })
  const [showFilters, setShowFilters] = useState(false)

  async function fetchTransactions() {
    setLoading(true)
    const { data } = await supabase.from('transactions').select('*').eq('user_id', user.id).order('date', { ascending: false })
    if (data) setTransactions(data)
    setLoading(false)
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (user) fetchTransactions() }, [user])

  const validate = () => {
    const e = {}
    if (!form.amount || isNaN(form.amount) || Number(form.amount) <= 0) e.amount = 'Enter a valid positive amount'
    if (!form.category) e.category = 'Select a category'
    if (!form.date) e.date = 'Date is required'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleAdd = async (e) => {
    e.preventDefault()
    if (!validate()) return
    setSubmitting(true)
    const { error } = await supabase.from('transactions').insert({
      user_id: user.id,
      type: form.type,
      amount: Number(form.amount),
      category: form.category,
      description: form.description,
      date: form.date,
    })
    if (error) {
      setAlert({ type: 'error', message: error.message })
    } else {
      setAlert({ type: 'success', message: 'Transaction added!' })
      setShowModal(false)
      setForm(defaultForm)
      fetchTransactions()
    }
    setSubmitting(false)
  }

  const handleDelete = async (id) => {
    if (!confirm('Delete this transaction?')) return
    const { error } = await supabase.from('transactions').delete().eq('id', id)
    if (!error) {
      setTransactions(t => t.filter(tx => tx.id !== id))
      setAlert({ type: 'success', message: 'Transaction deleted.' })
    }
  }

  const categories = form.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES

  const filtered = transactions.filter(tx => {
    if (filters.type && tx.type !== filters.type) return false
    if (filters.category && tx.category !== filters.category) return false
    if (filters.dateFrom && tx.date < filters.dateFrom) return false
    if (filters.dateTo && tx.date > filters.dateTo) return false
    return true
  })

  const totalFiltered = filtered.reduce((s, t) => s + (t.type === 'income' ? 1 : -1) * Number(t.amount), 0)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Transactions</h1>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => setShowFilters(v => !v)}>
            <Filter size={16} className="mr-1" /> Filters
          </Button>
          <Button size="sm" onClick={() => { setShowModal(true); setErrors({}); setForm(defaultForm) }}>
            <Plus size={16} className="mr-1" /> Add
          </Button>
        </div>
      </div>

      {alert && <Alert type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      {showFilters && (
        <Card>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="text-xs text-[var(--text-secondary)] mb-1 block">Type</label>
              <select className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] text-sm" value={filters.type} onChange={e => setFilters(f => ({...f, type: e.target.value}))}>
                <option value="">All</option>
                <option value="income">Income</option>
                <option value="expense">Expense</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-[var(--text-secondary)] mb-1 block">Category</label>
              <select className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] text-sm" value={filters.category} onChange={e => setFilters(f => ({...f, category: e.target.value}))}>
                <option value="">All</option>
                {[...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES].filter((v, i, a) => a.indexOf(v) === i).map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
            <Input label="From" type="date" value={filters.dateFrom} onChange={e => setFilters(f => ({...f, dateFrom: e.target.value}))} />
            <Input label="To" type="date" value={filters.dateTo} onChange={e => setFilters(f => ({...f, dateTo: e.target.value}))} />
          </div>
          <Button variant="ghost" size="sm" className="mt-2" onClick={() => setFilters({ type: '', category: '', dateFrom: '', dateTo: '' })}>
            <X size={14} className="mr-1" /> Clear
          </Button>
        </Card>
      )}

      <Card>
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm text-[var(--text-secondary)]">{filtered.length} transaction{filtered.length !== 1 ? 's' : ''}</p>
          <p className={`text-sm font-semibold ${totalFiltered >= 0 ? 'text-green-400' : 'text-red-400'}`}>Net: {formatCurrency(totalFiltered)}</p>
        </div>
        {loading ? (
          <LoadingSpinner />
        ) : filtered.length === 0 ? (
          <p className="text-center text-[var(--text-secondary)] py-8">No transactions found.</p>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {filtered.map(tx => (
              <div key={tx.id} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                <div className="flex items-center gap-3">
                  <div className={`w-2 h-2 rounded-full flex-shrink-0 ${tx.type === 'income' ? 'bg-green-400' : 'bg-red-400'}`} />
                  <div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">{tx.category}</p>
                    {tx.description && <p className="text-xs text-[var(--text-secondary)]">{tx.description}</p>}
                    <p className="text-xs text-[var(--text-secondary)]">{new Date(tx.date).toLocaleDateString()}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`text-sm font-semibold ${tx.type === 'income' ? 'text-green-400' : 'text-red-400'}`}>
                    {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
                  </span>
                  <button onClick={() => handleDelete(tx.id)} className="text-[var(--text-secondary)] hover:text-red-400 transition-colors p-1">
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Add Transaction">
        <form onSubmit={handleAdd} className="space-y-4">
          <div>
            <label className="text-sm text-[var(--text-secondary)] mb-2 block">Type</label>
            <div className="flex gap-2">
              {['income', 'expense'].map(t => (
                <button key={t} type="button" onClick={() => setForm(f => ({...f, type: t, category: ''}))}
                  className={`flex-1 py-2 rounded-lg border text-sm font-medium capitalize transition-colors ${form.type === t ? 'border-[var(--accent)] bg-[var(--surface2)] text-[var(--text-primary)]' : 'border-[var(--border)] text-[var(--text-secondary)]'}`}>
                  {t}
                </button>
              ))}
            </div>
          </div>
          <Input label="Amount" type="number" step="0.01" min="0.01" placeholder="0.00" value={form.amount} onChange={e => setForm(f => ({...f, amount: e.target.value}))} error={errors.amount} />
          <div>
            <label className="text-sm text-[var(--text-secondary)] mb-1 block">Category</label>
            <select className={`w-full px-3 py-2 rounded-lg border ${errors.category ? 'border-red-500' : 'border-[var(--border)]'} bg-[var(--surface)] text-[var(--text-primary)] text-sm`} value={form.category} onChange={e => setForm(f => ({...f, category: e.target.value}))}>
              <option value="">Select category</option>
              {categories.map(c => <option key={c}>{c}</option>)}
            </select>
            {errors.category && <p className="text-xs text-red-500 mt-1">{errors.category}</p>}
          </div>
          <Input label="Description (optional)" placeholder="Brief description..." value={form.description} onChange={e => setForm(f => ({...f, description: e.target.value}))} />
          <Input label="Date" type="date" value={form.date} onChange={e => setForm(f => ({...f, date: e.target.value}))} error={errors.date} />
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit" className="flex-1" loading={submitting}>Add Transaction</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
