import { Capacitor } from '@capacitor/core'
import { getApps, initializeApp } from 'firebase/app'
import { getMessaging, getToken, isSupported } from 'firebase/messaging'
import { supabase } from './supabase'
import { requestNotificationPermissionIfNeeded } from './systemNotifications'

const PUSH_TOKEN_STORAGE_PREFIX = 'moni_push_token_'

function getPlatformLabel() {
  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') return 'android'
  return 'web'
}

function getFirebaseConfig() {
  return {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
    measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
  }
}

function hasFirebaseCoreConfig(config) {
  return Boolean(config.apiKey && config.projectId && config.appId && config.messagingSenderId)
}

function readLocalToken(userId) {
  if (!userId || typeof window === 'undefined') return ''
  return localStorage.getItem(`${PUSH_TOKEN_STORAGE_PREFIX}${userId}`) || ''
}

function writeLocalToken(userId, token) {
  if (!userId || !token || typeof window === 'undefined') return
  localStorage.setItem(`${PUSH_TOKEN_STORAGE_PREFIX}${userId}`, token)
}

async function saveTokenOnProfile(userId, token, platform) {
  if (!userId || !token) return

  try {
    const { data: profileData } = await supabase
      .from('profiles')
      .select('financial_profile')
      .eq('id', userId)
      .single()

    const currentFinancialProfile = profileData?.financial_profile && typeof profileData.financial_profile === 'object'
      ? profileData.financial_profile
      : {}

    const currentAppPreferences = currentFinancialProfile.app_preferences && typeof currentFinancialProfile.app_preferences === 'object'
      ? currentFinancialProfile.app_preferences
      : {}

    const existing = Array.isArray(currentAppPreferences.push_tokens)
      ? currentAppPreferences.push_tokens
      : []

    const nextTokens = [
      { token, platform, updated_at: new Date().toISOString() },
      ...existing.filter((row) => row?.token && row.token !== token),
    ].slice(0, 10)

    await supabase
      .from('profiles')
      .update({
        financial_profile: {
          ...currentFinancialProfile,
          app_preferences: {
            ...currentAppPreferences,
            push_tokens: nextTokens,
          },
        },
      })
      .eq('id', userId)
  } catch {
    // Silent fallback: token stays locally.
  }
}

async function getNativeAndroidToken() {
  const { PushNotifications } = await import('@capacitor/push-notifications')

  const permission = await PushNotifications.requestPermissions()
  if (permission.receive !== 'granted') return ''

  return new Promise(async (resolve) => {
    let resolved = false
    let timeoutId = null

    const cleanup = async (regHandle, errHandle) => {
      if (timeoutId) clearTimeout(timeoutId)
      try { await regHandle?.remove?.() } catch { /* noop */ }
      try { await errHandle?.remove?.() } catch { /* noop */ }
    }

    const registrationHandle = await PushNotifications.addListener('registration', async (tokenInfo) => {
      if (resolved) return
      resolved = true
      await cleanup(registrationHandle, registrationErrorHandle)
      resolve(tokenInfo?.value || '')
    })

    const registrationErrorHandle = await PushNotifications.addListener('registrationError', async () => {
      if (resolved) return
      resolved = true
      await cleanup(registrationHandle, registrationErrorHandle)
      resolve('')
    })

    timeoutId = setTimeout(async () => {
      if (resolved) return
      resolved = true
      await cleanup(registrationHandle, registrationErrorHandle)
      resolve('')
    }, 12000)

    await PushNotifications.register()
  })
}

async function getWebFcmToken() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return ''

  const supported = await isSupported().catch(() => false)
  if (!supported) return ''

  const firebaseConfig = getFirebaseConfig()
  const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY

  if (!hasFirebaseCoreConfig(firebaseConfig) || !vapidKey) return ''

  const app = getApps()[0] || initializeApp(firebaseConfig)
  const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js')
  const messaging = getMessaging(app)

  const token = await getToken(messaging, {
    vapidKey,
    serviceWorkerRegistration: registration,
  }).catch(() => '')

  return token || ''
}

export async function registerPushTokenIfPossible(userId) {
  if (!userId) return { ok: false, reason: 'missing-user' }

  const allowed = await requestNotificationPermissionIfNeeded()
  if (!allowed) return { ok: false, reason: 'permission-denied' }

  const platform = getPlatformLabel()
  const currentLocalToken = readLocalToken(userId)

  const token = platform === 'android'
    ? await getNativeAndroidToken()
    : await getWebFcmToken()

  if (!token) return { ok: false, reason: 'token-unavailable', platform }

  if (token === currentLocalToken) {
    return { ok: true, token, platform, unchanged: true }
  }

  writeLocalToken(userId, token)
  await saveTokenOnProfile(userId, token, platform)

  return { ok: true, token, platform, unchanged: false }
}
