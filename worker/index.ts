import { buildPushPayload, type PushSubscription, type VapidKeys } from '@block65/webcrypto-web-push'

interface Env {
  ASSETS: Fetcher
  DB: D1Database
  PUSH_QUEUE: Queue<PushJob>
  ESV_API_TOKEN: string
  VAPID_SUBJECT: string
  VAPID_PUBLIC_KEY: string
  VAPID_PRIVATE_KEY: string
}

interface PushJob {
  sessionId: string
  type: 'prayer' | 'ending'
  scheduleToken: string
}

interface PushBody {
  installationId?: string
  subscription?: PushSubscription
}

interface SessionBody {
  installationId?: string
  sessionId?: string
  prayerAt?: number
  endsAt?: number
  scheduleToken?: string
}

interface NotificationRow {
  status: string
  installation_id: string
  schedule_token: string | null
  subscription_json: string
}

interface EsvResponse {
  canonical?: string
  passages?: string[]
  query?: string
}

const jsonHeaders = { 'content-type': 'application/json; charset=utf-8' }
const maximumBodyBytes = 16_000
const maximumIdentifierLength = 80
const maximumSessionDelayMs = 31 * 60 * 1000

function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), { status, headers: jsonHeaders })
}

function error(message: string, status = 400): Response {
  return json({ error: message }, status)
}

function verseRowsFromText(text: string): Array<{ id: string; label: string; text: string }> {
  const matches = [...text.matchAll(/\[(\d+[a-z]?)\]\s*/gi)]
  if (!matches.length) return text.trim() ? [{ id: 'verse-1', label: '', text: text.trim() }] : []
  return matches.map((match, index) => verseRow(text, matches, match, index)).filter((verse) => verse.text)
}

function verseRow(text: string, matches: RegExpMatchArray[], match: RegExpMatchArray, index: number) {
  const start = (match.index ?? 0) + match[0].length
  const end = matches[index + 1]?.index ?? text.length
  return {
    id: `verse-${index}-${match[1]}`,
    label: match[1],
    text: text.slice(start, end).replace(/\s+/g, ' ').trim(),
  }
}

function sameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return true
  const requestUrl = new URL(request.url)
  const originUrl = new URL(origin)
  return originUrl.origin === requestUrl.origin || bothLocalhost(originUrl, requestUrl)
}

function bothLocalhost(first: URL, second: URL) {
  return first.hostname === 'localhost' && second.hostname === 'localhost'
}

async function body<T>(request: Request): Promise<T> {
  const length = Number(request.headers.get('content-length') ?? 0)
  if (length > maximumBodyBytes) throw new Error('Request body is too large.')
  return request.json<T>()
}

function scriptureReference(request: Request) {
  return new URL(request.url).searchParams.get('reference')?.trim() ?? ''
}

function validReference(reference: string) {
  return reference.length >= 2 && reference.length <= 80 && /^[\p{L}\d\s:,.–—-]+$/u.test(reference)
}

function esvEndpoint(reference: string) {
  const endpoint = new URL('https://api.esv.org/v3/passage/text/')
  const options: Record<string, string> = {
    q: reference,
    'include-headings': 'false',
    'include-footnotes': 'false',
    'include-crossrefs': 'false',
    'include-short-copyright': 'false',
    'include-passage-references': 'false',
    'include-verse-numbers': 'true',
    'include-first-verse-numbers': 'true',
    'indent-poetry': 'false',
    'indent-paragraphs': '0',
    'line-length': '0',
  }
  Object.entries(options).forEach(([name, value]) => endpoint.searchParams.set(name, value))
  return endpoint
}

async function requestScripture(reference: string, token: string) {
  return fetch(esvEndpoint(reference), { headers: { Authorization: `Token ${token}` } })
}

async function scriptureResponse(response: Response, reference: string) {
  if (response.status === 404) return error('That passage was not found.', 404)
  if (!response.ok) return error('The Scripture service is temporarily unavailable.', 502)

  const data = await response.json<EsvResponse>()
  const text = data.passages?.join('\n').trim()
  if (!text || !data.canonical) return error('That passage was not found.', 404)

  const verses = verseRowsFromText(text)
  return json({
    query: data.query ?? reference,
    canonical: data.canonical,
    text,
    verseCount: Math.max(1, text.match(/\[\d+[a-z]?\]/gi)?.length ?? 1),
    verses,
  })
}

async function scripture(request: Request, env: Env): Promise<Response> {
  const reference = scriptureReference(request)
  if (!validReference(reference)) return error('Enter a Bible reference such as Psalm 23 or John 3:16–18.')
  if (!env.ESV_API_TOKEN) return error('The ESV service has not been configured yet.', 503)
  return scriptureResponse(await requestScripture(reference, env.ESV_API_TOKEN), reference)
}

