import { NavLink } from 'react-router-dom'
import { LayoutDashboard, ArrowLeftRight, Target, CreditCard, BarChart2, Settings, X, Shield, Globe, Coins, Sun, Moon, LogOut, FileText } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useSettings } from '../../context/SettingsContext'
import { useTheme } from '../../context/ThemeContext'
import { useTranslation } from 'react-i18next'
import CurrencyPicker from '../ui/CurrencyPicker'

export default function Sidebar({ open, onClose }) {
  const { user, profile, isAdmin, signOut } = useAuth()
  const { t } = useTranslation()
  const { language, setLanguage, currency, setCurrency, supportedCurrencies } = useSettings()
  const { theme, toggleTheme } = useTheme()

  const mainLinks = [
    { to: '/', label: 'Inicio', icon: LayoutDashboard },
    { to: '/transactions', label: t('transactions'), icon: ArrowLeftRight },
    { to: '/charts', label: t('charts'), icon: BarChart2 },
  ]

  const financeLinks = [
    { to: '/savings', label: t('savings'), icon: Target },
    { to: '/debts', label: t('debts'), icon: CreditCard },
    { to: '/report', label: t('monthly_report') || 'Reporte', icon: FileText },
    { to: '/settings', label: t('settings'), icon: Settings },
  ]

  const adminLink = isAdmin ? { to: '/admin', label: t('admin_panel'), icon: Shield } : null

  const userInitials = user?.email ? user.email.substring(0, 2).toUpperCase() : 'U'

    const isActive = ({ isActive }) =>
    `flex items-center gap-[10px] py-[10px] px-5 cursor-pointer text-[13.5px] transition-all duration-150 border-l-2 ${
      isActive
        ? 'border-l-[var(--sidebar-accent)] bg-[rgba(247,225,192,0.08)]'
        : 'border-l-transparent hover:bg-[rgba(247,225,192,0.05)]'
    }`

  const linkClass = (active) =>
    `flex items-center gap-[10px] py-[10px] px-5 cursor-pointer text-[13.5px] transition-all duration-150 border-l-2 ${
      active
        ? 'text-[var(--sidebar-accent)] border-l-[var(--sidebar-accent)] bg-[rgba(247,225,192,0.08)]'
        : 'text-[var(--sidebar-muted)] border-l-transparent hover:text-[var(--sidebar-text)] hover:bg-[rgba(247,225,192,0.05)]'
    }`

  return (
    <>
      <div 
        className={`fixed inset-0 bg-black/60 z-30 lg:hidden backdrop-blur-sm transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} 
        onClick={onClose} 
      />
      <aside className={`fixed top-0 left-0 h-full w-[220px] z-40 transform transition-transform duration-200 lg:static lg:transform-none lg:translate-x-0 flex flex-col ${open ? 'translate-x-0' : '-translate-x-full'}`}
        style={{ background: 'var(--sidebar-bg)', borderRight: '1px solid var(--sidebar-border)' }}>
        
        {/* Logo */}
        <div className="flex items-center gap-[10px] px-5 pt-6 pb-7">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-[16px]"
            style={{ background: 'var(--sidebar-accent)', color: 'var(--sidebar-bg)' }}>M</div>
          <div className="flex flex-col">
            <span className="text-[18px] font-semibold tracking-tight leading-none" style={{ color: 'var(--sidebar-text)' }}>Moni</span>
            <span className="text-[10px] mt-1 font-medium" style={{ color: 'var(--sidebar-accent)' }}>v0.1</span>
          </div>
        </div>

        {/* Mobile close */}
        <button onClick={onClose} className="lg:hidden absolute top-4 right-4" style={{ color: 'var(--sidebar-muted)' }}>
          <X size={20} />
        </button>

        {/* Main nav */}
        <div className="flex-1 overflow-y-auto">
          <div className="text-[10px] uppercase tracking-[1.2px] px-5 pb-2 mt-1" style={{ color: 'var(--sidebar-muted)', opacity: 0.5 }}>Principal</div>
          {mainLinks.map(({ to, icon: Icon, label }) => (
            <NavLink key={to} to={to} end={to === '/'} onClick={onClose}
              className={({ isActive }) => linkClass(isActive)}>
              <Icon size={16} className="opacity-80 flex-shrink-0" />
              {label}
            </NavLink>
          ))}

          <div className="text-[10px] uppercase tracking-[1.2px] px-5 pb-2 mt-4" style={{ color: 'var(--sidebar-muted)', opacity: 0.5 }}>Finanzas</div>
          {financeLinks.map(({ to, icon: Icon, label }) => (
            <NavLink key={to} to={to} onClick={onClose}
              className={({ isActive }) => linkClass(isActive)}>
              <Icon size={16} className="opacity-80 flex-shrink-0" />
              {label}
            </NavLink>
          ))}

          {adminLink && (
            <>
              <div className="text-[10px] uppercase tracking-[1.2px] px-5 pb-2 mt-4" style={{ color: 'var(--sidebar-muted)', opacity: 0.5 }}>Sistema</div>
              <NavLink to={adminLink.to} onClick={onClose}
                className={({ isActive }) => linkClass(isActive)}>
                <adminLink.icon size={16} className="opacity-80 flex-shrink-0" />
                {adminLink.label}
              </NavLink>
            </>
          )}
        </div>

        {/* Quick settings */}
        <div className="px-4 py-3 space-y-2" style={{ borderTop: '1px solid var(--sidebar-border)' }}>
          <div className="flex items-center justify-between text-[12px]" style={{ color: 'var(--sidebar-muted)' }}>
            <span className="flex items-center gap-2"><Globe size={14} /> {t('language')}</span>
            <select value={language} onChange={(e) => setLanguage(e.target.value)}
              style={{ background: 'var(--sidebar-bg)', color: 'var(--sidebar-text)' }}
              className="border-none text-[12px] cursor-pointer focus:outline-none">
              <option value="en">English</option>
              <option value="es">Español</option>
            </select>
          </div>
          <div className="flex items-center justify-between text-[12px]" style={{ color: 'var(--sidebar-muted)' }}>
            <span className="flex items-center gap-2"><Coins size={14} /> {t('currency')}</span>
            <CurrencyPicker value={currency} onChange={setCurrency} />
          </div>
        </div>

        {/* User profile */}
        <div className="px-4 py-3" style={{ borderTop: '1px solid var(--sidebar-border)' }}>
          <div className="flex items-center gap-[10px]">
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-[12px] font-semibold flex-shrink-0"
              style={{ background: 'rgba(247,225,192,0.2)', color: 'var(--sidebar-accent)' }}>
              {profile?.first_name ? profile.first_name.substring(0, 2).toUpperCase() : userInitials}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[13px] font-medium truncate" style={{ color: 'var(--sidebar-text)' }}>{profile?.first_name ? `${profile.first_name} ${profile.last_name || ''}`.trim() : user?.email?.split('@')[0] || 'User'}</div>
              <div className="text-[11px]" style={{ color: 'var(--sidebar-muted)', opacity: 0.6 }}>{t('free_plan')}</div>
            </div>
            {/* Theme toggle */}
            <button
              onClick={toggleTheme}
              title={t('theme')}
              className="w-7 h-7 rounded-lg flex items-center justify-center transition-colors flex-shrink-0"
              style={{ background: 'rgba(247,225,192,0.08)', color: 'var(--sidebar-muted)' }}
            >
              {theme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
            </button>
            {/* Logout */}
            <button
              onClick={signOut}
              title={t('logout')}
              className="w-7 h-7 rounded-lg flex items-center justify-center transition-colors flex-shrink-0"
              style={{ background: 'rgba(247,225,192,0.08)', color: 'var(--sidebar-muted)' }}
            >
              <LogOut size={13} />
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}
