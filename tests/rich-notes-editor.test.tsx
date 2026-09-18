import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NotesEditor } from '../src/components/NotesEditor'
import { useReflectionEditor, type NotesUpdate } from '../src/hooks/useReflectionEditor'
import { makeUntimedSession } from '../src/lib/time'
import { notesText, parseNotesDocument } from '../src/lib/notes'
import type { ReflectionSession, ScriptureQuote } from '../src/types'

const quote: ScriptureQuote = { reference: 'John 3:16', verses: [{ id: 'v16', label: '16', text: 'A selected verse.' }] }
let controls: ReturnType<typeof useReflectionEditor>

function Harness({ session, changed = vi.fn() }: { session: ReflectionSession; changed?: (patch: NotesUpdate) => void }) {
  controls = useReflectionEditor(session, changed)
  return <NotesEditor editor={controls.editor} />
}

function currentText() {
  return notesText(parseNotesDocument({ ...controls.editor!.getJSON(), version: 1 }))
}

afterEach(cleanup)

describe('reflection editor', () => {
  it('preserves pasted webpage text while excluding unsupported HTML', () => {
    render(<Harness session={makeUntimedSession(1000)} />)
    act(() => {
      controls.editor!.view.pasteHTML('<p>Copied <strong>formatted</strong> note.</p><script>alert(1)</script><img src=x onerror=alert(1)>', new Event('paste') as ClipboardEvent)
    })
    expect(currentText()).toBe('Copied formatted note.')
    expect(controls.editor!.getHTML()).not.toMatch(/script|onerror|<img/)
  })
  it('inserts a structured quote, places the caret below it and survives timer rerenders', async () => {
    const session = makeUntimedSession(1000)
    const changed = vi.fn()
    const view = render(<Harness session={session} changed={changed} />)
    act(() => controls.insertQuote(quote))
    expect(await screen.findByRole('button', { name: /Quote: John 3:16/ })).toHaveTextContent('A selected verse.')
    expect(currentText()).not.toContain('>')
    expect(controls.editor!.state.selection.$from.parent.type.name).toBe('paragraph')
    act(() => { controls.editor!.commands.insertContent('My response') })
    expect(currentText()).toContain('My response')
    const editor = controls.editor
    const position = editor!.state.selection.from
    view.rerender(<Harness session={{ ...session, updatedAt: 2000 }} changed={changed} />)
    expect(controls.editor).toBe(editor)
    expect(controls.editor!.state.selection.from).toBe(position)
    expect(currentText()).toContain('My response')
    expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({ notesDocument: expect.objectContaining({ version: 1 }) }))
  })

  it('replaces selected writing and keeps surrounding text', () => {
    render(<Harness session={{ ...makeUntimedSession(1000), notes: 'Before replace after' }} />)
    act(() => {
      controls.editor!.commands.setTextSelection({ from: 8, to: 15 })
      controls.insertQuote(quote)
    })
    expect(currentText()).toContain('Before ')
    expect(currentText()).toContain(' after')
    expect(currentText()).not.toContain('replace')
  })

  it('closes without changing content and deletes only the chosen bundle', async () => {
    render(<Harness session={{ ...makeUntimedSession(1000), notes: 'Before\n> [16] A selected verse.\n— John 3:16 (ESV)\nBetween\n> [1] Another verse.\n— Psalm 1 (ESV)\nAfter' }} />)
    const trigger = await screen.findByRole('button', { name: /Quote: John 3:16/ })
    fireEvent.click(trigger)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
    fireEvent.click(trigger)
    fireEvent.pointerDown(screen.getByRole('dialog').parentElement!)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    fireEvent.keyDown(trigger, { key: 'Enter' })
    await userEvent.click(screen.getByRole('button', { name: 'Delete quote' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(currentText()).toBe('Before\nBetween\n[1] Another verse.\n— Psalm 1 (ESV)\nAfter')
    expect(screen.queryByRole('button', { name: /Quote: John/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Quote: Psalm/ })).toBeInTheDocument()
  })

  it('reopens a saved structured document with its quote intact', () => {
    const session = makeUntimedSession(1000)
    const view = render(<Harness session={session} />)
    act(() => controls.insertQuote(quote))
    const notesDocument = parseNotesDocument({ ...controls.editor!.getJSON(), version: 1 })
    view.unmount()
    render(<Harness session={{ ...session, notes: notesText(notesDocument), notesDocument }} />)
    expect(screen.getByRole('button', { name: /Quote: John 3:16/ })).toHaveTextContent('A selected verse.')
  })
})
