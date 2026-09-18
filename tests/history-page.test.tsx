import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../src/lib/db', () => ({ getSessions: vi.fn(async () => []) }))

import { HistoryPage } from '../src/pages/HistoryPage'
import { getSessions } from '../src/lib/db'
import { makeUntimedSession } from '../src/lib/time'

afterEach(cleanup)

describe('past reflections navigation', () => {
  it('filters entries, announces no results and clears the query', async () => {
    vi.mocked(getSessions).mockResolvedValueOnce([
      { ...makeUntimedSession(1000), id: 'one', status: 'saved', title: 'Gratitude', notes: 'Thankful for today' },
      { ...makeUntimedSession(2000), id: 'two', status: 'saved', title: 'Hope', notes: 'A new beginning' },
    ])
    render(<MemoryRouter><HistoryPage /></MemoryRouter>)
    await screen.findByText('Gratitude')
    const search = screen.getByRole('searchbox', { name: 'Search reflections' })
    await userEvent.type(search, 'thankful')
    expect(screen.getByText('Gratitude')).toBeInTheDocument()
    expect(screen.queryByText('Hope')).not.toBeInTheDocument()
    await userEvent.type(search, ' missing')
    expect(screen.getByRole('heading', { name: 'No matching reflections' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(screen.getByText('Hope')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('2 reflections')
  })
  it('returns home from the floating action', async () => {
    render(<MemoryRouter initialEntries={['/history']}><Routes><Route path="/history" element={<HistoryPage />} /><Route path="/" element={<h1>Home screen</h1>} /></Routes></MemoryRouter>)
    const home = screen.getByRole('link', { name: 'Home' })
    expect(home).toHaveClass('home-fab')
    await userEvent.click(home)
    expect(screen.getByRole('heading', { name: 'Home screen' })).toBeInTheDocument()
  })
})