function validSubscription(data: PushBody) {
  const subscription = data.subscription
  return Boolean(
    data.installationId
    && data.installationId.length <= maximumIdentifierLength
    && subscription?.endpoint?.startsWith('https://')
    && subscription.keys?.p256dh
    && subscription.keys.auth,
  )
}

async function subscribePush(request: Request, env: Env) {
  const data = await body<PushBody>(request)
  if (!validSubscription(data)) return error('The push subscription is invalid.')
  await env.DB.prepare(`INSERT INTO subscriptions (installation_id, subscription_json, updated_at)
    VALUES (?, ?, ?) ON CONFLICT(installation_id) DO UPDATE SET subscription_json = excluded.subscription_json, updated_at = excluded.updated_at`)
    .bind(data.installationId, JSON.stringify(data.subscription), Date.now()).run()
  return json({ ok: true })
}

async function unsubscribePush(request: Request, env: Env) {
  const data = await body<PushBody>(request)
  if (!data.installationId) return error('Installation ID is required.')
  await env.DB.prepare('DELETE FROM subscriptions WHERE installation_id = ?').bind(data.installationId).run()
  return json({ ok: true })
}

async function pushRoutes(request: Request, env: Env, path: string): Promise<Response> {
  if (path === '/api/push/key' && request.method === 'GET') {
    return env.VAPID_PUBLIC_KEY ? json({ publicKey: env.VAPID_PUBLIC_KEY }) : error('Push notifications have not been configured yet.', 503)
  }
  if (!sameOrigin(request)) return error('Cross-origin requests are not allowed.', 403)
  if (path === '/api/push/subscribe' && request.method === 'POST') return subscribePush(request, env)
  if (path === '/api/push/subscribe' && request.method === 'DELETE') return unsubscribePush(request, env)
  return error('Not found.', 404)
}

function invalidSessionIdentifiers(data: SessionBody) {
  return !data.installationId || !data.sessionId || data.installationId.length > maximumIdentifierLength || data.sessionId.length > maximumIdentifierLength
}

function invalidScheduleMessage(data: SessionBody, now: number) {
  if (!Number.isFinite(data.endsAt) || data.endsAt! <= now || data.endsAt! > now + maximumSessionDelayMs) return 'The session ending time is invalid.'
  if (data.prayerAt != null && (!Number.isFinite(data.prayerAt) || data.prayerAt <= now || data.prayerAt >= data.endsAt!)) return 'The prayer time is invalid.'
}

async function cancelSession(data: SessionBody, env: Env) {
  await env.DB.prepare("UPDATE notification_sessions SET status = 'cancelled' WHERE session_id = ? AND installation_id = ?")
    .bind(data.sessionId, data.installationId).run()
  return json({ ok: true })
}

async function hasPushSubscription(installationId: string, env: Env) {
  const subscription = await env.DB.prepare('SELECT installation_id FROM subscriptions WHERE installation_id = ?').bind(installationId).first()
  return Boolean(subscription)
}

async function saveNotificationSchedule(data: SessionBody, scheduleToken: string, now: number, env: Env) {
  await env.DB.prepare(`INSERT INTO notification_sessions (session_id, installation_id, prayer_at, ends_at, status, created_at, schedule_token)
    VALUES (?, ?, ?, ?, 'active', ?, ?) ON CONFLICT(session_id) DO UPDATE SET installation_id = excluded.installation_id, prayer_at = excluded.prayer_at, ends_at = excluded.ends_at, status = 'active', schedule_token = excluded.schedule_token`)
    .bind(data.sessionId, data.installationId, data.prayerAt ?? null, data.endsAt, now, scheduleToken).run()
}

function delaySeconds(timestamp: number, now: number) {
  return Math.max(0, Math.floor((timestamp - now) / 1000))
}

async function enqueueNotifications(data: SessionBody, scheduleToken: string, now: number, env: Env) {
  if (data.prayerAt) {
    await env.PUSH_QUEUE.send(
      { sessionId: data.sessionId!, type: 'prayer', scheduleToken },
      { delaySeconds: delaySeconds(data.prayerAt, now) },
    )
  }
  await env.PUSH_QUEUE.send(
    { sessionId: data.sessionId!, type: 'ending', scheduleToken },
    { delaySeconds: delaySeconds(data.endsAt!, now) },
  )
}

