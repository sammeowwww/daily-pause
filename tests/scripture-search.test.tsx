import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ScriptureSearch } from '../src/components/ScriptureSearch'
import type { ScriptureResult } from '../src/types'

const mocks = vi.hoisted(() => ({ fetchScripture: vi.fn() }))
vi.mock('../src/lib/api', () => ({ fetchScripture: mocks.fetchScripture }))

beforeEach(() => mocks.fetchScripture.mockReset())
afterEach(cleanup)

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
    expect(onInsertQuote).toHaveBeenCalledWith({
      reference: 'John 3:16–18',
      verses: [expect.objectContaining({ label: '16', text: 'First verse.' }), expect.objectContaining({ label: '18', text: 'Third verse.' })],
    })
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

  it('loads adjacent chapters without saving an unpinned passage', async () => {
    const onSelect = vi.fn()
    mocks.fetchScripture
      .mockResolvedValueOnce({ query: 'John 3', canonical: 'John 3', verseCount: 1, text: '[1] Chapter three.', verses: [{ id: '3-1', label: '1', text: 'Chapter three.' }] })
      .mockResolvedValueOnce({ query: 'John 4', canonical: 'John 4', verseCount: 1, text: '[1] Chapter four.', verses: [{ id: '4-1', label: '1', text: 'Chapter four.' }] })
    render(<ScriptureSearch onSelect={onSelect} onInsertQuote={vi.fn()} />)
    const input = screen.getByRole('combobox', { name: 'Bible reference' })
    await userEvent.type(input, 'John 3')
    await userEvent.click(screen.getByRole('button', { name: 'Search Scripture' }))
    await userEvent.click(await screen.findByRole('button', { name: /1.*Chapter three/ }))
    expect(screen.getByRole('button', { name: 'Add verse to journal' })).toBeInTheDocument()
    await userEvent.click(await screen.findByRole('button', { name: 'Next chapter' }))

    expect(await screen.findByRole('heading', { name: 'John 4' })).toBeInTheDocument()
    expect(onSelect).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: 'Add verse to journal' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save passage with reflection' })).toBeInTheDocument()
  })

  it('replaces a pinned passage after adjacent navigation succeeds', async () => {
    const onSelect = vi.fn()
    mocks.fetchScripture.mockResolvedValueOnce({ query: 'John 4', canonical: 'John 4', verseCount: 1, text: '[1] Chapter four.', verses: [{ id: '4-1', label: '1', text: 'Chapter four.' }] })
    render(<ScriptureSearch selection={{ reference: 'John 3', canonical: 'John 3', verseCount: 1, cachedText: '[1] Chapter three.' }} onSelect={onSelect} />)
    await userEvent.click(screen.getByRole('button', { name: 'Next chapter' }))

    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ reference: 'John 4', canonical: 'John 4' }))
  })

  it('disables navigation at the first and final chapters', () => {
    const { unmount } = render(<ScriptureSearch selection={{ reference: 'Genesis 1', canonical: 'Genesis 1', verseCount: 1, cachedText: '[1] In the beginning.' }} />)
    expect(screen.getByRole('button', { name: 'Previous chapter' })).toBeDisabled()
    unmount()
    render(<ScriptureSearch selection={{ reference: 'Revelation 22', canonical: 'Revelation 22', verseCount: 1, cachedText: '[1] The river of life.' }} />)
    expect(screen.getByRole('button', { name: 'Next chapter' })).toBeDisabled()
  })

  it('retains the current passage and reports a navigation failure', async () => {
    mocks.fetchScripture.mockRejectedValueOnce(new Error('Scripture is unavailable.'))
    render(<ScriptureSearch selection={{ reference: 'Mark 2', canonical: 'Mark 2', verseCount: 1, cachedText: '[1] Chapter two.' }} />)
    await userEvent.click(screen.getByRole('button', { name: 'Next chapter' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Scripture is unavailable.')
    expect(screen.getByRole('button', { name: /1.*Chapter two/ })).toBeInTheDocument()
  })

  it('announces loading and prevents another navigation request while waiting', async () => {
    let resolvePassage!: (passage: ScriptureResult) => void
    mocks.fetchScripture.mockReturnValueOnce(new Promise((resolve) => { resolvePassage = resolve }))
    render(<ScriptureSearch selection={{ reference: 'Luke 4', canonical: 'Luke 4', verseCount: 1, cachedText: '[1] Chapter four.' }} />)
    await userEvent.click(screen.getByRole('button', { name: 'Next chapter' }))

    expect(screen.getByRole('status')).toHaveTextContent('Loading passage')
    expect(screen.getByRole('button', { name: 'Next chapter' })).toBeDisabled()
    resolvePassage({ query: 'Luke 5', canonical: 'Luke 5', verseCount: 1, text: '[1] Chapter five.', verses: [{ id: '5-1', label: '1', text: 'Chapter five.' }] })
    expect(await screen.findByRole('group', { name: 'Luke 5 verse selection' })).toBeInTheDocument()
  })
})
