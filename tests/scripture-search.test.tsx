import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ScriptureSearch } from '../src/components/ScriptureSearch'

const mocks = vi.hoisted(() => ({ fetchScripture: vi.fn() }))
vi.mock('../src/lib/api', () => ({ fetchScripture: mocks.fetchScripture }))

describe('continuous Scripture selection', () => {
  it('shows a bounded chapter picker and immediately loads the chosen chapter', async () => {
    mocks.fetchScripture.mockResolvedValueOnce({ query: 'Psalms 23', canonical: 'Psalm 23', verseCount: 1, text: '[1] The Lord is my shepherd.', verses: [{ id: '23-1', label: '1', text: 'The Lord is my shepherd.' }] })
    render(<ScriptureSearch />)
    const input = screen.getByRole('combobox', { name: 'Bible reference' })
    await userEvent.type(input, 'psalm')
    await userEvent.click(screen.getByRole('option', { name: 'Psalms' }))

    expect(screen.getByRole('group', { name: 'Psalms chapters' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Psalms chapter 150' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Psalms chapter 23' }))
    expect(input).toHaveValue('Psalms 23')
    expect(screen.queryByRole('group', { name: 'Psalms chapters' })).not.toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Psalm 23' })).toBeInTheDocument()
    expect(mocks.fetchScripture).toHaveBeenCalledWith('Psalms 23')
  })

  it('selects non-adjacent whole verses and inserts them into the journal', async () => {
    const onInsertQuote = vi.fn()
    render(<ScriptureSearch selection={{ reference: 'John 3:16-18', canonical: 'John 3:16–18', verseCount: 3, cachedText: '[16] First verse. [17] Second verse. [18] Third verse.' }} onInsertQuote={onInsertQuote} />)

    const first = screen.getByRole('button', { name: /16.*First verse/ })
    const third = screen.getByRole('button', { name: /18.*Third verse/ })
    await userEvent.click(first)
    await userEvent.click(third)

    expect(first).toHaveAttribute('aria-pressed', 'true')
    expect(third).toHaveClass('selected')
    await userEvent.click(screen.getByRole('button', { name: 'Add 2 verses to journal' }))
    expect(onInsertQuote).toHaveBeenCalledWith(expect.stringContaining('[16] First verse.'))
    expect(onInsertQuote).toHaveBeenCalledWith(expect.stringContaining('[18] Third verse.'))
    expect(screen.queryByRole('button', { name: 'Add 2 verses to journal' })).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Added to journal')
  })

  it('toggles a selected verse off', async () => {
    render(<ScriptureSearch selection={{ reference: 'Psalm 1:1', canonical: 'Psalm 1:1', verseCount: 1, cachedText: '[1] Blessed is the man.' }} onInsertQuote={vi.fn()} />)
    const verse = screen.getByRole('button', { name: /1.*Blessed/ })
    await userEvent.click(verse)
    await userEvent.click(verse)
    expect(verse).toHaveAttribute('aria-pressed', 'false')
    expect(screen.queryByRole('button', { name: 'Add verse to journal' })).not.toBeInTheDocument()
  })
})
