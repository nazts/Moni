import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { LayoutDashboard, ArrowLeftRight, Target, Menu } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { motion, AnimatePresence } from 'framer-motion'

export default function MobileNav({ isHidden, onOpenMenu }) {
  const { t } = useTranslation()
  const location = useLocation()

  const tabs = [
    { to: '/', label: 'Inicio', icon: LayoutDashboard },
    { to: '/transactions', label: t('transactions'), icon: ArrowLeftRight },
    { to: '/savings', label: t('savings'), icon: Target },
  ]
  
  const [keyboardVisible, setKeyboardVisible] = useState(false)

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

  return (
    <div 
      className={`lg:hidden fixed bottom-8 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-[400px] transition-all duration-300 ease-out ${
        (isHidden || keyboardVisible) ? 'translate-y-[200%] opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
      }`}
    >
      <div className="flex items-center justify-between px-2 py-2 rounded-[24px] shadow-2xl border"
        style={{ 
          background: 'var(--surface)', 
          borderColor: 'var(--border)',
          boxShadow: '0 20px 40px -10px rgba(0,0,0,0.3)'
        }}>
        
        {tabs.map((tab) => {
          const isActive = location.pathname === tab.to
          return (
            <NavLink 
              key={tab.to} 
              to={tab.to} 
              className="relative flex items-center justify-center py-3 px-5 transition-colors duration-300"
              style={{
                color: isActive ? 'var(--bg)' : 'var(--text-secondary)'
              }}
            >
              {isActive && (
                  <motion.div
                    layoutId="navPill"
                    className="absolute inset-0 bg-[var(--accent)] z-0"
                    style={{ borderRadius: '20px' }}
                    transition={{ type: "spring", stiffness: 400, damping: 30 }}
                  />
              )}
              
              <div className="flex items-center gap-2.5 z-10">
                <tab.icon size={22} strokeWidth={isActive ? 2.5 : 2} />
                <AnimatePresence mode="popLayout" initial={false}>
                  {isActive && (
                    <motion.span 
                      initial={{ opacity: 0, width: 0, x: -12 }}
                      animate={{ opacity: 1, width: 'auto', x: 0 }}
                      exit={{ opacity: 0, width: 0, x: -12 }}
                      transition={{ duration: 0.25, ease: "easeOut" }}
                      className="text-[14px] font-bold whitespace-nowrap overflow-hidden"
                    >
                      {tab.label}
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
            </NavLink>
          )
        })}

        {/* 'More' Button to Open Sidebar */}
        <button 
          onClick={onOpenMenu}
          className="relative flex items-center justify-center transition-all duration-300"
          style={{
            padding: '12px 20px',
            borderRadius: '20px',
            color: 'var(--text-secondary)',
            background: 'transparent'
          }}
        >
          <div className="flex items-center gap-2">
            <Menu size={22} strokeWidth={2} />
          </div>
        </button>

      </div>
    </div>
  )
}
