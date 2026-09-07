import { useEffect, useState } from 'react'
import { BookOpen, Search, X } from 'lucide-react'
import { fetchScripture } from '../lib/api'
import { cachePassage, getCachedPassage } from '../lib/db'
import { validScriptureReference } from '../lib/validation'
import type { BibleSelection, ScriptureResult } from '../types'

interface Props {
  selection?: BibleSelection
  onSelect?: (selection: BibleSelection | undefined) => void
  readOnly?: boolean
}

export function ScriptureSearch({ selection, onSelect, readOnly = false }: Props) {
  const [query, setQuery] = useState(selection?.canonical ?? '')
  const [result, setResult] = useState<ScriptureResult | null>(selection?.cachedText ? {
    query: selection.reference,
    canonical: selection.canonical,
    verseCount: selection.verseCount,
    text: selection.cachedText,
  } : null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!selection || result) return
    void (async () => {
      const cached = await getCachedPassage(selection.canonical)
      if (cached) setResult(cached)
    })()
  }, [selection, result])

  async function search() {
    if (!validScriptureReference(query)) {
      setError('Enter a reference such as Psalm 23 or John 3:16–18.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const cached = await getCachedPassage(query)
      const passage = cached ?? await fetchScripture(query)
      if (!cached) await cachePassage(passage)
      setResult(passage)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The passage could not be loaded.')
    } finally {
      setLoading(false)
    }
  }

  if (readOnly) {
    if (!selection) return null
    return (
      <section className="scripture-card">
        <span className="eyebrow"><BookOpen size={15} /> Scripture</span>
        <h3>{selection.canonical}</h3>
        {result?.text ? <p className="passage-text">{result.text}</p> : <button className="text-button" onClick={search}>Load passage</button>}
        <small>Scripture quotations are from the ESV® Bible (The Holy Bible, English Standard Version®), © 2001 by Crossway. Used by permission.</small>
      </section>
    )
  }

  return (
    <section className="scripture-card">
      <span className="eyebrow"><BookOpen size={15} /> Scripture for this pause</span>
      {selection ? (
        <div className="selected-passage">
          <div className="row-between"><h3>{selection.canonical}</h3><button className="icon-button small" onClick={() => { onSelect?.(undefined); setResult(null); setQuery('') }} aria-label="Remove passage"><X size={18} /></button></div>
          <p className="passage-text">{selection.cachedText}</p>
        </div>
      ) : (
        <>
          <div className="search-row">
            <input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void search() }} placeholder="Try Psalm 23" aria-label="Bible reference" />
            <button className="icon-button solid" onClick={() => void search()} disabled={loading} aria-label="Search Scripture"><Search size={19} /></button>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          {result && (
            <div className="search-result">
              <h3>{result.canonical}</h3>
              <p className="passage-text">{result.text}</p>
              <button className="secondary-button" onClick={() => onSelect?.({ reference: query, canonical: result.canonical, verseCount: result.verseCount, cachedText: result.text, cachedAt: Date.now() })}>Keep with this reflection</button>
            </div>
          )}
        </>
      )}
      <small>ESV® text is loaded online and used by permission. Full copyright details are in Settings.</small>
    </section>
  )
}
