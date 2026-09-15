import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../src/lib/db', () => ({ getSessions: vi.fn(async () => []) }))

import { HistoryPage } from '../src/pages/HistoryPage'

afterEach(cleanup)

describe('past reflections navigation', () => {
  it('returns home from the floating action', async () => {
    render(<MemoryRouter initialEntries={['/history']}><Routes><Route path="/history" element={<HistoryPage />} /><Route path="/" element={<h1>Home screen</h1>} /></Routes></MemoryRouter>)
    const home = screen.getByRole('link', { name: 'Home' })
    expect(home).toHaveClass('home-fab')
    await userEvent.click(home)
    expect(screen.getByRole('heading', { name: 'Home screen' })).toBeInTheDocument()
  })
})
