import { useEffect, useMemo, useState, type ChangeEvent, type KeyboardEvent } from 'react'
import { BookOpen, ChevronLeft, ChevronRight, Quote, Search, X } from 'lucide-react'
import { fetchScripture } from '../lib/api'
import {
  adjacentChapterReference,
  applyBookSuggestion,
  applyChapterSelection,
  bookSuggestions,
  BIBLE_BOOKS,
  findBibleBook,
  referenceChapter,
  type BibleBook,
} from '../lib/bibleBooks'
import { cachePassage, getCachedPassage } from '../lib/db'
import { verseRowsFromText } from '../lib/scripture'
import { validScriptureReference } from '../lib/validation'
import type { BibleSelection, ScriptureResult, ScriptureVerse, ScriptureQuote } from '../types'

interface Props {
  selection?: BibleSelection
  onSelect?: (selection: BibleSelection | undefined) => void
  readOnly?: boolean
  onInsertQuote?: (quote: ScriptureQuote) => void
}

interface PassageReaderProps {
  passage: ScriptureResult
  selectedVerses: Set<string>
  onToggleVerse: (id: string) => void
}

function passageVerses(passage: ScriptureResult): ScriptureVerse[] {
  return passage.verses ?? verseRowsFromText(passage.text)
}

function PassageReader({ passage, selectedVerses, onToggleVerse }: PassageReaderProps) {
  return (
    <div className="passage-reader" role="group" aria-label={`${passage.canonical} verse selection`}>
      {passageVerses(passage).map((verse) => {
        const selected = selectedVerses.has(verse.id)
        return (
          <button
            type="button"
            aria-pressed={selected}
            className={selected ? 'reading-verse selected' : 'reading-verse'}
            key={verse.id}
            onClick={() => onToggleVerse(verse.id)}
          >
            <sup>{verse.label}</sup>{verse.text}{' '}
          </button>
        )
      })}
    </div>
  )
}

interface ChapterNavigationProps {
  passage: ScriptureResult
  loading: boolean
  onMove: (amount: -1 | 1) => void
}

function ChapterNavigation({ passage, loading, onMove }: ChapterNavigationProps) {
  const location = referenceChapter(passage.canonical) ?? referenceChapter(passage.query)
  if (!location) return null

  return (
    <nav className="passage-navigation" aria-label="Chapter navigation">
      <button type="button" className="secondary-button" disabled={loading || location.chapter === 1} onClick={() => onMove(-1)}>
        <ChevronLeft size={18} /> Previous chapter
      </button>
      <button type="button" className="secondary-button" disabled={loading || location.chapter === location.book.chapters} onClick={() => onMove(1)}>
        Next chapter <ChevronRight size={18} />
      </button>
    </nav>
  )
}

interface SearchControlsProps {
  query: string
  loading: boolean
  suggestions: string[]
  activeSuggestion: number
  chapterBook?: BibleBook
  onChange: (event: ChangeEvent<HTMLInputElement>) => void
  onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void
  onSearch: () => void
  onChooseBook: (book: string) => void
  onChooseChapter: (chapter: number) => void
}

