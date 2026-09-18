import { Node, mergeAttributes } from '@tiptap/core'
import { EditorContent, NodeViewWrapper, ReactNodeViewRenderer, type Editor, type NodeViewProps } from '@tiptap/react'
import type { ScriptureQuote } from '../types'

function QuoteView({ node }: NodeViewProps) {
  const quote = node.attrs as ScriptureQuote
  return <NodeViewWrapper className="scripture-note-quote" contentEditable={false}>
    <blockquote>
      {quote.verses.map((verse, index) => <p key={`${verse.id}-${index}`}><sup>{verse.label}</sup> {verse.text}</p>)}
      <cite>— {quote.reference} (ESV)</cite>
    </blockquote>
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
  renderHTML({ HTMLAttributes }) {
    return ['blockquote', mergeAttributes(HTMLAttributes, { 'data-scripture-quote': '' })]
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
