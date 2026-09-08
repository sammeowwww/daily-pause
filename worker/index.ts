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

const jsonHeaders = { 'content-type': 'application/json; charset=utf-8' }

function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), { status, headers: jsonHeaders })
}

function error(message: string, status = 400): Response {
  return json({ error: message }, status)
}

function verseRowsFromText(text: string): Array<{ id: string; label: string; text: string }> {
  const matches = [...text.matchAll(/\[(\d+[a-z]?)\]\s*/gi)]
  if (!matches.length) return text.trim() ? [{ id: 'verse-1', label: '', text: text.trim() }] : []
  return matches.map((match, index) => {
    const start = (match.index ?? 0) + match[0].length
    const end = matches[index + 1]?.index ?? text.length
    return { id: `verse-${index}-${match[1]}`, label: match[1], text: text.slice(start, end).replace(/\s+/g, ' ').trim() }
  }).filter((verse) => verse.text)
}

function sameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return true
  const requestUrl = new URL(request.url)
  const originUrl = new URL(origin)
  return originUrl.origin === requestUrl.origin || (originUrl.hostname === 'localhost' && requestUrl.hostname === 'localhost')
}

async function body<T>(request: Request): Promise<T> {
  const length = Number(request.headers.get('content-length') ?? 0)
  if (length > 16_000) throw new Error('Request body is too large.')
  return request.json<T>()
}

async function scripture(request: Request, env: Env): Promise<Response> {
  const reference = new URL(request.url).searchParams.get('reference')?.trim() ?? ''
  if (reference.length < 2 || reference.length > 80 || !/^[\p{L}\d\s:,.–—-]+$/u.test(reference)) {
    return error('Enter a Bible reference such as Psalm 23 or John 3:16–18.')
  }
  if (!env.ESV_API_TOKEN) return error('The ESV service has not been configured yet.', 503)
  const endpoint = new URL('https://api.esv.org/v3/passage/text/')
  endpoint.searchParams.set('q', reference)
  endpoint.searchParams.set('include-headings', 'false')
  endpoint.searchParams.set('include-footnotes', 'false')
  endpoint.searchParams.set('include-crossrefs', 'false')
  endpoint.searchParams.set('include-short-copyright', 'false')
  endpoint.searchParams.set('include-passage-references', 'false')
  endpoint.searchParams.set('include-verse-numbers', 'true')
  endpoint.searchParams.set('include-first-verse-numbers', 'true')
  endpoint.searchParams.set('indent-poetry', 'false')
  endpoint.searchParams.set('indent-paragraphs', '0')
  endpoint.searchParams.set('line-length', '0')
  const response = await fetch(endpoint, { headers: { Authorization: `Token ${env.ESV_API_TOKEN}` } })
  if (response.status === 404) return error('That passage was not found.', 404)
  if (!response.ok) return error('The Scripture service is temporarily unavailable.', 502)
  const data = await response.json<{ canonical?: string; passages?: string[]; query?: string }>()
  const text = data.passages?.join('\n').trim()
  if (!text || !data.canonical) return error('That passage was not found.', 404)
  const verseLabels = text.match(/\[\d+[a-z]?\]/gi)
  const verses = verseRowsFromText(text)
  return json({ query: data.query ?? reference, canonical: data.canonical, text, verseCount: Math.max(1, verseLabels?.length ?? 1), verses })
}

async function pushRoutes(request: Request, env: Env, path: string): Promise<Response> {
  if (path === '/api/push/key' && request.method === 'GET') {
    if (!env.VAPID_PUBLIC_KEY) return error('Push notifications have not been configured yet.', 503)
    return json({ publicKey: env.VAPID_PUBLIC_KEY })
  }
  if (!sameOrigin(request)) return error('Cross-origin requests are not allowed.', 403)

  if (path === '/api/push/subscribe' && request.method === 'POST') {
    const data = await body<PushBody>(request)
    const subscription = data.subscription
    if (!data.installationId || data.installationId.length > 80 || !subscription?.endpoint?.startsWith('https://') || !subscription.keys?.p256dh || !subscription.keys.auth) {
      return error('The push subscription is invalid.')
    }
    await env.DB.prepare(`INSERT INTO subscriptions (installation_id, subscription_json, updated_at)
      VALUES (?, ?, ?) ON CONFLICT(installation_id) DO UPDATE SET subscription_json = excluded.subscription_json, updated_at = excluded.updated_at`)
      .bind(data.installationId, JSON.stringify(subscription), Date.now()).run()
    return json({ ok: true })
  }
  if (path === '/api/push/subscribe' && request.method === 'DELETE') {
    const data = await body<PushBody>(request)
    if (!data.installationId) return error('Installation ID is required.')
    await env.DB.prepare('DELETE FROM subscriptions WHERE installation_id = ?').bind(data.installationId).run()
    return json({ ok: true })
  }
  return error('Not found.', 404)
}

