import { useRef } from 'react'
import { useEditor } from '@tiptap/react'
import Document from '@tiptap/extension-document'
import Paragraph from '@tiptap/extension-paragraph'
import Text from '@tiptap/extension-text'
import HardBreak from '@tiptap/extension-hard-break'
import { ScriptureQuoteNode } from '../components/NotesEditor'
import { documentFromText, notesText, parseNotesDocument, sessionDocument } from '../lib/notes'
import type { NotesDocument, ReflectionSession, ScriptureQuote } from '../types'

export interface NotesUpdate {
  notes: string
  notesDocument: NotesDocument
}

export function useReflectionEditor(session: ReflectionSession | undefined, onChange: (patch: NotesUpdate) => void) {
  const changeRef = useRef(onChange)
  changeRef.current = onChange
  const editor = useEditor({
    extensions: [Document, Paragraph, Text, HardBreak, ScriptureQuoteNode],
    content: session ? sessionDocument(session) : documentFromText(''),
    editorProps: {
      attributes: { role: 'textbox', 'aria-label': 'Reflection notes', 'aria-multiline': 'true', class: 'rich-notes' },
      transformPastedHTML: () => '',
    },
    onUpdate: ({ editor: current }) => {
      const notesDocument = parseNotesDocument({ ...current.getJSON(), version: 1 })
      changeRef.current({ notes: notesText(notesDocument), notesDocument })
    },
  }, [session?.id])

  function insertQuote(quote: ScriptureQuote) {
    if (!editor) return
    // Editor selection survives focus moving to the Scripture picker.
    editor.chain().focus().insertContent([
      { type: 'scriptureQuote', attrs: quote },
      { type: 'paragraph' },
    ]).run()
  }

  return { editor, insertQuote }
}
