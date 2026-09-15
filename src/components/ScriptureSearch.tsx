import { useEffect, useMemo, useState } from 'react'
import { BookOpen, ChevronLeft, ChevronRight, Quote, Search, X } from 'lucide-react'
import { fetchScripture } from '../lib/api'
import { adjacentChapterReference, applyBookSuggestion, applyChapterSelection, bookSuggestions, BIBLE_BOOKS, findBibleBook, referenceChapter, type BibleBook } from '../lib/bibleBooks'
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
  const [added, setAdded] = useState(false)
  const [activeSuggestion, setActiveSuggestion] = useState(0)
  const [chapterBook, setChapterBook] = useState<BibleBook | undefined>()
  const suggestions = useMemo(() => bookSuggestions(query), [query])

  useEffect(() => {
    if (!selection || result) return
    void (async () => {
      const cached = await getCachedPassage(selection.canonical)
      if (cached) setResult(cached)
    })()
  }, [selection, result])

  async function loadReference(reference: string) {
    if (!validScriptureReference(reference)) {
      setError('Enter a reference such as Psalm 23 or John 3:16–18.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const cached = await getCachedPassage(reference)
      const passage = cached ?? await fetchScripture(reference)
      if (!cached) await cachePassage(passage)
      setResult(passage)
      setSelectedVerses(new Set())
      return passage
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The passage could not be loaded.')
    } finally {
      setLoading(false)
    }
  }

  function chooseBook(book: string) {
    setQuery(applyBookSuggestion(query, book))
    setChapterBook(BIBLE_BOOKS.find((candidate) => candidate.name === book))
    setActiveSuggestion(0)
  }

  async function chooseChapter(chapter: number) {
    if (!chapterBook) return
    const reference = applyChapterSelection(chapterBook, chapter)
    setQuery(reference)
    setChapterBook(undefined)
    await loadReference(reference)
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
    setSelectedVerses(new Set())
    setAdded(true)
    window.setTimeout(() => setAdded(false), 1600)
  }

  function savedSelection(passage: ScriptureResult, reference: string): BibleSelection {
    return { reference, canonical: passage.canonical, verseCount: passage.verseCount, cachedText: passage.text, cachedAt: Date.now() }
  }

  async function moveChapter(amount: -1 | 1) {
    if (!result) return
    const reference = adjacentChapterReference(result.canonical, amount) ?? adjacentChapterReference(query, amount)
    if (!reference) return
    const previousQuery = query
    setQuery(reference)
    const passage = await loadReference(reference)
    if (!passage) {
      setQuery(previousQuery)
      return
    }
    if (selection) onSelect?.(savedSelection(passage, reference))
  }

  function passageReader(passage: ScriptureResult) {
    const verses = passage.verses ?? verseRowsFromText(passage.text)
    return <div className="passage-reader" role="group" aria-label={`${passage.canonical} verse selection`}>{verses.map((verse) => {
      const selected = selectedVerses.has(verse.id)
      return <button type="button" aria-pressed={selected} className={selected ? 'reading-verse selected' : 'reading-verse'} key={verse.id} onClick={() => toggleVerse(verse.id)}><sup>{verse.label}</sup>{verse.text}{' '}</button>
    })}</div>
  }

  function chapterNavigation(passage: ScriptureResult) {
    const location = referenceChapter(passage.canonical) ?? referenceChapter(passage.query)
    if (!location) return null
    return <nav className="passage-navigation" aria-label="Chapter navigation">
      <button type="button" className="secondary-button" disabled={loading || location.chapter === 1} onClick={() => void moveChapter(-1)}><ChevronLeft size={18} /> Previous chapter</button>
      <button type="button" className="secondary-button" disabled={loading || location.chapter === location.book.chapters} onClick={() => void moveChapter(1)}>Next chapter <ChevronRight size={18} /></button>
    </nav>
  }

  function selectionAction() {
    if (!onInsertQuote || selectedVerses.size === 0) return null
    const label = selectedVerses.size === 1 ? 'Add verse to journal' : `Add ${selectedVerses.size} verses to journal`
    return <div className="verse-selection-bar"><button className="primary-button" onClick={insertQuote}><Quote size={18} /> {label}</button></div>
  }

  if (readOnly) {
    if (!selection) return null
    return (
      <section className="scripture-card">
        <span className="eyebrow"><BookOpen size={15} /> Scripture</span>
        <h3>{selection.canonical}</h3>
        {result?.text ? <p className="passage-text">{result.text}</p> : <button className="text-button" onClick={() => void loadReference(query)}>Load passage</button>}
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
          {result?.text ? <>{passageReader(result)}{chapterNavigation(result)}</> : <button className="text-button" onClick={() => void loadReference(query)}>Load passage</button>}
        </div>
      ) : (
        <>
          <div className="search-combobox">
          <div className="search-row">
            <input role="combobox" aria-autocomplete="list" aria-expanded={suggestions.length > 0 || Boolean(chapterBook)} aria-controls={chapterBook ? 'bible-chapter-picker' : 'bible-book-suggestions'} value={query} onChange={(e) => { const value = e.target.value; setQuery(value); setChapterBook(bookSuggestions(value).length ? undefined : findBibleBook(value)); setActiveSuggestion(0) }} onKeyDown={(e) => {
              if (e.key === 'ArrowDown' && suggestions.length) { e.preventDefault(); setActiveSuggestion((value) => Math.min(value + 1, suggestions.length - 1)) }
              else if (e.key === 'ArrowUp' && suggestions.length) { e.preventDefault(); setActiveSuggestion((value) => Math.max(value - 1, 0)) }
              else if (e.key === 'Escape') { setQuery(query.trim()); setChapterBook(undefined) }
              else if (e.key === 'Enter' && suggestions.length) { e.preventDefault(); chooseBook(suggestions[activeSuggestion]) }
              else if (e.key === 'Enter') void loadReference(query)
            }} placeholder="Try Psalm 23" aria-label="Bible reference" />
            <button className="icon-button solid" onClick={() => void loadReference(query)} disabled={loading} aria-label="Search Scripture"><Search size={19} /></button>
          </div>
          {suggestions.length > 0 && <div className="book-suggestions" id="bible-book-suggestions" role="listbox" aria-label="Bible book suggestions">{suggestions.map((book, index) => <button key={book} role="option" aria-selected={index === activeSuggestion} className={index === activeSuggestion ? 'active' : ''} onMouseDown={(event) => event.preventDefault()} onClick={() => chooseBook(book)}>{book}</button>)}</div>}
          </div>
          {chapterBook && <div className="chapter-picker" id="bible-chapter-picker" role="group" aria-label={`${chapterBook.name} chapters`}>
            <span className="chapter-picker-label">Choose a chapter</span>
            <div className="chapter-grid">{Array.from({ length: chapterBook.chapters }, (_, index) => index + 1).map((chapter) => <button type="button" key={chapter} disabled={loading} onClick={() => void chooseChapter(chapter)} aria-label={`${chapterBook.name} chapter ${chapter}`}>{chapter}</button>)}</div>
          </div>}
          {result && (
            <div className="search-result">
              <h3>{result.canonical}</h3>
              {passageReader(result)}
              {chapterNavigation(result)}
              <button className="secondary-button" onClick={() => onSelect?.(savedSelection(result, query))}>Save passage with reflection</button>
            </div>
          )}
        </>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
      {loading && <p className="scripture-loading" role="status">Loading passage…</p>}
      <span className="visually-hidden" aria-live="polite">{added ? 'Added to journal' : selectedVerses.size ? `${selectedVerses.size} ${selectedVerses.size === 1 ? 'verse' : 'verses'} selected` : ''}</span>
      {added && <div className="scripture-toast" role="status">Added to journal</div>}
      {selectionAction()}
      <small>ESV® text is loaded online and used by permission. Full copyright details are in Settings.</small>
    </section>
  )
}
