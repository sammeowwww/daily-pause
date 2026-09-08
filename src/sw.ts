/// <reference lib="webworker" />
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching'

declare let self: ServiceWorkerGlobalScope

self.skipWaiting()

precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('push', (event) => {
  const payload = event.data?.json() as { title?: string; body?: string; url?: string; tag?: string } | undefined
  event.waitUntil(self.registration.showNotification(payload?.title ?? 'Daily Pause', {
    body: payload?.body ?? 'Return to your reflection.',
    icon: '/icon.svg',
    badge: '/icon.svg',
    tag: payload?.tag ?? 'daily-pause',
    data: { url: payload?.url ?? '/' },
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL((event.notification.data as { url?: string })?.url ?? '/', self.location.origin).href
  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const existing = clients.find((client) => client.url.startsWith(self.location.origin)) as WindowClient | undefined
    if (existing) {
      await existing.focus()
      return existing.navigate(target)
    }
    return self.clients.openWindow(target)
  })())
})
