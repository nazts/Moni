import { Sun, Moon, LogOut, Menu, X } from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'
import { useAuth } from '../../context/AuthContext'

export default function Navbar({ onMenuToggle, menuOpen }) {
  const { theme, toggleTheme } = useTheme()
  const { user, signOut } = useAuth()

  return (
    <nav className="h-16 border-b border-[var(--border)] bg-[var(--surface)] flex items-center justify-between px-4 md:px-6 sticky top-0 z-40">
      <div className="flex items-center gap-3">
        <button onClick={onMenuToggle} className="lg:hidden p-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface2)]">
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-[var(--accent)] flex items-center justify-center">
            <span className="text-white font-bold text-sm">M</span>
          </div>
          <span className="font-bold text-lg text-[var(--text-primary)]">Moni</span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {user && <span className="hidden sm:block text-sm text-[var(--text-secondary)] truncate max-w-[150px]">{user.email}</span>}
        <button onClick={toggleTheme} className="p-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface2)] transition-colors">
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <button onClick={signOut} className="p-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface2)] transition-colors" title="Sign out">
          <LogOut size={18} />
        </button>
      </div>
    </nav>
  )
}
