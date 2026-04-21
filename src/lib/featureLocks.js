export const FEATURE_LOCK_OPTIONS = [
  { key: 'accounts', label: 'Cuentas', route: '/accounts' },
  { key: 'transactions', label: 'Transacciones', route: '/transactions' },
  { key: 'savings', label: 'Metas de ahorro', route: '/savings' },
  { key: 'debts', label: 'Deudas', route: '/debts' },
  { key: 'charts', label: 'Graficos', route: '/charts' },
  { key: 'report', label: 'Reporte', route: '/report' },
  { key: 'settings', label: 'Configuracion', route: '/settings' },
]

export function getBlockedFeatures(profile) {
  const raw = profile?.financial_profile?.app_preferences?.blocked_features
  return Array.isArray(raw) ? raw.filter((item) => typeof item === 'string') : []
}

export function isFeatureLocked(profile, featureKey) {
  if (!featureKey) return false
  return getBlockedFeatures(profile).includes(featureKey)
}

export function setFeatureLockedOnProfile(profile, featureKey, blocked) {
  const currentProfile = profile && typeof profile === 'object' ? profile : {}
  const financialProfile = currentProfile.financial_profile && typeof currentProfile.financial_profile === 'object'
    ? currentProfile.financial_profile
    : {}
  const appPreferences = financialProfile.app_preferences && typeof financialProfile.app_preferences === 'object'
    ? financialProfile.app_preferences
    : {}

  const currentBlocked = getBlockedFeatures(currentProfile)
  const nextBlocked = blocked
    ? Array.from(new Set([...currentBlocked, featureKey]))
    : currentBlocked.filter((item) => item !== featureKey)

  return {
    ...currentProfile,
    financial_profile: {
      ...financialProfile,
      app_preferences: {
        ...appPreferences,
        blocked_features: nextBlocked,
      },
    },
  }
}