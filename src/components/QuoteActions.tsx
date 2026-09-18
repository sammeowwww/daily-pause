import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

interface Props {
  reference: string
  onClose: () => void
  onDelete: () => void
}

export function QuoteActions({ reference, onClose, onDelete }: Props) {
  const deleteButton = useRef<HTMLButtonElement>(null)
  useEffect(() => { deleteButton.current?.focus({ preventScroll: true }) }, [])

  return createPortal(
    <div className="quote-actions-backdrop" onPointerDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <div className="quote-actions" role="dialog" aria-modal="true" aria-label={`Quote actions for ${reference}`}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            onClose()
          }
          if (event.key === 'Tab') {
            event.preventDefault()
            deleteButton.current?.focus()
          }
        }}>
        <p>{reference} (ESV)</p>
        <button ref={deleteButton} type="button" className="danger-button wide" onClick={onDelete}>Delete quote</button>
      </div>
    </div>,
    document.body,
  )
}
