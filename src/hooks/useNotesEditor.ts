import { useRef, type ChangeEvent } from 'react'

export interface TextSelection {
  start: number
  end: number
}

export interface TextInsertion {
  text: string
  caret: number
}

function paragraphBreakBefore(text: string, position: number) {
  return position > 0 && !text.slice(0, position).endsWith('\n') ? '\n\n' : ''
}

function paragraphBreakAfter(text: string, position: number) {
  return position < text.length && !text.slice(position).startsWith('\n') ? '\n\n' : ''
}

export function insertTextAtSelection(text: string, quote: string, selection: TextSelection): TextInsertion {
  const insertion = `${paragraphBreakBefore(text, selection.start)}${quote}${paragraphBreakAfter(text, selection.end)}`
  return {
    text: text.slice(0, selection.start) + insertion + text.slice(selection.end),
    caret: selection.start + insertion.length,
  }
}

export function useNotesEditor(notes: string, onNotesChange: (notes: string) => void) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const selectionRef = useRef<TextSelection>({ start: 0, end: 0 })

  function rememberSelection() {
    const textarea = textareaRef.current
    if (!textarea) return
    selectionRef.current = { start: textarea.selectionStart, end: textarea.selectionEnd }
  }

  function changeNotes(event: ChangeEvent<HTMLTextAreaElement>) {
    selectionRef.current = {
      start: event.target.selectionStart,
      end: event.target.selectionEnd,
    }
    onNotesChange(event.target.value)
  }

  function insertQuote(quote: string) {
    const insertion = insertTextAtSelection(notes, quote, selectionRef.current)
    selectionRef.current = { start: insertion.caret, end: insertion.caret }
    onNotesChange(insertion.text)
    restoreCaret(insertion.caret)
  }

  function restoreCaret(caret: number) {
    window.requestAnimationFrame(() => {
      textareaRef.current?.focus()
      textareaRef.current?.setSelectionRange(caret, caret)
    })
  }

  return { textareaRef, rememberSelection, changeNotes, insertQuote }
}
