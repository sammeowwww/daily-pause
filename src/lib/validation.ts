export function normalizeSpotifyPlaylistUrl(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return ''

  const uriMatch = trimmed.match(/^spotify:playlist:([A-Za-z0-9]+)$/)
  if (uriMatch) return `https://open.spotify.com/playlist/${uriMatch[1]}`

  try {
    const url = new URL(trimmed)
    const match = url.pathname.match(/^\/playlist\/([A-Za-z0-9]+)\/?$/)
    if (!['open.spotify.com', 'spotify.link'].includes(url.hostname) || !match) return null
    return `https://open.spotify.com/playlist/${match[1]}`
  } catch {
    return null
  }
}

export function validScriptureReference(value: string): boolean {
  const trimmed = value.trim()
  return trimmed.length >= 2 && trimmed.length <= 80 && /^[\p{L}\d\s:,.–—-]+$/u.test(trimmed)
}
