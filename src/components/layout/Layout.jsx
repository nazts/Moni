import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'
import MobileNav from './MobileNav'
import OnboardingWizard from '../onboarding/OnboardingWizard'
import OfflineIndicator from '../ui/OfflineIndicator'

export default function Layout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const location = useLocation()
  const year = new Date().getFullYear()

  return (
    <div className="h-[100dvh] bg-[var(--bg)] flex overflow-hidden">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden relative">
        <main className="flex-1 min-h-0 overflow-y-auto pb-24 lg:pb-0 px-0 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 16, scale: 0.985, filter: 'blur(2px)' }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -12, scale: 0.985, filter: 'blur(2px)' }}
              transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
              className="min-h-full flex flex-col"
            >
              <div className="flex-1 min-h-0">
                {children}
              </div>

              <div className="mt-auto px-3 pb-5 pt-2 sm:px-7 hidden sm:block">
                <p className="text-center text-[11px] text-[var(--text-secondary)] opacity-80">
                  {`© ${year} Nazt. Todos los derechos reservados.`}
                </p>
              </div>
            </motion.div>
          </AnimatePresence>
        </main>
        
        {/* Mobile Navigation */}
        <MobileNav isHidden={sidebarOpen} onOpenMenu={() => setSidebarOpen(true)} />
      </div>

      {/* Global Onboarding Overlay */}
      <OnboardingWizard />

      {/* Offline / Sync status pill */}
      <OfflineIndicator />
    </div>
  )
}
