import { Suspense, lazy, useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { App as CapacitorApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ThemeProvider } from './context/ThemeContext'
import { SettingsProvider } from './context/SettingsContext'
import { OfflineQueueProvider } from './context/OfflineQueueContext'
import { AnimatePresence } from 'framer-motion'
import { useLocation, useNavigate } from 'react-router-dom'
import { ErrorBoundary } from './components/ErrorBoundary'
import Layout from './components/layout/Layout'
import LoadingSpinner from './components/ui/LoadingSpinner'
import { hasNotificationPermissionPrompted, markNotificationPermissionPrompted, requestNotificationPermissionIfNeeded } from './lib/systemNotifications'
import { registerPushTokenIfPossible } from './lib/pushNotifications'
import { FEATURE_LOCK_OPTIONS, isFeatureLocked } from './lib/featureLocks'

const Login = lazy(() => import('./pages/Auth/Login'))
const Register = lazy(() => import('./pages/Auth/Register'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Accounts = lazy(() => import('./pages/Accounts'))
const Transactions = lazy(() => import('./pages/Transactions'))
const SavingsGoals = lazy(() => import('./pages/SavingsGoals'))
const Debts = lazy(() => import('./pages/Debts'))
const Charts = lazy(() => import('./pages/Charts'))
const Report = lazy(() => import('./pages/Report'))
const Settings = lazy(() => import('./pages/Settings'))
const AdminDashboard = lazy(() => import('./pages/Admin/AdminDashboard'))

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="min-h-screen flex items-center justify-center bg-[var(--bg)]"><LoadingSpinner size="lg" /></div>
  if (!user) return <Navigate to="/login" />
  return <Layout>{children}</Layout>
}

function AdminRoute({ children }) {
  const { user, loading, isAdmin } = useAuth()
  if (loading) return <div className="min-h-screen flex items-center justify-center bg-[var(--bg)]"><LoadingSpinner size="lg" /></div>
  if (!user) return <Navigate to="/login" />
  if (!isAdmin) return <Navigate to="/" />
  return <Layout>{children}</Layout>
}

function PublicRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="min-h-screen flex items-center justify-center bg-[var(--bg)]"><LoadingSpinner size="lg" /></div>
  if (user) return <Navigate to="/" />
  return children
}

function FeatureProtectedRoute({ featureKey, children }) {
  const { profile, isAdmin } = useAuth()

  if (isAdmin || !featureKey) {
    return children
  }

  if (!isFeatureLocked(profile, featureKey)) {
    return children
  }

  const feature = FEATURE_LOCK_OPTIONS.find((item) => item.key === featureKey)

  return (
    <div className="min-h-[45vh] flex items-center justify-center px-4">
      <div className="max-w-md w-full text-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
        <h2 className="text-xl font-semibold text-[var(--text-primary)]">Funcion bloqueada</h2>
        <p className="text-sm text-[var(--text-secondary)] mt-2">
          {`La funcion ${feature?.label || 'seleccionada'} ha sido bloqueada por el administrador.`}
        </p>
      </div>
    </div>
  )
}

function AppRoutes() {
  const location = useLocation()
  return (
    <AnimatePresence mode="wait">
      <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-[var(--bg)]"><LoadingSpinner size="lg" /></div>}>
        <Routes location={location} key={location.pathname}>
          <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
          <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
          <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/accounts" element={<ProtectedRoute><FeatureProtectedRoute featureKey="accounts"><Accounts /></FeatureProtectedRoute></ProtectedRoute>} />
          <Route path="/transactions" element={<ProtectedRoute><FeatureProtectedRoute featureKey="transactions"><Transactions /></FeatureProtectedRoute></ProtectedRoute>} />
          <Route path="/savings" element={<ProtectedRoute><FeatureProtectedRoute featureKey="savings"><SavingsGoals /></FeatureProtectedRoute></ProtectedRoute>} />
          <Route path="/debts" element={<ProtectedRoute><FeatureProtectedRoute featureKey="debts"><Debts /></FeatureProtectedRoute></ProtectedRoute>} />
          <Route path="/charts" element={<ProtectedRoute><FeatureProtectedRoute featureKey="charts"><Charts /></FeatureProtectedRoute></ProtectedRoute>} />
          <Route path="/report" element={<ProtectedRoute><FeatureProtectedRoute featureKey="report"><Report /></FeatureProtectedRoute></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute><FeatureProtectedRoute featureKey="settings"><Settings /></FeatureProtectedRoute></ProtectedRoute>} />
          <Route path="/admin" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </Suspense>
    </AnimatePresence>
  )
}

function BackButtonGuard() {
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    const isNativeAndroid = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
    const EXIT_WINDOW_MS = 1600
    let lastRootBackPressAt = 0

    const ensureRootGuard = () => {
      if (location.pathname !== '/') return
      if (window.history.state?.moniBackGuard) return

      window.history.pushState(
        { ...(window.history.state || {}), moniBackGuard: true },
        '',
        window.location.href
      )
    }

    ensureRootGuard()

    const handlePopState = () => {
      if (window.location.pathname !== '/') {
        return
      }

      ensureRootGuard()
    }

    const handleHardwareBack = (event) => {
      if (!isNativeAndroid) return

      if (window.location.pathname !== '/') {
        event.preventDefault?.()
        if (window.history.length > 1) {
          window.history.back()
        } else {
          navigate('/')
        }
        return
      }

      const now = Date.now()
      const canExit = now - lastRootBackPressAt <= EXIT_WINDOW_MS

      if (canExit) {
        CapacitorApp.exitApp()
        return
      }

      // First back press on root: keep app in foreground.
      event.preventDefault?.()
      ensureRootGuard()
      lastRootBackPressAt = now
    }

    window.addEventListener('popstate', handlePopState)
    document.addEventListener('backbutton', handleHardwareBack)
    return () => {
      window.removeEventListener('popstate', handlePopState)
      document.removeEventListener('backbutton', handleHardwareBack)
    }
  }, [location.pathname, navigate])

  return null
}

function NotificationPermissionGate() {
  const { user, profile } = useAuth()

  useEffect(() => {
    if (!user?.id || !profile?.onboarding_completed) return

    let cancelled = false

    const prompt = async () => {
      if (!hasNotificationPermissionPrompted(user.id)) {
        await requestNotificationPermissionIfNeeded()
        if (!cancelled) {
          markNotificationPermissionPrompted(user.id)
        }
      }

      if (cancelled) return
      await registerPushTokenIfPossible(user.id)
    }

    prompt()

    return () => {
      cancelled = true
    }
  }, [profile?.onboarding_completed, user?.id])

  return null
}

export default function App() {
  return (
    <ErrorBoundary>
      <SettingsProvider>
        <ThemeProvider>
          <OfflineQueueProvider>
            <AuthProvider>
              <Router>
                <AppRoutes />
                <BackButtonGuard />
                <NotificationPermissionGate />
              </Router>
            </AuthProvider>
          </OfflineQueueProvider>
        </ThemeProvider>
      </SettingsProvider>
    </ErrorBoundary>
  )
}
