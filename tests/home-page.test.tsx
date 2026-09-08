import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { makeSession, makeUntimedSession } from '../src/lib/time'

const mocks = vi.hoisted(() => ({ getSessions: vi.fn(), getUnfinishedSession: vi.fn() }))
vi.mock('../src/lib/db', () => mocks)

import { HomePage } from '../src/pages/HomePage'

describe('calendar-first home', () => {
  it('marks saved days, lists every selected-day entry, and resumes drafts separately', async () => {
    const morning = { ...makeSession(60), id: 'morning', title: 'Morning prayer', status: 'saved' as const, savedAt: new Date().setHours(9, 0, 0, 0) }
    const evening = { ...makeUntimedSession(), id: 'evening', title: 'Evening gratitude', status: 'saved' as const, savedAt: new Date().setHours(18, 0, 0, 0) }
    const draft = { ...makeUntimedSession(), id: 'draft' }
    mocks.getSessions.mockResolvedValue([morning, draft, evening])
    mocks.getUnfinishedSession.mockResolvedValue(draft)

    render(<MemoryRouter><HomePage /></MemoryRouter>)

    expect(await screen.findByRole('link', { name: 'Resume reflection' })).toHaveAttribute('href', '/session/draft')
    expect(screen.getByRole('button', { name: /2 saved reflections/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Morning prayer')).toBeInTheDocument()
    expect(screen.getByText('Evening gratitude')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next week' })).toBeDisabled()
  })
})
