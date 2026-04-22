/* eslint-disable no-restricted-globals */

self.addEventListener('push', (event) => {
  if (!event?.data) return

  let payload = {}
  try {
    payload = event.data.json()
  } catch {
    payload = { notification: { title: 'Moni', body: event.data.text() } }
  }

  const notif = payload.notification || {}
  const data = payload.data || {}
  const title = notif.title || data.title || 'Moni'
  const body = notif.body || data.body || 'Tienes una nueva notificacion'
  const clickUrl = data.click_action || data.url || '/'
  const icon = notif.icon || '/manifest-icon-192.png'

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon,
      data: { clickUrl },
    })
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const clickUrl = event.notification?.data?.clickUrl || '/'

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.navigate(clickUrl)
          return client.focus()
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(clickUrl)
      return null
    })
  )
})
