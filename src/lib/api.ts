import type { AppSettings, ReflectionSession, ScriptureResult } from '../types'

const API_BASE = import.meta.env.VITE_API_BASE ?? ''

async function jsonRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', ...init?.headers },
  })
  const body = (await response.json().catch(() => ({}))) as T & { error?: string }
  if (!response.ok) throw new Error(body.error || 'The request could not be completed.')
  return body
}

export function fetchScripture(reference: string): Promise<ScriptureResult> {
  return jsonRequest(`/api/scripture?reference=${encodeURIComponent(reference)}`)
}

export async function scheduleSessionNotifications(
  session: ReflectionSession,
  settings: AppSettings,
): Promise<void> {
  if (!settings.notificationsEnabled) return
  if (!session.endsAt || session.status === 'paused' || session.mode === 'untimed') return
  await jsonRequest('/api/sessions/schedule', {
    method: 'POST',
    body: JSON.stringify({
      installationId: settings.installationId,
      sessionId: session.id,
      prayerAt: session.prayerAt && session.prayerAt > Date.now() ? session.prayerAt : undefined,
      endsAt: session.endsAt,
      scheduleToken: crypto.randomUUID(),
    }),
  })
}

export async function cancelSessionNotifications(sessionId: string, installationId: string): Promise<void> {
  await jsonRequest('/api/sessions/cancel', {
    method: 'POST',
    body: JSON.stringify({ sessionId, installationId }),
  })
}

function fromBase64Url(value: string): Uint8Array {
  const padding = '='.repeat((4 - (value.length % 4)) % 4)
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))
}

export async function enablePush(settings: AppSettings): Promise<void> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    throw new Error('Push notifications are not supported in this browser.')
  }
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new Error('Notification permission was not granted.')
  const registration = await navigator.serviceWorker.ready
  const { publicKey } = await jsonRequest<{ publicKey: string }>('/api/push/key')
  const existing = await registration.pushManager.getSubscription()
  const subscription = existing ?? await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: fromBase64Url(publicKey) as BufferSource,
  })
  await jsonRequest('/api/push/subscribe', {
    method: 'POST',
    body: JSON.stringify({ installationId: settings.installationId, subscription: subscription.toJSON() }),
  })
}

export async function disablePush(settings: AppSettings): Promise<void> {
  await jsonRequest('/api/push/subscribe', {
    method: 'DELETE',
    body: JSON.stringify({ installationId: settings.installationId }),
  })
  const registration = await navigator.serviceWorker.ready
  await (await registration.pushManager.getSubscription())?.unsubscribe()
}
