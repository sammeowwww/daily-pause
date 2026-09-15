import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeUntimedSession } from '../src/lib/time'

const mocks = vi.hoisted(() => ({
  putSession: vi.fn(),
}))

vi.mock('../src/lib/db', () => ({
  getSession: vi.fn(async () => makeUntimedSession(1_000)),
  getSettings: vi.fn(async () => ({ id: 'settings', lastDurationSeconds: 600, spotifyPlaylistUrl: '', notificationsEnabled: false, installationId: 'test-device', appearance: 'system', defaultPrayerLeadSeconds: 120 })),
  putSession: mocks.putSession,
  deleteSession: vi.fn(),
  cachePassage: vi.fn(),
  getCachedPassage: vi.fn(),
}))

vi.mock('../src/lib/api', () => ({
  cancelSessionNotifications: vi.fn(),
  scheduleSessionNotifications: vi.fn(),
  fetchScripture: vi.fn(),
}))

import { SessionPage } from '../src/pages/SessionPage'

function renderSession() {
  return render(<MemoryRouter initialEntries={['/session/test']}><Routes><Route path="/session/:id" element={<SessionPage />} /><Route path="/history" element={<h1>Past reflections</h1>} /></Routes></MemoryRouter>)
}

describe('saving a reflection', () => {
  beforeEach(() => mocks.putSession.mockReset())

  it('saves and returns to the complete journal', async () => {
    mocks.putSession.mockResolvedValue(undefined)
    renderSession()
    await userEvent.click(await screen.findByRole('button', { name: 'Save reflection' }))
    expect(await screen.findByRole('heading', { name: 'Past reflections' })).toBeInTheDocument()
  })

  it('stays in the editor and reports a failed save', async () => {
    mocks.putSession.mockRejectedValueOnce(new Error('storage unavailable')).mockResolvedValue(undefined)
    renderSession()
    await userEvent.click(await screen.findByRole('button', { name: 'Save reflection' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be saved')
    expect(screen.getByRole('button', { name: 'Save reflection' })).toBeEnabled()
  })

  it('marks the private-save message for separation from the notes', async () => {
    renderSession()
    expect(await screen.findByText('Saved privately on this device as you type.')).toHaveClass('notes-save-status')
  })
})
