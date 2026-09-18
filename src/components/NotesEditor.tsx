import { Node } from '@tiptap/core'
import type { DOMOutputSpec } from '@tiptap/pm/model'
import { EditorContent, NodeViewWrapper, ReactNodeViewRenderer, type Editor, type NodeViewProps } from '@tiptap/react'
import type { ScriptureQuote } from '../types'
import { useRef, useState } from 'react'
import { QuoteActions } from './QuoteActions'

function QuoteView({ node, editor, getPos }: NodeViewProps) {
  const quote = node.attrs as ScriptureQuote
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLQuoteElement>(null)

  function close() {
    setOpen(false)
    trigger.current?.focus({ preventScroll: true })
  }

  function remove() {
    const position = getPos()
    if (position === undefined) return
    editor.chain().deleteRange({ from: position, to: position + node.nodeSize }).focus().run()
  }

  return <NodeViewWrapper className="scripture-note-quote" contentEditable={false}>
    <blockquote ref={trigger} role="button" tabIndex={0} aria-label={`Quote: ${quote.reference}. Open quote actions`}
      aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          setOpen(true)
        }
      }}>
      {quote.verses.map((verse, index) => <p key={`${verse.id}-${index}`}><sup>{verse.label}</sup> {verse.text}</p>)}
      <cite>— {quote.reference} (ESV)</cite>
    </blockquote>
    {open && <QuoteActions reference={quote.reference} onClose={close} onDelete={remove} />}
  </NodeViewWrapper>
}

export const ScriptureQuoteNode = Node.create({
  name: 'scriptureQuote',
  group: 'block',
  atom: true,
  draggable: false,
  addAttributes() {
    return { reference: { default: '' }, verses: { default: [] } }
  },
  // Quotes are created from validated application data, never pasted HTML.
  parseHTML() { return [] },
  renderHTML({ node }) {
    const quote = node.attrs as ScriptureQuote
    const verses: DOMOutputSpec[] = quote.verses.map((verse) => ['p', {}, `${verse.label ? `[${verse.label}] ` : ''}${verse.text}`])
    return ['blockquote', { 'data-scripture-quote': '' }, ...verses, ['cite', {}, `— ${quote.reference} (ESV)`]]
  },
  renderText({ node }) {
    const quote = node.attrs as ScriptureQuote
    return `${quote.verses.map((verse) => verse.text).join('\n')}\n— ${quote.reference} (ESV)`
  },
  addNodeView() { return ReactNodeViewRenderer(QuoteView) },
})

export function NotesEditor({ editor }: { editor: Editor | null }) {
  return <EditorContent editor={editor} className="rich-notes-container" />
}
