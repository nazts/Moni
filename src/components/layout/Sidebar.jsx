import { NavLink } from 'react-router-dom'
import { LayoutDashboard, ArrowLeftRight, Target, CreditCard, BarChart2, Settings, X, Shield, Globe, Coins, Sun, Moon, LogOut, FileText, Wallet, Lock } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useSettings } from '../../context/SettingsContext'
import { useTheme } from '../../context/ThemeContext'
import { useTranslation } from 'react-i18next'
import LanguagePicker from '../ui/LanguagePicker'
import LogoMark from '../ui/LogoMark'
import { isFeatureLocked } from '../../lib/featureLocks'

export default function Sidebar({ open, onClose }) {
  const { user, profile, isAdmin, signOut } = useAuth()
  const { t } = useTranslation()
  const { language, setLanguage } = useSettings()
  const { theme, toggleTheme } = useTheme()

  const mainLinks = [
    { to: '/', label: 'Inicio', icon: LayoutDashboard, featureKey: null },
    { to: '/accounts', label: t('accounts_module') || 'Cuentas', icon: Wallet, featureKey: 'accounts' },
    { to: '/transactions', label: t('transactions'), icon: ArrowLeftRight, featureKey: 'transactions' },
    { to: '/charts', label: t('charts'), icon: BarChart2, featureKey: 'charts' },
  ]

  const financeLinks = [
    { to: '/savings', label: t('savings'), icon: Target, featureKey: 'savings' },
    { to: '/debts', label: t('debts'), icon: CreditCard, featureKey: 'debts' },
    { to: '/report', label: t('monthly_report') || 'Reporte', icon: FileText, featureKey: 'report' },
    { to: '/settings', label: t('settings'), icon: Settings, featureKey: 'settings' },
  ]

  const managementLinks = [
    { to: '/accounts', label: t('accounts_module') || 'Cuentas', icon: Wallet, featureKey: 'accounts' },
    { to: '/savings', label: t('savings'), icon: Target, featureKey: 'savings' },
    { to: '/report', label: t('monthly_report') || 'Reporte', icon: FileText, featureKey: 'report' },
    { to: '/settings', label: t('settings'), icon: Settings, featureKey: 'settings' },
  ]

  const adminLink = isAdmin ? { to: '/admin', label: t('admin_panel'), icon: Shield } : null

  const userInitials = user?.email ? user.email.substring(0, 2).toUpperCase() : 'U'

  const linkClass = (active, locked = false) =>
    `flex items-center gap-[10px] py-[10px] px-5 cursor-pointer text-[13.5px] transition-all duration-200 border-l-2 active:scale-[0.985] ${
      active
        ? 'text-[var(--sidebar-accent)] border-l-[var(--sidebar-accent)] bg-[rgba(247,225,192,0.08)]'
        : 'text-[var(--sidebar-muted)] border-l-transparent hover:text-[var(--sidebar-text)] hover:bg-[rgba(247,225,192,0.05)] hover:translate-x-0.5'
    } ${locked ? 'opacity-55 pointer-events-none' : ''}`

  const isLocked = (featureKey) => !isAdmin && isFeatureLocked(profile, featureKey)

  return (
    <>
      <div 
        className={`fixed inset-0 bg-black/60 z-30 lg:hidden backdrop-blur-sm transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} 
        onClick={onClose} 
      />
      <aside className={`fixed top-0 left-0 h-full w-[220px] z-40 transform transition-transform duration-200 lg:static lg:transform-none lg:translate-x-0 flex flex-col ${open ? 'translate-x-0' : '-translate-x-full'}`}
        style={{ background: 'var(--sidebar-bg)', borderRight: '1px solid var(--sidebar-border)' }}>
        
        {/* Premium Header Card */}
        <div className="px-3 pt-4 pb-4">
          <div className="flex items-start gap-2">
            <div className="p-3 bg-[rgba(247,225,192,0.05)] rounded-2xl border border-[rgba(247,225,192,0.05)] flex items-center gap-3 flex-1 min-w-0">
              <LogoMark sizeClassName="w-10 h-10 rounded-xl" className="shadow-none" letterClassName="text-[18px]" />
              <div className="flex flex-col min-w-0">
                <span className="text-[18px] font-bold tracking-tight leading-none" style={{ color: 'var(--sidebar-text)' }}>Moni</span>
                <span className="text-[10px] mt-1.5 font-bold uppercase tracking-widest opacity-60" style={{ color: 'var(--sidebar-accent)' }}>v0.4.1.1</span>
              </div>
            </div>

            {/* Mobile close */}
            <button onClick={onClose} className="lg:hidden w-8 h-8 rounded-lg flex items-center justify-center"
              style={{ color: 'var(--sidebar-muted)' }}>
              <X size={19} />
            </button>
          </div>
        </div>

        {/* Main nav */}
        <div className="flex-1 overflow-y-auto">
          <div className="hidden lg:block">
            <div className="text-[10px] uppercase tracking-[1.2px] px-5 pb-2 mt-1" style={{ color: 'var(--sidebar-muted)', opacity: 0.5 }}>Principal</div>
            {mainLinks.map(({ to, icon: Icon, label, featureKey }) => (
              <NavLink key={to} to={to} end={to === '/'} onClick={onClose}
                className={({ isActive }) => linkClass(isActive, isLocked(featureKey))}>
                <Icon size={16} className="opacity-80 flex-shrink-0" />
                <span className="flex-1 min-w-0 truncate">{label}</span>
                {isLocked(featureKey) && <Lock size={12} className="opacity-80" />}
              </NavLink>
            ))}

            <div className="text-[10px] uppercase tracking-[1.2px] px-5 pb-2 mt-4" style={{ color: 'var(--sidebar-muted)', opacity: 0.5 }}>Finanzas</div>
            {financeLinks.map(({ to, icon: Icon, label, featureKey }) => (
              <NavLink key={to} to={to} onClick={onClose}
                className={({ isActive }) => linkClass(isActive, isLocked(featureKey))}>
                <Icon size={16} className="opacity-80 flex-shrink-0" />
                <span className="flex-1 min-w-0 truncate">{label}</span>
                {isLocked(featureKey) && <Lock size={12} className="opacity-80" />}
              </NavLink>
            ))}
          </div>

          <div className="lg:hidden">
            <div className="text-[10px] uppercase tracking-[1.2px] px-5 pb-2 mt-1" style={{ color: 'var(--sidebar-muted)', opacity: 0.5 }}>Gestion</div>
            {managementLinks.map(({ to, icon: Icon, label, featureKey }) => (
              <NavLink key={to} to={to} onClick={onClose}
                className={({ isActive }) => linkClass(isActive, isLocked(featureKey))}>
                <Icon size={16} className="opacity-80 flex-shrink-0" />
                <span className="flex-1 min-w-0 truncate">{label}</span>
                {isLocked(featureKey) && <Lock size={12} className="opacity-80" />}
              </NavLink>
            ))}
          </div>

          {adminLink && (
            <>
              <div className="text-[10px] uppercase tracking-[1.2px] px-5 pb-2 mt-4" style={{ color: 'var(--sidebar-muted)', opacity: 0.5 }}>Sistema</div>
              <NavLink to={adminLink.to} onClick={onClose}
                className={({ isActive }) => linkClass(isActive)}>
                <adminLink.icon size={16} className="opacity-80 flex-shrink-0" />
                <span className="flex-1 min-w-0 truncate">{adminLink.label}</span>
              </NavLink>
            </>
          )}
        </div>

        {/* Quick settings */}
        <div className="px-4 py-3 space-y-2" style={{ borderTop: '1px solid var(--sidebar-border)' }}>
          <div className="flex items-center justify-between text-[12px]" style={{ color: 'var(--sidebar-muted)' }}>
            <span className="flex items-center gap-2"><Globe size={14} /> {t('language')}</span>
            <LanguagePicker value={language} onChange={setLanguage} />
          </div>
          <div className="flex items-center justify-between text-[12px]" style={{ color: 'var(--sidebar-muted)' }}>
            <span className="flex items-center gap-2"><Coins size={14} /> {t('currency')}</span>
            <span className="text-[12px] font-medium" style={{ color: 'var(--sidebar-text)' }}>DOP (RD$)</span>
          </div>
        </div>

        {/* Enhanced User Profile */}
        <div className="px-3 py-4" style={{ borderTop: '1px solid var(--sidebar-border)' }}>
          <div className="p-3 bg-[rgba(247,225,192,0.05)] rounded-2xl border border-[rgba(247,225,192,0.05)]">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center text-[14px] font-bold flex-shrink-0 shadow-lg"
                style={{ background: 'var(--sidebar-accent)', color: 'var(--sidebar-bg)' }}>
                {profile?.first_name ? profile.first_name.substring(0, 1).toUpperCase() : userInitials[0]}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[13.5px] font-bold truncate" style={{ color: 'var(--sidebar-text)' }}>
                  {(() => {
                    const full = profile?.first_name ? `${profile.first_name} ${profile.last_name || ''}`.trim() : user?.email?.split('@')[0] || 'User';
                    return full.length > 20 ? full.substring(0, Math.ceil(full.length / 2)) + '...' : full;
                  })()}
                </div>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <button
                onClick={toggleTheme}
                className="flex-1 h-9 rounded-xl flex items-center justify-center gap-2 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]"
                style={{ background: 'var(--sidebar-bg)', color: 'var(--sidebar-text)', border: '1px solid var(--sidebar-border)' }}
              >
                {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
                <span className="text-[11px] font-medium">{t('theme') || 'Tema'}</span>
              </button>
              <button
                onClick={onClose} // Reached via more menu usually
                className="lg:hidden w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-200 bg-[var(--sidebar-bg)] border border-[var(--sidebar-border)] text-[var(--sidebar-muted)] active:scale-[0.96]"
              >
                <X size={15} />
              </button>
              <button
                onClick={signOut}
                className="w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-200 hover:bg-red-500/10 hover:text-red-500 hover:scale-[1.02] active:scale-[0.98]"
                style={{ background: 'var(--sidebar-bg)', color: 'var(--sidebar-muted)', border: '1px solid var(--sidebar-border)' }}
              >
                <LogOut size={15} />
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  )
}
