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
import { Sun, Moon, ShieldCheck, Sparkles, ArrowRight } from 'lucide-react'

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
      className="min-h-screen bg-[var(--bg)] flex items-center justify-center p-4 sm:p-6"
    >
      <button onClick={toggleTheme} className="fixed top-4 right-4 p-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors">
        {theme === 'dark' ? <Sun size={18} strokeWidth={1.6} /> : <Moon size={18} strokeWidth={1.6} />}
      </button>
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] rounded-[28px] overflow-hidden border border-[var(--border)] bg-[var(--surface)] shadow-[0_28px_60px_-36px_rgba(0,0,0,0.55)]">
        <div className="relative p-6 sm:p-8 lg:p-10 border-b lg:border-b-0 lg:border-r border-[var(--border)] bg-[linear-gradient(160deg,color-mix(in_srgb,var(--surface2)_88%,transparent),var(--surface))]">
          <div className="absolute -top-16 -left-10 w-44 h-44 rounded-full blur-3xl opacity-25" style={{ background: 'color-mix(in srgb, var(--blue) 26%, transparent)' }} />
          <div className="absolute -bottom-16 -right-8 w-44 h-44 rounded-full blur-3xl opacity-25" style={{ background: 'color-mix(in srgb, var(--green) 22%, transparent)' }} />

          <motion.div 
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.18, type: 'spring', stiffness: 220, damping: 18 }}
            className="relative z-10"
          >
            <div className="inline-flex items-center justify-center mb-5">
              <LogoMark sizeClassName="w-14 h-14 rounded-[18px]" letterClassName="text-[22px]" />
            </div>
            <div className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 border border-[var(--border)] bg-[var(--surface)] text-[11px] uppercase tracking-[1.2px] text-[var(--text-secondary)] mb-5">
              <Sparkles size={13} strokeWidth={1.6} className="text-[var(--accent)]" />
              Nazt Finance
            </div>

            <h1 className="text-[30px] sm:text-[36px] leading-[1.08] font-semibold text-[var(--text-primary)] tracking-[-0.02em] max-w-[16ch]">
              {t('welcome')}
            </h1>
            <p className="text-[14px] text-[var(--text-secondary)] mt-3 max-w-[38ch]">
              Nazt te ayuda a gestionar tus finanzas con claridad y control en cada movimiento.
            </p>

            <div className="mt-7 space-y-2.5">
              <div className="flex items-center gap-2.5 text-[13px] text-[var(--text-secondary)]">
                <ShieldCheck size={15} strokeWidth={1.6} className="text-[var(--green)]" />
                Organiza ingresos, gastos y metas en un solo lugar
              </div>
              <div className="flex items-center gap-2.5 text-[13px] text-[var(--text-secondary)]">
                <ShieldCheck size={15} strokeWidth={1.6} className="text-[var(--green)]" />
                Recibe recordatorios y alertas de pagos pendientes
              </div>
              <div className="flex items-center gap-2.5 text-[13px] text-[var(--text-secondary)]">
                <ShieldCheck size={15} strokeWidth={1.6} className="text-[var(--green)]" />
                Funciona offline y sincroniza automaticamente al reconectarte
              </div>
            </div>
          </motion.div>
        </div>

        <motion.div 
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="p-6 sm:p-8 lg:p-10"
        >
          <div className="mb-5">
            <h2 className="text-[22px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">{t('sign_in')}</h2>
            <p className="text-[13px] text-[var(--text-secondary)] mt-1">Accede para continuar con tu panel financiero</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <Alert type="error" message={error} onClose={() => setError('')} />}
            <Input label={t('email')} type="email" value={form.email} onChange={e => setForm(f => ({...f, email: e.target.value}))} required placeholder="you@example.com" />
            <Input label={t('password')} type="password" value={form.password} onChange={e => setForm(f => ({...f, password: e.target.value}))} required placeholder="••••••••" />
            <Button type="submit" className="w-full" loading={loading}>
              <span className="inline-flex items-center gap-2">
                {t('sign_in')}
                <ArrowRight size={15} strokeWidth={1.8} />
              </span>
            </Button>
          </form>

          <p className="text-center text-sm text-[var(--text-secondary)] mt-5">
            {t('dont_have_account')}{' '}
            <Link to="/register" className="text-[var(--text-primary)] font-medium hover:underline">{t('sign_up')}</Link>
          </p>
        </motion.div>
      </div>
    </motion.div>
  )
}
