import { Capacitor } from '@capacitor/core'

const MONI_NOTIFICATION_ID_MIN = 300000
const MONI_NOTIFICATION_ID_MAX = 399999
const DAILY_REPORT_NOTIFICATION_ID = 390001
const NOTIFICATION_PROMPT_PREFIX = 'moni_notification_prompted_'

function isNativeAndroid() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'
}

function hashText(text) {
  let hash = 0
  const input = String(text || '')
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash << 5) - hash + input.charCodeAt(i)
    hash |= 0
  }
  return Math.abs(hash)
}

function reminderNotificationId(reminder, variant) {
  const hash = hashText(`${reminder?.id || reminder?.title || 'reminder'}_${variant}`)
  return MONI_NOTIFICATION_ID_MIN + (hash % 80000)
}

function buildReminderDate(dueDate, daysBefore = 0) {
  if (!dueDate) return null
  const target = new Date(`${dueDate}T09:00:00`)
  if (Number.isFinite(daysBefore) && daysBefore > 0) {
    target.setDate(target.getDate() - daysBefore)
  }
  if (Number.isNaN(target.getTime())) return null
  return target
}

async function getLocalNotificationsPlugin() {
  const mod = await import('@capacitor/local-notifications')
  return mod.LocalNotifications
}

async function ensurePermissions(LocalNotifications) {
  const status = await LocalNotifications.checkPermissions()
  if (status.display === 'granted') return true
  const req = await LocalNotifications.requestPermissions()
  return req.display === 'granted'
}

export function markNotificationPermissionPrompted(userId) {
  if (!userId || typeof window === 'undefined') return
  localStorage.setItem(`${NOTIFICATION_PROMPT_PREFIX}${userId}`, '1')
}

export function hasNotificationPermissionPrompted(userId) {
  if (!userId || typeof window === 'undefined') return false
  return localStorage.getItem(`${NOTIFICATION_PROMPT_PREFIX}${userId}`) === '1'
}

export async function requestNotificationPermissionIfNeeded() {
  if (isNativeAndroid()) {
    try {
      const LocalNotifications = await getLocalNotificationsPlugin()
      return ensurePermissions(LocalNotifications)
    } catch {
      return false
    }
  }

  if (typeof window !== 'undefined' && 'Notification' in window) {
    if (Notification.permission === 'granted') return true
    if (Notification.permission === 'denied') return false

    try {
      const result = await Notification.requestPermission()
      return result === 'granted'
    } catch {
      return false
    }
  }

  return false
}

async function resetMoniNotifications(LocalNotifications) {
  const pending = await LocalNotifications.getPending()
  const toCancel = (pending.notifications || [])
    .filter((n) => n.id >= MONI_NOTIFICATION_ID_MIN && n.id <= MONI_NOTIFICATION_ID_MAX)
    .map((n) => ({ id: n.id }))

  if (toCancel.length > 0) {
    await LocalNotifications.cancel({ notifications: toCancel })
  }
}

export async function syncAndroidReminderNotifications(reminders = []) {
  if (!isNativeAndroid()) return { scheduled: 0, skipped: reminders.length }

  try {
    const LocalNotifications = await getLocalNotificationsPlugin()
    const allowed = await ensurePermissions(LocalNotifications)
    if (!allowed) return { scheduled: 0, skipped: reminders.length }

    await LocalNotifications.createChannel({
      id: 'moni-reminders',
      name: 'Moni Reminders',
      description: 'Payment and due-date reminders',
      importance: 5,
      visibility: 1,
    })

    await resetMoniNotifications(LocalNotifications)

    const now = Date.now()
    const notifications = []

    for (const reminder of reminders) {
      if (!reminder || reminder.is_done) continue

      const daysBefore = Number(reminder.remind_days_before || 0)
      const triggerDate = buildReminderDate(reminder.due_date, daysBefore)
      if (!triggerDate || triggerDate.getTime() <= now) continue

      notifications.push({
        id: reminderNotificationId(reminder, 'due'),
        title: reminder.title || 'Recordatorio de pago',
        body: `Vence el ${new Date(reminder.due_date).toLocaleDateString()}`,
        schedule: { at: triggerDate, allowWhileIdle: true },
        channelId: 'moni-reminders',
      })
    }

    notifications.push({
      id: DAILY_REPORT_NOTIFICATION_ID,
      title: 'Resumen diario de Moni',
      body: 'Revisa tus movimientos y fechas de pago de hoy.',
      schedule: {
        on: {
          hour: 20,
          minute: 0,
        },
        allowWhileIdle: true,
      },
      channelId: 'moni-reminders',
    })

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications })
    }

    return { scheduled: notifications.length, skipped: Math.max(0, reminders.length - notifications.length) }
  } catch {
    return { scheduled: 0, skipped: reminders.length }
  }
}
