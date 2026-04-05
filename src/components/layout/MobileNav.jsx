import { NavLink, useLocation } from 'react-router-dom'
import { LayoutDashboard, ArrowLeftRight, Target, Menu } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export default function MobileNav({ isHidden, onOpenMenu }) {
  const { t } = useTranslation()
  const location = useLocation()

  const tabs = [
    { to: '/', label: 'Inicio', icon: LayoutDashboard },
    { to: '/transactions', label: t('transactions'), icon: ArrowLeftRight },
    { to: '/savings', label: t('savings'), icon: Target },
  ]

  return (
    <div 
      className={`lg:hidden fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-[90%] max-w-[360px] transition-all duration-300 ease-out ${
        isHidden ? 'translate-y-[150%] opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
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
              className="relative flex items-center justify-center transition-all duration-300"
              style={{
                padding: isActive ? '8px 16px' : '10px 16px',
                borderRadius: '18px',
                background: isActive ? 'var(--accent)' : 'transparent',
                color: isActive ? 'var(--bg)' : 'var(--text-secondary)'
              }}
            >
              <div className="flex items-center gap-2">
                <tab.icon size={20} strokeWidth={isActive ? 2.5 : 2} />
                {isActive && (
                  <span className="text-[13px] font-semibold whitespace-nowrap overflow-hidden transition-all duration-300 animate-in fade-in zoom-in-95">
                    {tab.label}
                  </span>
                )}
              </div>
            </NavLink>
          )
        })}

        {/* 'More' Button to Open Sidebar */}
        <button 
          onClick={onOpenMenu}
          className="relative flex items-center justify-center transition-all duration-300"
          style={{
            padding: '10px 16px',
            borderRadius: '18px',
            color: 'var(--text-secondary)',
            background: 'transparent'
          }}
        >
          <div className="flex items-center gap-2">
            <Menu size={20} strokeWidth={2} />
          </div>
        </button>

      </div>
    </div>
  )
}
