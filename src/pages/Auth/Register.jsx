import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useTheme } from '../../context/ThemeContext'
import { useTranslation } from 'react-i18next'
import { motion } from 'framer-motion'
import Input from '../../components/ui/Input'
import Button from '../../components/ui/Button'
import Alert from '../../components/ui/Alert'
import LogoMark from '../../components/ui/LogoMark'
import { Sun, Moon } from 'lucide-react'

export default function Register() {
  const { signUp } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [alert, setAlert] = useState(null)
  const [loading, setLoading] = useState(false)

  const validate = () => {
    const e = {}
    if (!form.email) e.email = 'Email is required'
    if (!form.password || form.password.length < 6) e.password = 'Password must be at least 6 characters'
    if (form.password !== form.confirm) e.confirm = 'Passwords do not match'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validate()) return
    setLoading(true)
    const { error } = await signUp(form.email, form.password)
    if (error) {
      setAlert({ type: 'error', message: error.message })
    } else {
      setAlert({ type: 'success', message: 'Account created! Check your email to confirm.' })
      setTimeout(() => navigate('/login'), 2000)
    }
    setLoading(false)
  }

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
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
            initial={{ scale: 0, rotate: -180 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ delay: 0.2, type: "spring" }}
            className="mx-auto mb-4 w-fit"
          >
            <LogoMark sizeClassName="w-12 h-12 rounded-2xl" letterClassName="text-[20px]" />
          </motion.div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">{t('create_account')}</h1>
          <p className="text-[var(--text-secondary)] mt-1">{t('start_managing')}</p>
        </div>
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 shadow-lg"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            {alert && <Alert type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}
            <Input label={t('email')} type="email" value={form.email} onChange={e => setForm(f => ({...f, email: e.target.value}))} error={errors.email} placeholder="you@example.com" />
            <Input label={t('password')} type="password" value={form.password} onChange={e => setForm(f => ({...f, password: e.target.value}))} error={errors.password} placeholder={t('min_characters')} />
            <Input label={t('confirm_password')} type="password" value={form.confirm} onChange={e => setForm(f => ({...f, confirm: e.target.value}))} error={errors.confirm} placeholder="••••••••" />
            <Button type="submit" className="w-full" loading={loading}>{t('create_account')}</Button>
          </form>
          <p className="text-center text-sm text-[var(--text-secondary)] mt-4">
            {t('already_have_account')}{' '}
            <Link to="/login" className="text-[var(--text-primary)] font-medium hover:underline">{t('sign_in')}</Link>
          </p>
        </motion.div>
      </div>
    </motion.div>
  )
}