function SearchControls(props: SearchControlsProps) {
  const { query, loading, suggestions, activeSuggestion, chapterBook, onChange, onKeyDown, onSearch, onChooseBook, onChooseChapter } = props
  return (
    <>
      <div className="search-combobox">
        <div className="search-row">
          <input
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={suggestions.length > 0 || Boolean(chapterBook)}
            aria-controls={chapterBook ? 'bible-chapter-picker' : 'bible-book-suggestions'}
            value={query}
            onChange={onChange}
            onKeyDown={onKeyDown}
            placeholder="Try Psalm 23"
            aria-label="Bible reference"
          />
          <button className="icon-button solid" onClick={onSearch} disabled={loading} aria-label="Search Scripture"><Search size={19} /></button>
        </div>
        {suggestions.length > 0 && (
          <div className="book-suggestions" id="bible-book-suggestions" role="listbox" aria-label="Bible book suggestions">
            {suggestions.map((book, index) => (
              <button key={book} role="option" aria-selected={index === activeSuggestion} className={index === activeSuggestion ? 'active' : ''} onMouseDown={(event) => event.preventDefault()} onClick={() => onChooseBook(book)}>
                {book}
              </button>
            ))}
          </div>
        )}
      </div>
      {chapterBook && (
        <div className="chapter-picker" id="bible-chapter-picker" role="group" aria-label={`${chapterBook.name} chapters`}>
          <span className="chapter-picker-label">Choose a chapter</span>
          <div className="chapter-grid">
            {Array.from({ length: chapterBook.chapters }, (_, index) => index + 1).map((chapter) => (
              <button type="button" key={chapter} disabled={loading} onClick={() => onChooseChapter(chapter)} aria-label={`${chapterBook.name} chapter ${chapter}`}>
                {chapter}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  )
}

function toBibleSelection(passage: ScriptureResult, reference: string): BibleSelection {
  return { reference, canonical: passage.canonical, verseCount: passage.verseCount, cachedText: passage.text, cachedAt: Date.now() }
}

export function ScriptureSearch({ selection, onSelect, readOnly = false, onInsertQuote }: Props) {
  const [query, setQuery] = useState(selection?.canonical ?? '')
  const [result, setResult] = useState<ScriptureResult | null>(initialResult(selection))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [selectedVerses, setSelectedVerses] = useState<Set<string>>(new Set())
  const [added, setAdded] = useState(false)
  const [activeSuggestion, setActiveSuggestion] = useState(0)
  const [chapterBook, setChapterBook] = useState<BibleBook | undefined>()
  const suggestions = useMemo(() => bookSuggestions(query), [query])

  useEffect(() => {
    if (!selection || result) return
    void getCachedPassage(selection.canonical).then((cached) => {
      if (cached) setResult(cached)
    })
  }, [selection, result])

  async function findOrFetchPassage(reference: string) {
    const cached = await getCachedPassage(reference)
    if (cached) return cached
    const passage = await fetchScripture(reference)
    await cachePassage(passage)
    return passage
  }

  async function loadReference(reference: string) {
    if (!validScriptureReference(reference)) {
      setError('Enter a reference such as Psalm 23 or John 3:16–18.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const passage = await findOrFetchPassage(reference)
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

  function changeQuery(event: ChangeEvent<HTMLInputElement>) {
    const value = event.target.value
    setQuery(value)
    setChapterBook(bookSuggestions(value).length ? undefined : findBibleBook(value))
    setActiveSuggestion(0)
  }

  function handleQueryKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' && suggestions.length) {
      event.preventDefault()
      setActiveSuggestion((value) => Math.min(value + 1, suggestions.length - 1))
      return
    }
    if (event.key === 'ArrowUp' && suggestions.length) {
      event.preventDefault()
      setActiveSuggestion((value) => Math.max(value - 1, 0))
      return
    }
    if (event.key === 'Escape') {
      setQuery(query.trim())
      setChapterBook(undefined)
      return
    }
    if (event.key === 'Enter' && suggestions.length) {
      event.preventDefault()
      chooseBook(suggestions[activeSuggestion])
      return
    }
    if (event.key === 'Enter') void loadReference(query)
  }

  function toggleVerse(id: string) {
    setSelectedVerses((current) => toggledSelection(current, id))
  }

  function insertSelectedVerses() {
    if (!result || !onInsertQuote) return
    const verses = passageVerses(result).filter((verse) => selectedVerses.has(verse.id))
    if (!verses.length) return
    onInsertQuote({ reference: result.canonical, verses })
    setSelectedVerses(new Set())
    setAdded(true)
    window.setTimeout(() => setAdded(false), 1600)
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
    if (selection) onSelect?.(toBibleSelection(passage, reference))
  }

  function removePassage() {
    onSelect?.(undefined)
    setResult(null)
    setQuery('')
  }

  if (readOnly) return <ReadOnlyPassage selection={selection} result={result} onLoad={() => void loadReference(query)} />

  return (
    <section className="scripture-card">
      <span className="eyebrow"><BookOpen size={15} /> Scripture for this pause</span>
      {selection ? (
        <SelectedPassage result={result} loading={loading} query={query} selectedVerses={selectedVerses} onRemove={removePassage} onLoad={loadReference} onToggleVerse={toggleVerse} onMoveChapter={moveChapter} selection={selection} />
      ) : (
        <PassageSearch query={query} loading={loading} suggestions={suggestions} activeSuggestion={activeSuggestion} chapterBook={chapterBook} result={result} selectedVerses={selectedVerses} onChangeQuery={changeQuery} onQueryKey={handleQueryKey} onSearch={() => void loadReference(query)} onChooseBook={chooseBook} onChooseChapter={chooseChapter} onToggleVerse={toggleVerse} onMoveChapter={moveChapter} onSave={() => result && onSelect?.(toBibleSelection(result, query))} />
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
      {loading && <p className="scripture-loading" role="status">Loading passage…</p>}
      <SelectionAnnouncement added={added} count={selectedVerses.size} />
      {added && <div className="scripture-toast" role="status">Added to journal</div>}
      {onInsertQuote && selectedVerses.size > 0 && <SelectionAction count={selectedVerses.size} onInsert={insertSelectedVerses} />}
      <small>ESV® text is loaded online and used by permission. Full copyright details are in Settings.</small>
    </section>
  )
}

function initialResult(selection?: BibleSelection): ScriptureResult | null {
  if (!selection?.cachedText) return null
  return { query: selection.reference, canonical: selection.canonical, verseCount: selection.verseCount, text: selection.cachedText, verses: verseRowsFromText(selection.cachedText) }
}

function toggledSelection(current: Set<string>, id: string) {
  const next = new Set(current)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  return next
}

function SelectedPassage({ result, loading, query, selectedVerses, onRemove, onLoad, onToggleVerse, onMoveChapter, selection }: {
  result: ScriptureResult | null; loading: boolean; query: string; selectedVerses: Set<string>; selection: BibleSelection
  onRemove: () => void; onLoad: (reference: string) => Promise<ScriptureResult | undefined>; onToggleVerse: (id: string) => void; onMoveChapter: (amount: -1 | 1) => Promise<void>
}) {
  return <div className="selected-passage">
    <div className="row-between"><h3>{selection.canonical}</h3><button className="icon-button small" onClick={onRemove} aria-label="Remove passage"><X size={18} /></button></div>
    {result?.text ? <><PassageReader passage={result} selectedVerses={selectedVerses} onToggleVerse={onToggleVerse} /><ChapterNavigation passage={result} loading={loading} onMove={(amount) => void onMoveChapter(amount)} /></> : <button className="text-button" onClick={() => void onLoad(query)}>Load passage</button>}
  </div>
}

function PassageSearch({ query, loading, suggestions, activeSuggestion, chapterBook, result, selectedVerses, onChangeQuery, onQueryKey, onSearch, onChooseBook, onChooseChapter, onToggleVerse, onMoveChapter, onSave }: {
  query: string; loading: boolean; suggestions: string[]; activeSuggestion: number; chapterBook?: BibleBook; result: ScriptureResult | null; selectedVerses: Set<string>
  onChangeQuery: (event: ChangeEvent<HTMLInputElement>) => void; onQueryKey: (event: KeyboardEvent<HTMLInputElement>) => void; onSearch: () => void; onChooseBook: (book: string) => void; onChooseChapter: (chapter: number) => Promise<void>; onToggleVerse: (id: string) => void; onMoveChapter: (amount: -1 | 1) => Promise<void>; onSave: () => void
}) {
  return <><SearchControls query={query} loading={loading} suggestions={suggestions} activeSuggestion={activeSuggestion} chapterBook={chapterBook} onChange={onChangeQuery} onKeyDown={onQueryKey} onSearch={onSearch} onChooseBook={onChooseBook} onChooseChapter={(chapter) => void onChooseChapter(chapter)} />{result && <div className="search-result"><h3>{result.canonical}</h3><PassageReader passage={result} selectedVerses={selectedVerses} onToggleVerse={onToggleVerse} /><ChapterNavigation passage={result} loading={loading} onMove={(amount) => void onMoveChapter(amount)} /><button className="secondary-button" onClick={onSave}>Save passage with reflection</button></div>}</>
}

function SelectionAnnouncement({ added, count }: { added: boolean; count: number }) {
  const message = count ? `${count} ${count === 1 ? 'verse' : 'verses'} selected` : ''
  return <span className="visually-hidden" aria-live="polite">{added ? 'Added to journal' : message}</span>
}

function SelectionAction({ count, onInsert }: { count: number; onInsert: () => void }) {
  const label = count === 1 ? 'Add verse to journal' : `Add ${count} verses to journal`
  return <div className="verse-selection-bar"><button className="primary-button" onClick={onInsert}><Quote size={18} /> {label}</button></div>
}

function ReadOnlyPassage({ selection, result, onLoad }: { selection?: BibleSelection; result: ScriptureResult | null; onLoad: () => void }) {
  if (!selection) return null
  return <section className="scripture-card"><span className="eyebrow"><BookOpen size={15} /> Scripture</span><h3>{selection.canonical}</h3>{result?.text ? <p className="passage-text">{result.text}</p> : <button className="text-button" onClick={onLoad}>Load passage</button>}<small>Scripture quotations are from the ESV® Bible (The Holy Bible, English Standard Version®), © 2001 by Crossway. Used by permission.</small></section>
}
