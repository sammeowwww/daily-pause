import { describe, expect, it } from 'vitest'
import { normalizeSpotifyPlaylistUrl, validScriptureReference } from '../src/lib/validation'

describe('Spotify playlist validation', () => {
  it('normalizes web and app playlist links', () => {
    expect(normalizeSpotifyPlaylistUrl('spotify:playlist:abc123')).toBe('https://open.spotify.com/playlist/abc123')
    expect(normalizeSpotifyPlaylistUrl('https://open.spotify.com/playlist/abc123?si=test')).toBe('https://open.spotify.com/playlist/abc123')
  })

  it('rejects non-playlist links', () => {
    expect(normalizeSpotifyPlaylistUrl('https://open.spotify.com/track/abc123')).toBeNull()
    expect(normalizeSpotifyPlaylistUrl('not a link')).toBeNull()
  })
})

describe('Scripture reference validation', () => {
  it('accepts normal references and rejects markup', () => {
    expect(validScriptureReference('John 3:16–18')).toBe(true)
    expect(validScriptureReference('<script>alert(1)</script>')).toBe(false)
  })
})
