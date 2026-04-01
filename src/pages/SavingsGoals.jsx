import { useEffect, useState } from 'react'
import { Plus, Trash2, PlusCircle } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import Card from '../components/ui/Card'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import Modal from '../components/ui/Modal'
import Alert from '../components/ui/Alert'
import LoadingSpinner from '../components/ui/LoadingSpinner'

function formatCurrency(amount) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)
}

export default function SavingsGoals() {
  const { user } = useAuth()
  const [goals, setGoals] = useState([])
  const [loading, setLoading] = useState(true)
  const [showAddGoal, setShowAddGoal] = useState(false)
  const [showContribute, setShowContribute] = useState(null)
  const [form, setForm] = useState({ name: '', target_amount: '', description: '' })
  const [contribution, setContribution] = useState('')
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [alert, setAlert] = useState(null)

  async function fetchGoals() {
    setLoading(true)
    const { data } = await supabase.from('savings_goals').select('*').eq('user_id', user.id).order('created_at', { ascending: false })
    if (data) setGoals(data)
    setLoading(false)
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (user) fetchGoals() }, [user])

  const validateGoal = () => {
    const e = {}
    if (!form.name.trim()) e.name = 'Name is required'
    if (!form.target_amount || Number(form.target_amount) <= 0) e.target_amount = 'Enter a valid positive amount'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleAddGoal = async (e) => {
    e.preventDefault()
    if (!validateGoal()) return
    setSubmitting(true)
    const { error } = await supabase.from('savings_goals').insert({
      user_id: user.id,
      name: form.name.trim(),
      target_amount: Number(form.target_amount),
      description: form.description.trim(),
      current_amount: 0,
    })
    if (error) setAlert({ type: 'error', message: error.message })
    else {
      setAlert({ type: 'success', message: 'Goal created!' })
      setShowAddGoal(false)
      setForm({ name: '', target_amount: '', description: '' })
      fetchGoals()
    }
    setSubmitting(false)
  }

  const handleContribute = async (e) => {
    e.preventDefault()
    if (!contribution || Number(contribution) <= 0) return
    const goal = goals.find(g => g.id === showContribute)
    if (!goal) return
    setSubmitting(true)
    const newAmount = Number(goal.current_amount) + Number(contribution)
    const { error } = await supabase.from('savings_goals').update({ current_amount: newAmount }).eq('id', goal.id)
    if (error) setAlert({ type: 'error', message: error.message })
    else {
      setAlert({ type: 'success', message: 'Contribution added!' })
      setShowContribute(null)
      setContribution('')
      fetchGoals()
    }
    setSubmitting(false)
  }

  const handleDelete = async (id) => {
    if (!confirm('Delete this goal?')) return
    const { error } = await supabase.from('savings_goals').delete().eq('id', id)
    if (!error) {
      setGoals(g => g.filter(x => x.id !== id))
      setAlert({ type: 'success', message: 'Goal deleted.' })
    }
  }

  const totalSaved = goals.reduce((s, g) => s + Number(g.current_amount), 0)
  const totalTarget = goals.reduce((s, g) => s + Number(g.target_amount), 0)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Savings Goals</h1>
        <Button size="sm" onClick={() => { setShowAddGoal(true); setErrors({}) }}>
          <Plus size={16} className="mr-1" /> New Goal
        </Button>
      </div>

      {alert && <Alert type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      {!loading && goals.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <Card>
            <p className="text-xs text-[var(--text-secondary)] uppercase tracking-wide">Total Saved</p>
            <p className="text-xl font-bold text-green-400 mt-1">{formatCurrency(totalSaved)}</p>
          </Card>
          <Card>
            <p className="text-xs text-[var(--text-secondary)] uppercase tracking-wide">Total Target</p>
            <p className="text-xl font-bold text-[var(--text-primary)] mt-1">{formatCurrency(totalTarget)}</p>
          </Card>
          <Card className="col-span-2 sm:col-span-1">
            <p className="text-xs text-[var(--text-secondary)] uppercase tracking-wide">Overall Progress</p>
            <p className="text-xl font-bold text-blue-400 mt-1">{totalTarget > 0 ? ((totalSaved / totalTarget) * 100).toFixed(1) : 0}%</p>
          </Card>
        </div>
      )}

      {loading ? <LoadingSpinner /> : goals.length === 0 ? (
        <Card className="text-center py-12">
          <p className="text-[var(--text-secondary)]">No savings goals yet.</p>
          <Button size="sm" className="mt-3" onClick={() => setShowAddGoal(true)}>
            <Plus size={14} className="mr-1" /> Create your first goal
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {goals.map(goal => {
            const pct = goal.target_amount > 0 ? Math.min(100, (Number(goal.current_amount) / Number(goal.target_amount)) * 100) : 0
            const remaining = Math.max(0, Number(goal.target_amount) - Number(goal.current_amount))
            return (
              <Card key={goal.id}>
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-[var(--text-primary)]">{goal.name}</h3>
                    {goal.description && <p className="text-xs text-[var(--text-secondary)] mt-0.5">{goal.description}</p>}
                  </div>
                  <button onClick={() => handleDelete(goal.id)} className="text-[var(--text-secondary)] hover:text-red-400 transition-colors p-1">
                    <Trash2 size={15} />
                  </button>
                </div>
                <div className="mb-3">
                  <div className="flex justify-between text-sm mb-1.5">
                    <span className="text-[var(--text-secondary)]">{formatCurrency(goal.current_amount)} saved</span>
                    <span className="font-medium text-[var(--text-primary)]">{formatCurrency(goal.target_amount)} goal</span>
                  </div>
                  <div className="h-3 bg-[var(--surface2)] rounded-full overflow-hidden">
                    <div className="h-full bg-green-500 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="flex justify-between mt-1">
                    <span className="text-xs text-green-400">{pct.toFixed(1)}%</span>
                    <span className="text-xs text-[var(--text-secondary)]">{formatCurrency(remaining)} remaining</span>
                  </div>
                </div>
                {pct < 100 && (
                  <Button variant="secondary" size="sm" className="w-full" onClick={() => { setShowContribute(goal.id); setContribution('') }}>
                    <PlusCircle size={14} className="mr-1" /> Add Contribution
                  </Button>
                )}
                {pct >= 100 && <div className="text-center text-sm text-green-400 font-medium py-1">🎉 Goal Achieved!</div>}
              </Card>
            )
          })}
        </div>
      )}

      <Modal isOpen={showAddGoal} onClose={() => setShowAddGoal(false)} title="New Savings Goal">
        <form onSubmit={handleAddGoal} className="space-y-4">
          <Input label="Goal Name" placeholder="e.g. Emergency Fund" value={form.name} onChange={e => setForm(f => ({...f, name: e.target.value}))} error={errors.name} />
          <Input label="Target Amount" type="number" step="0.01" min="0.01" placeholder="0.00" value={form.target_amount} onChange={e => setForm(f => ({...f, target_amount: e.target.value}))} error={errors.target_amount} />
          <Input label="Description (optional)" placeholder="What is this goal for?" value={form.description} onChange={e => setForm(f => ({...f, description: e.target.value}))} />
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => setShowAddGoal(false)}>Cancel</Button>
            <Button type="submit" className="flex-1" loading={submitting}>Create Goal</Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={!!showContribute}
        onClose={() => setShowContribute(null)}
        title={`Add Contribution - ${goals.find(g => g.id === showContribute)?.name || ''}`}
      >
        <form onSubmit={handleContribute} className="space-y-4">
          <Input label="Amount" type="number" step="0.01" min="0.01" placeholder="0.00" value={contribution} onChange={e => setContribution(e.target.value)} autoFocus />
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => setShowContribute(null)}>Cancel</Button>
            <Button type="submit" className="flex-1" loading={submitting}>Add</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
