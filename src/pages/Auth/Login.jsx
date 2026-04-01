import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useTheme } from '../../context/ThemeContext'
import Input from '../../components/ui/Input'
import Button from '../../components/ui/Button'
import Alert from '../../components/ui/Alert'
import { Sun, Moon } from 'lucide-react'

export default function Login() {
  const { signIn } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    const { error } = await signIn(form.email, form.password)
    if (error) setError(error.message)
    else navigate('/')
    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center p-4">
      <button onClick={toggleTheme} className="fixed top-4 right-4 p-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface2)]">
        {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
      </button>
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-[var(--accent)] flex items-center justify-center mx-auto mb-4">
            <span className="text-white font-bold text-xl">M</span>
          </div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Welcome to Moni</h1>
          <p className="text-[var(--text-secondary)] mt-1">Sign in to your account</p>
        </div>
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 shadow-lg">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <Alert type="error" message={error} onClose={() => setError('')} />}
            <Input label="Email" type="email" value={form.email} onChange={e => setForm(f => ({...f, email: e.target.value}))} required placeholder="you@example.com" />
            <Input label="Password" type="password" value={form.password} onChange={e => setForm(f => ({...f, password: e.target.value}))} required placeholder="••••••••" />
            <Button type="submit" className="w-full" loading={loading}>Sign In</Button>
          </form>
          <p className="text-center text-sm text-[var(--text-secondary)] mt-4">
            Don&apos;t have an account?{' '}
            <Link to="/register" className="text-[var(--text-primary)] font-medium hover:underline">Sign up</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