async function scheduleSession(data: SessionBody, env: Env) {
  const now = Date.now()
  const invalidMessage = invalidScheduleMessage(data, now)
  if (invalidMessage) return error(invalidMessage)
  if (!await hasPushSubscription(data.installationId!, env)) return error('Enable notifications before scheduling a session.', 409)

  const scheduleToken = data.scheduleToken && data.scheduleToken.length <= maximumIdentifierLength ? data.scheduleToken : crypto.randomUUID()
  await saveNotificationSchedule(data, scheduleToken, now, env)
  await enqueueNotifications(data, scheduleToken, now, env)
  return json({ ok: true })
}

async function sessionRoutes(request: Request, env: Env, path: string): Promise<Response> {
  if (!sameOrigin(request)) return error('Cross-origin requests are not allowed.', 403)
  const data = await body<SessionBody>(request)
  if (invalidSessionIdentifiers(data)) return error('Session identifiers are invalid.')
  if (path === '/api/sessions/cancel' && request.method === 'POST') return cancelSession(data, env)
  if (path === '/api/sessions/schedule' && request.method === 'POST') return scheduleSession(data, env)
  return error('Not found.', 404)
}

async function serveAsset(request: Request, env: Env): Promise<Response> {
  const response = await env.ASSETS.fetch(request)
  const wantsApplicationShell = response.status === 404 && request.method === 'GET' && request.headers.get('accept')?.includes('text/html')
  if (!wantsApplicationShell) return response
  return env.ASSETS.fetch(new Request(new URL('/', request.url), request))
}

async function activeNotification(job: PushJob, env: Env) {
  return env.DB.prepare(`SELECT n.status, n.installation_id, n.schedule_token, s.subscription_json
    FROM notification_sessions n JOIN subscriptions s ON s.installation_id = n.installation_id
    WHERE n.session_id = ?`).bind(job.sessionId).first<NotificationRow>()
}

function notificationContent(job: PushJob) {
  if (job.type === 'prayer') {
    return { title: 'A time to pray', body: 'Bring the day before God. Give thanks, speak honestly, and listen.', url: `/session/${job.sessionId}`, tag: `prayer-${job.sessionId}` }
  }
  return { title: 'Your quiet time is complete', body: 'There is no rush. Finish your notes and save when you are ready.', url: `/session/${job.sessionId}`, tag: `ending-${job.sessionId}` }
}

function vapidKeys(env: Env): VapidKeys {
  return { subject: env.VAPID_SUBJECT, publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY }
}

async function deliverPush(job: PushJob, row: NotificationRow, env: Env) {
  const subscription = JSON.parse(row.subscription_json) as PushSubscription
  const payload = await buildPushPayload(
    { data: JSON.stringify(notificationContent(job)), options: { ttl: 120 } },
    subscription,
    vapidKeys(env),
  )
  return { response: await fetch(subscription.endpoint, payload), subscription }
}

async function recordPushOutcome(job: PushJob, row: NotificationRow, response: Response, env: Env) {
  if (response.status === 404 || response.status === 410) {
    await env.DB.prepare('DELETE FROM subscriptions WHERE installation_id = ?').bind(row.installation_id).run()
  }
  if (job.type === 'ending') {
    await env.DB.prepare("UPDATE notification_sessions SET status = 'complete' WHERE session_id = ?").bind(job.sessionId).run()
  }
}

async function sendPush(job: PushJob, env: Env): Promise<void> {
  const row = await activeNotification(job, env)
  if (!row || row.status !== 'active' || row.schedule_token !== job.scheduleToken) return
  const { response } = await deliverPush(job, row, env)
  await recordPushOutcome(job, row, response, env)
}

async function routeRequest(request: Request, env: Env) {
  const path = new URL(request.url).pathname
  if (path === '/api/scripture' && request.method === 'GET') return scripture(request, env)
  if (path.startsWith('/api/push/')) return pushRoutes(request, env, path)
  if (path.startsWith('/api/sessions/')) return sessionRoutes(request, env, path)
  if (path.startsWith('/api/')) return error('Not found.', 404)
  return serveAsset(request, env)
}

async function processQueueMessage(message: Message<PushJob>, env: Env) {
  try {
    await sendPush(message.body, env)
    message.ack()
  } catch (reason) {
    console.error(reason)
    message.retry({ delaySeconds: 30 })
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      return await routeRequest(request, env)
    } catch (reason) {
      console.error(reason)
      return error(reason instanceof Error ? reason.message : 'Unexpected server error.', 500)
    }
  },
  async queue(batch: MessageBatch<PushJob>, env: Env): Promise<void> {
    for (const message of batch.messages) await processQueueMessage(message, env)
  },
} satisfies ExportedHandler<Env, PushJob>