async function sessionRoutes(request: Request, env: Env, path: string): Promise<Response> {
  if (!sameOrigin(request)) return error('Cross-origin requests are not allowed.', 403)
  const data = await body<{ installationId?: string; sessionId?: string; prayerAt?: number; endsAt?: number; scheduleToken?: string }>(request)
  if (!data.installationId || !data.sessionId || data.installationId.length > 80 || data.sessionId.length > 80) return error('Session identifiers are invalid.')

  if (path === '/api/sessions/cancel' && request.method === 'POST') {
    await env.DB.prepare("UPDATE notification_sessions SET status = 'cancelled' WHERE session_id = ? AND installation_id = ?")
      .bind(data.sessionId, data.installationId).run()
    return json({ ok: true })
  }

  if (path === '/api/sessions/schedule' && request.method === 'POST') {
    const now = Date.now()
    const scheduleToken = data.scheduleToken && data.scheduleToken.length <= 80 ? data.scheduleToken : crypto.randomUUID()
    if (!Number.isFinite(data.endsAt) || data.endsAt! <= now || data.endsAt! > now + 31 * 60 * 1000) return error('The session ending time is invalid.')
    if (data.prayerAt != null && (!Number.isFinite(data.prayerAt) || data.prayerAt <= now || data.prayerAt >= data.endsAt!)) return error('The prayer time is invalid.')
    const subscription = await env.DB.prepare('SELECT installation_id FROM subscriptions WHERE installation_id = ?').bind(data.installationId).first()
    if (!subscription) return error('Enable notifications before scheduling a session.', 409)
    await env.DB.prepare(`INSERT INTO notification_sessions (session_id, installation_id, prayer_at, ends_at, status, created_at, schedule_token)
      VALUES (?, ?, ?, ?, 'active', ?, ?) ON CONFLICT(session_id) DO UPDATE SET installation_id = excluded.installation_id, prayer_at = excluded.prayer_at, ends_at = excluded.ends_at, status = 'active', schedule_token = excluded.schedule_token`)
      .bind(data.sessionId, data.installationId, data.prayerAt ?? null, data.endsAt, now, scheduleToken).run()
    if (data.prayerAt) await env.PUSH_QUEUE.send({ sessionId: data.sessionId, type: 'prayer', scheduleToken }, { delaySeconds: Math.max(0, Math.floor((data.prayerAt - now) / 1000)) })
    await env.PUSH_QUEUE.send({ sessionId: data.sessionId, type: 'ending', scheduleToken }, { delaySeconds: Math.max(0, Math.floor((data.endsAt! - now) / 1000)) })
    return json({ ok: true })
  }
  return error('Not found.', 404)
}

async function serveAsset(request: Request, env: Env): Promise<Response> {
  const response = await env.ASSETS.fetch(request)
  if (response.status !== 404 || request.method !== 'GET' || !request.headers.get('accept')?.includes('text/html')) return response
  return env.ASSETS.fetch(new Request(new URL('/', request.url), request))
}

async function sendPush(job: PushJob, env: Env): Promise<void> {
  const row = await env.DB.prepare(`SELECT n.status, n.installation_id, n.schedule_token, s.subscription_json
    FROM notification_sessions n JOIN subscriptions s ON s.installation_id = n.installation_id
    WHERE n.session_id = ?`).bind(job.sessionId).first<{ status: string; installation_id: string; schedule_token: string | null; subscription_json: string }>()
  if (!row || row.status !== 'active' || row.schedule_token !== job.scheduleToken) return
  const subscription = JSON.parse(row.subscription_json) as PushSubscription
  const content = job.type === 'prayer'
    ? { title: 'A time to pray', body: 'Bring the day before God. Give thanks, speak honestly, and listen.', url: `/session/${job.sessionId}`, tag: `prayer-${job.sessionId}` }
    : { title: 'Your quiet time is complete', body: 'There is no rush. Finish your notes and save when you are ready.', url: `/session/${job.sessionId}`, tag: `ending-${job.sessionId}` }
  const vapid: VapidKeys = { subject: env.VAPID_SUBJECT, publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY }
  const payload = await buildPushPayload({ data: JSON.stringify(content), options: { ttl: 120 } }, subscription, vapid)
  const response = await fetch(subscription.endpoint, payload)
  if (response.status === 404 || response.status === 410) await env.DB.prepare('DELETE FROM subscriptions WHERE installation_id = ?').bind(row.installation_id).run()
  if (job.type === 'ending') await env.DB.prepare("UPDATE notification_sessions SET status = 'complete' WHERE session_id = ?").bind(job.sessionId).run()
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      const path = new URL(request.url).pathname
      if (path === '/api/scripture' && request.method === 'GET') return scripture(request, env)
      if (path.startsWith('/api/push/')) return pushRoutes(request, env, path)
      if (path.startsWith('/api/sessions/')) return sessionRoutes(request, env, path)
      if (path.startsWith('/api/')) return error('Not found.', 404)
      return serveAsset(request, env)
    } catch (reason) {
      console.error(reason)
      return error(reason instanceof Error ? reason.message : 'Unexpected server error.', 500)
    }
  },
  async queue(batch: MessageBatch<PushJob>, env: Env): Promise<void> {
    for (const message of batch.messages) {
      try {
        await sendPush(message.body, env)
        message.ack()
      } catch (reason) {
        console.error(reason)
        message.retry({ delaySeconds: 30 })
      }
    }
  },
} satisfies ExportedHandler<Env, PushJob>
