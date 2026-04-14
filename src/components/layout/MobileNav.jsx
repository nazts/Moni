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
  const [compactNav, setCompactNav] = useState(false)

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
    const onResize = () => setCompactNav(window.innerWidth <= 360)
    onResize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  return (
    <div 
      className={`lg:hidden fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-[400px] transition-all duration-300 ease-out ${
        (isHidden || keyboardVisible) ? 'translate-y-[200%] opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
      }`}
    >
      <div className="flex items-center justify-between px-2 py-2 rounded-[26px] border shadow-2xl overflow-hidden"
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
              className={`relative flex items-center justify-center min-h-[52px] overflow-hidden transition-all duration-200 ${isActive ? (compactNav ? 'px-4.5 min-w-[104px]' : 'px-8 min-w-[168px]') : (compactNav ? 'px-2.5 min-w-[44px] mx-0.5' : 'px-5.5 min-w-[58px] mx-0.5')}`}
              style={{
                color: isActive ? 'var(--bg)' : 'var(--text-secondary)'
              }}
            >
              {isActive && (
                  <motion.div
                    layoutId="navPill"
                    className="absolute inset-[2px] bg-[var(--accent)] z-0 pointer-events-none"
                    style={{ borderRadius: '22px' }}
                    transition={{ type: "spring", stiffness: 520, damping: 44, mass: 0.6 }}
                  />
              )}
              
              <div className={`flex items-center z-10 ${isActive ? (compactNav ? 'gap-2' : 'gap-3.5') : (compactNav ? 'gap-1.5' : 'gap-2.5')}`}>
                <tab.icon size={compactNav ? 21 : 24} strokeWidth={isActive ? 2.5 : 2} />
                <AnimatePresence mode="popLayout" initial={false}>
                  {isActive && (
                    <motion.span 
                      initial={{ opacity: 0, width: 0, x: -5 }}
                      animate={{ opacity: 1, width: 'auto', x: 0 }}
                      exit={{ opacity: 0, width: 0, x: -5 }}
                      transition={{ duration: 0.16, ease: "easeOut" }}
                      className={`font-bold whitespace-nowrap overflow-hidden text-ellipsis pr-1 ${compactNav ? 'text-[12.5px] max-w-[68px]' : 'text-[15px] max-w-[118px]'}`}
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
            padding: compactNav ? '12px 12px' : '13px 21px',
            borderRadius: '22px',
            color: 'var(--text-secondary)',
            background: 'transparent'
          }}
        >
          <div className="flex items-center gap-2">
            <Menu size={compactNav ? 21 : 24} strokeWidth={2} />
          </div>
        </button>

      </div>
    </div>
  )
}
