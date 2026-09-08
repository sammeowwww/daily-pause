import { useEffect, useMemo, useState } from 'react'
import { BookOpen, Quote, Search, X } from 'lucide-react'
import { fetchScripture } from '../lib/api'
import { applyBookSuggestion, bookSuggestions } from '../lib/bibleBooks'
import { cachePassage, getCachedPassage } from '../lib/db'
import { formatVerseQuote, verseRowsFromText } from '../lib/scripture'
import { validScriptureReference } from '../lib/validation'
import type { BibleSelection, ScriptureResult } from '../types'

interface Props {
  selection?: BibleSelection
  onSelect?: (selection: BibleSelection | undefined) => void
  readOnly?: boolean
  onInsertQuote?: (quote: string) => void
}

export function ScriptureSearch({ selection, onSelect, readOnly = false, onInsertQuote }: Props) {
  const [query, setQuery] = useState(selection?.canonical ?? '')
  const [result, setResult] = useState<ScriptureResult | null>(selection?.cachedText ? {
    query: selection.reference,
    canonical: selection.canonical,
    verseCount: selection.verseCount,
    text: selection.cachedText,
    verses: verseRowsFromText(selection.cachedText),
  } : null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [selectedVerses, setSelectedVerses] = useState<Set<string>>(new Set())
  const [activeSuggestion, setActiveSuggestion] = useState(0)
  const suggestions = useMemo(() => bookSuggestions(query), [query])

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
      setSelectedVerses(new Set())
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The passage could not be loaded.')
    } finally {
      setLoading(false)
    }
  }

  function chooseBook(book: string) {
    setQuery(applyBookSuggestion(query, book))
    setActiveSuggestion(0)
  }

  function toggleVerse(id: string) {
    setSelectedVerses((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function insertQuote() {
    if (!result || !onInsertQuote) return
    const verses = (result.verses ?? verseRowsFromText(result.text)).filter((verse) => selectedVerses.has(verse.id))
    if (!verses.length) return
    onInsertQuote(formatVerseQuote(verses, result.canonical))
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
          {result?.text ? <><p className="passage-text">{result.text}</p>{onInsertQuote && <><div className="verse-picker" aria-label="Select verses to quote">{(result.verses ?? verseRowsFromText(result.text)).map((verse) => <label className={selectedVerses.has(verse.id) ? 'verse-option selected' : 'verse-option'} key={verse.id}><input type="checkbox" checked={selectedVerses.has(verse.id)} onChange={() => toggleVerse(verse.id)} /><span><strong>{verse.label}</strong>{verse.text}</span></label>)}</div><button className="secondary-button" disabled={selectedVerses.size === 0} onClick={insertQuote}><Quote size={17} /> Insert selected verses</button></>} </> : <button className="text-button" onClick={() => void search()}>Load passage</button>}
        </div>
      ) : (
        <>
          <div className="search-combobox">
          <div className="search-row">
            <input role="combobox" aria-autocomplete="list" aria-expanded={suggestions.length > 0} aria-controls="bible-book-suggestions" value={query} onChange={(e) => { setQuery(e.target.value); setActiveSuggestion(0) }} onKeyDown={(e) => {
              if (e.key === 'ArrowDown' && suggestions.length) { e.preventDefault(); setActiveSuggestion((value) => Math.min(value + 1, suggestions.length - 1)) }
              else if (e.key === 'ArrowUp' && suggestions.length) { e.preventDefault(); setActiveSuggestion((value) => Math.max(value - 1, 0)) }
              else if (e.key === 'Escape') setQuery(query.trim())
              else if (e.key === 'Enter' && suggestions.length) { e.preventDefault(); chooseBook(suggestions[activeSuggestion]) }
              else if (e.key === 'Enter') void search()
            }} placeholder="Try Psalm 23" aria-label="Bible reference" />
            <button className="icon-button solid" onClick={() => void search()} disabled={loading} aria-label="Search Scripture"><Search size={19} /></button>
          </div>
          {suggestions.length > 0 && <div className="book-suggestions" id="bible-book-suggestions" role="listbox" aria-label="Bible book suggestions">{suggestions.map((book, index) => <button key={book} role="option" aria-selected={index === activeSuggestion} className={index === activeSuggestion ? 'active' : ''} onMouseDown={(event) => event.preventDefault()} onClick={() => chooseBook(book)}>{book}</button>)}</div>}
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          {result && (
            <div className="search-result">
              <h3>{result.canonical}</h3>
              <div className="verse-picker" aria-label="Select verses to quote">{(result.verses ?? verseRowsFromText(result.text)).map((verse) => <label className={selectedVerses.has(verse.id) ? 'verse-option selected' : 'verse-option'} key={verse.id}><input type="checkbox" checked={selectedVerses.has(verse.id)} onChange={() => toggleVerse(verse.id)} /><span><strong>{verse.label}</strong>{verse.text}</span></label>)}</div>
              <div className="scripture-actions"><button className="secondary-button" onClick={() => onSelect?.({ reference: query, canonical: result.canonical, verseCount: result.verseCount, cachedText: result.text, cachedAt: Date.now() })}>Keep with this reflection</button>{onInsertQuote && <button className="secondary-button" disabled={selectedVerses.size === 0} onClick={insertQuote}><Quote size={17} /> Insert selected verses</button>}</div>
            </div>
          )}
        </>
      )}
      <small>ESV® text is loaded online and used by permission. Full copyright details are in Settings.</small>
    </section>
  )
}
