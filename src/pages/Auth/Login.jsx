import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useTheme } from '../../context/ThemeContext'
import { useTranslation } from 'react-i18next'
import { motion } from 'framer-motion'
import Input from '../../components/ui/Input'
import Button from '../../components/ui/Button'
import Alert from '../../components/ui/Alert'
import { Sun, Moon } from 'lucide-react'

export default function Login() {
  const { signIn } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const { t } = useTranslation()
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
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.4 }}
      className="min-h-screen bg-[var(--bg)] flex items-center justify-center p-4"
    >
      <button onClick={toggleTheme} className="fixed top-4 right-4 p-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface2)] transition-colors">
        {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
      </button>
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <motion.div 
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: "spring" }}
            className="w-12 h-12 rounded-2xl bg-[var(--accent)] flex items-center justify-center mx-auto mb-4"
          >
            <span className="text-white font-bold text-xl">M</span>
          </motion.div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">{t('welcome')}</h1>
          <p className="text-[var(--text-secondary)] mt-1">{t('sign_in_to_account')}</p>
        </div>
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 shadow-lg"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <Alert type="error" message={error} onClose={() => setError('')} />}
            <Input label={t('email')} type="email" value={form.email} onChange={e => setForm(f => ({...f, email: e.target.value}))} required placeholder="you@example.com" />
            <Input label={t('password')} type="password" value={form.password} onChange={e => setForm(f => ({...f, password: e.target.value}))} required placeholder="••••••••" />
            <Button type="submit" className="w-full" loading={loading}>{t('sign_in')}</Button>
          </form>
          <p className="text-center text-sm text-[var(--text-secondary)] mt-4">
            {t('dont_have_account')}{' '}
            <Link to="/register" className="text-[var(--text-primary)] font-medium hover:underline">{t('sign_up')}</Link>
          </p>
        </motion.div>
      </div>
    </motion.div>
  )
}
