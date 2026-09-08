import type { ScriptureVerse } from '../types'

export function verseRowsFromText(text: string): ScriptureVerse[] {
  const matches = [...text.matchAll(/\[(\d+[a-z]?)\]\s*/gi)]
  if (!matches.length) return text.trim() ? [{ id: 'verse-1', label: '', text: text.trim() }] : []
  return matches.map((match, index) => {
    const start = (match.index ?? 0) + match[0].length
    const end = matches[index + 1]?.index ?? text.length
    return {
      id: `verse-${index}-${match[1]}`,
      label: match[1],
      text: text.slice(start, end).replace(/\s+/g, ' ').trim(),
    }
  }).filter((verse) => verse.text)
}

export function formatVerseQuote(verses: ScriptureVerse[], canonical: string): string {
  const quoted = verses.map((verse) => `> ${verse.label ? `[${verse.label}] ` : ''}${verse.text}`).join('\n')
  return `${quoted}\n— ${canonical} (ESV)`
}
