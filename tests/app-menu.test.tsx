import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { AppMenu } from '../src/components/AppMenu'

afterEach(cleanup)

describe('application menu', () => {
  it('opens from the Daily Pause mark and closes after navigation', async () => {
    render(<MemoryRouter><AppMenu /></MemoryRouter>)
    expect(screen.queryByRole('navigation', { name: 'App navigation' })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }))
    expect(screen.getByRole('navigation', { name: 'App navigation' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page')

    await userEvent.click(screen.getByRole('link', { name: 'Journal' }))
    expect(screen.queryByRole('navigation', { name: 'App navigation' })).not.toBeInTheDocument()
  })

  it('closes with Escape', async () => {
    render(<MemoryRouter><AppMenu /></MemoryRouter>)
    await userEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }))
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('navigation', { name: 'App navigation' })).not.toBeInTheDocument()
  })
})
