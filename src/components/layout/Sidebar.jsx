import { NavLink } from 'react-router-dom'
import { LayoutDashboard, ArrowLeftRight, Target, CreditCard, BarChart2, Settings, X } from 'lucide-react'

const links = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/savings', label: 'Savings Goals', icon: Target },
  { to: '/debts', label: 'Debts', icon: CreditCard },
  { to: '/charts', label: 'Charts', icon: BarChart2 },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export default function Sidebar({ open, onClose }) {
  return (
    <>
      {open && <div className="fixed inset-0 bg-black/50 z-30 lg:hidden" onClick={onClose} />}
      <aside className={`fixed top-0 left-0 h-full w-64 bg-[var(--surface)] border-r border-[var(--border)] z-40 transform transition-transform duration-200 lg:static lg:transform-none lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center justify-between p-4 lg:hidden border-b border-[var(--border)]">
          <span className="font-bold text-[var(--text-primary)]">Menu</span>
          <button onClick={onClose} className="text-[var(--text-secondary)]"><X size={20}/></button>
        </div>
        <div className="lg:pt-6 pt-2">
          <nav className="space-y-1 px-3">
            {/* eslint-disable-next-line no-unused-vars */}
            {links.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[var(--surface2)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--surface2)] hover:text-[var(--text-primary)]'
                  }`
                }
              >
                <Icon size={18} />
                {label}
              </NavLink>
            ))}
          </nav>
        </div>
      </aside>
    </>
  )
}
