import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import Sidebar from './Sidebar'
import MobileNav from './MobileNav'
import OnboardingWizard from '../onboarding/OnboardingWizard'
import OfflineIndicator from '../ui/OfflineIndicator'

export default function Layout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className="h-screen bg-[var(--bg)] flex overflow-hidden">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 flex flex-col overflow-hidden relative">
        <main className="flex-1 overflow-y-auto pb-28 lg:pb-0 px-0 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="h-full"
          >
            {children}
          </motion.div>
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
