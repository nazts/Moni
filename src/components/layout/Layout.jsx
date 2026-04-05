import { useState } from 'react'
import Sidebar from './Sidebar'
import MobileNav from './MobileNav'
import OnboardingWizard from '../onboarding/OnboardingWizard'

export default function Layout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className="h-screen bg-[var(--bg)] flex overflow-hidden">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 flex flex-col overflow-hidden relative">
        <main className="flex-1 overflow-y-auto pb-24 lg:pb-0">
          {children}
        </main>
        
        {/* Mobile Navigation */}
        <MobileNav isHidden={sidebarOpen} onOpenMenu={() => setSidebarOpen(true)} />
      </div>

      {/* Global Onboarding Overlay */}
      <OnboardingWizard />
    </div>
  )
}
