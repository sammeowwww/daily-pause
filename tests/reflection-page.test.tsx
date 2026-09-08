import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeUntimedSession } from '../src/lib/time'

const mocks = vi.hoisted(() => ({ putSession: vi.fn() }))
vi.mock('../src/lib/db', () => ({
  getSession: vi.fn(async () => ({ ...makeUntimedSession(1_000), status: 'saved', savedAt: 2_000 })),
  putSession: mocks.putSession,
  deleteSession: vi.fn(),
  cachePassage: vi.fn(),
  getCachedPassage: vi.fn(),
}))
vi.mock('../src/lib/api', () => ({ fetchScripture: vi.fn() }))

import { ReflectionPage } from '../src/pages/ReflectionPage'

function renderReflection() {
  return render(<MemoryRouter initialEntries={['/reflection/test']}><Routes><Route path="/reflection/:id" element={<ReflectionPage />} /><Route path="/history" element={<h1>Past reflections</h1>} /></Routes></MemoryRouter>)
}

describe('saving reflection edits', () => {
  beforeEach(() => mocks.putSession.mockReset())

  it('returns to the journal after saving', async () => {
    mocks.putSession.mockResolvedValue(undefined)
    renderReflection()
    await userEvent.click(await screen.findByRole('button', { name: 'Save changes' }))
    expect(await screen.findByRole('heading', { name: 'Past reflections' })).toBeInTheDocument()
  })

  it('stays on the editor when saving fails', async () => {
    mocks.putSession.mockRejectedValueOnce(new Error('storage unavailable')).mockResolvedValue(undefined)
    renderReflection()
    await userEvent.click(await screen.findByRole('button', { name: 'Save changes' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be saved')
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled()
  })
})
