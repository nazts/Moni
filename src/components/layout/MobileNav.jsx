import { useEffect, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { LayoutDashboard, ArrowLeftRight, BarChart2, Plus, TrendingUp, TrendingDown, Target, Lock, X, Menu } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { motion, AnimatePresence } from 'framer-motion'

export default function MobileNav({ isHidden, onOpenMenu }) {
  const { t } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()

  const tabs = [
    { to: '/', label: 'Inicio', icon: LayoutDashboard },
    { to: '/transactions', label: t('transactions'), icon: ArrowLeftRight },
    { to: '/charts', label: t('charts'), icon: BarChart2 },
  ]

  const quickActions = [
    { key: 'income', label: `+ ${t('income')}`, icon: TrendingUp },
    { key: 'expense', label: `- ${t('expense')}`, icon: TrendingDown },
    { key: 'goal', label: t('goal'), icon: Target },
    { key: 'debt', label: t('debt'), icon: Lock },
  ]
  
  const [keyboardVisible, setKeyboardVisible] = useState(false)
  const [quickOpen, setQuickOpen] = useState(false)

  // Detect when keyboard is active by checking focus on inputs
  useEffect(() => {
    const handleFocus = (e) => {
      const isInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)
      if (isInput) setKeyboardVisible(true)
    }
    const handleBlur = () => setKeyboardVisible(false)

    document.addEventListener('focusin', handleFocus)
    document.addEventListener('focusout', handleBlur)
    return () => {
      document.removeEventListener('focusin', handleFocus)
      document.removeEventListener('focusout', handleBlur)
    }
  }, [])

  useEffect(() => {
    setQuickOpen(false)
  }, [location.pathname])

  const handleQuickAction = (action) => {
    setQuickOpen(false)
    navigate('/', { state: { quickAction: action } })
  }

  const compactLabel = (label) => {
    const text = String(label || '')
    return text.length > 10 ? `${text.slice(0, 9)}...` : text
  }

  return (
    <div 
      className={`lg:hidden fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-[400px] transition-all duration-300 ease-out ${
        (isHidden || keyboardVisible) ? 'translate-y-[200%] opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
      }`}
    >
      <AnimatePresence>
        {quickOpen && (
          <>
            <motion.button
              aria-label="Cerrar acciones"
              className="absolute inset-0 -top-16 rounded-2xl"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setQuickOpen(false)}
              style={{ background: 'color-mix(in srgb, var(--bg) 45%, transparent)' }}
            />

            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="mb-4 rounded-2xl border p-2.5 bg-[var(--surface)] relative"
              style={{ borderColor: 'var(--border)', boxShadow: '0 12px 30px -18px rgba(0,0,0,0.45)' }}
            >
              <div className="grid grid-cols-2 gap-2">
                {quickActions.map((action, idx) => (
                  <motion.button
                    key={action.key}
                    onClick={() => handleQuickAction(action.key)}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.04 }}
                    whileTap={{ scale: 0.97 }}
                    className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-[13px] text-[var(--text-primary)] bg-[var(--surface2)] border border-[var(--border)] hover:border-[var(--text-secondary)] transition-colors"
                  >
                    <action.icon size={15} className="text-[var(--text-secondary)]" />
                    <span className="truncate">{action.label}</span>
                  </motion.button>
                ))}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <div
        className="relative rounded-[24px] border px-2 py-2"
        style={{ 
          background: 'var(--surface)', 
          borderColor: 'var(--border)',
          boxShadow: '0 12px 26px -18px rgba(0,0,0,0.55)'
        }}>
        <div className="grid grid-cols-5 items-end gap-1">
          <NavLink to={tabs[0].to} className={({ isActive }) => `relative overflow-hidden min-h-[52px] rounded-xl flex flex-col items-center justify-center gap-1 text-[11px] transition-all duration-200 border active:scale-[0.98] ${isActive ? 'text-[var(--text-primary)] border-[var(--border)] shadow-[0_10px_20px_-16px_rgba(0,0,0,0.55)]' : 'text-[var(--text-secondary)] border-transparent hover:-translate-y-0.5'}`}>
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="mobile-nav-active-pill"
                    className="absolute inset-0 rounded-xl bg-[var(--surface2)]"
                    transition={{ type: 'spring', stiffness: 460, damping: 36, mass: 0.65 }}
                  />
                )}
                <motion.span
                  initial={false}
                  animate={isActive ? { scale: [1, 1.14, 1.06], y: [0, -1, 0] } : { scale: 1, y: 0 }}
                  transition={{ duration: 0.3, ease: 'easeOut' }}
                  className={`relative z-[1] ${isActive ? 'text-[var(--accent)]' : ''}`}
                >
                  <LayoutDashboard size={19} />
                </motion.span>
                <span className="relative z-[1] max-w-[58px] text-[10.5px] leading-none whitespace-nowrap overflow-hidden text-ellipsis">{compactLabel(tabs[0].label)}</span>
              </>
            )}
          </NavLink>

          <NavLink to={tabs[1].to} className={({ isActive }) => `relative overflow-hidden min-h-[52px] rounded-xl flex flex-col items-center justify-center gap-1 text-[11px] transition-all duration-200 border active:scale-[0.98] ${isActive ? 'text-[var(--text-primary)] border-[var(--border)] shadow-[0_10px_20px_-16px_rgba(0,0,0,0.55)]' : 'text-[var(--text-secondary)] border-transparent hover:-translate-y-0.5'}`}>
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="mobile-nav-active-pill"
                    className="absolute inset-0 rounded-xl bg-[var(--surface2)]"
                    transition={{ type: 'spring', stiffness: 460, damping: 36, mass: 0.65 }}
                  />
                )}
                <motion.span
                  initial={false}
                  animate={isActive ? { scale: [1, 1.14, 1.06], y: [0, -1, 0] } : { scale: 1, y: 0 }}
                  transition={{ duration: 0.3, ease: 'easeOut' }}
                  className={`relative z-[1] ${isActive ? 'text-[var(--accent)]' : ''}`}
                >
                  <ArrowLeftRight size={19} />
                </motion.span>
                <span className="relative z-[1] max-w-[58px] text-[10.5px] leading-none whitespace-nowrap overflow-hidden text-ellipsis">{compactLabel(tabs[1].label)}</span>
              </>
            )}
          </NavLink>

          <div className="flex items-center justify-center pb-1">
            <motion.button
              onClick={() => setQuickOpen(v => !v)}
              whileTap={{ scale: 0.93 }}
              animate={quickOpen ? { rotate: 180 } : { rotate: 0 }}
              transition={{ type: 'spring', stiffness: 350, damping: 22 }}
              className={`w-[54px] h-[54px] rounded-full flex items-center justify-center border-2 ${quickOpen ? 'text-[var(--text-primary)] bg-[var(--surface2)]' : 'text-[var(--text-primary)] bg-[var(--surface)]'}`}
              style={{ borderColor: 'var(--border)', boxShadow: '0 8px 16px -12px rgba(0,0,0,0.45)' }}
              aria-label="Quick actions"
            >
              {quickOpen ? <X size={20} /> : <Plus size={22} />}
            </motion.button>
          </div>

          <NavLink to={tabs[2].to} className={({ isActive }) => `relative overflow-hidden min-h-[52px] rounded-xl flex flex-col items-center justify-center gap-1 text-[11px] transition-all duration-200 border active:scale-[0.98] ${isActive ? 'text-[var(--text-primary)] border-[var(--border)] shadow-[0_10px_20px_-16px_rgba(0,0,0,0.55)]' : 'text-[var(--text-secondary)] border-transparent hover:-translate-y-0.5'}`}>
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="mobile-nav-active-pill"
                    className="absolute inset-0 rounded-xl bg-[var(--surface2)]"
                    transition={{ type: 'spring', stiffness: 460, damping: 36, mass: 0.65 }}
                  />
                )}
                <motion.span
                  initial={false}
                  animate={isActive ? { scale: [1, 1.14, 1.06], y: [0, -1, 0] } : { scale: 1, y: 0 }}
                  transition={{ duration: 0.3, ease: 'easeOut' }}
                  className={`relative z-[1] ${isActive ? 'text-[var(--accent)]' : ''}`}
                >
                  <BarChart2 size={19} />
                </motion.span>
                <span className="relative z-[1] max-w-[58px] text-[10.5px] leading-none whitespace-nowrap overflow-hidden text-ellipsis">{compactLabel(tabs[2].label)}</span>
              </>
            )}
          </NavLink>

          <motion.button
            onClick={onOpenMenu}
            whileTap={{ scale: 0.96 }}
            className="min-h-[52px] rounded-xl flex flex-col items-center justify-center gap-1 text-[11px] transition-colors duration-200 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            aria-label={t('open_menu') || 'Abrir menu'}
          >
            <Menu size={19} />
            <span className="max-w-[58px] text-[10.5px] leading-none whitespace-nowrap overflow-hidden text-ellipsis">{compactLabel(t('menu') || 'Menu')}</span>
          </motion.button>
        </div>
      </div>
    </div>
  )
}
