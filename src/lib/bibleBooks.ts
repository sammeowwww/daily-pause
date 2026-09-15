export interface BibleBook {
  name: string
  aliases: string[]
  chapters: number
}

const books: Array<[string, number]> = [
  ['Genesis', 50], ['Exodus', 40], ['Leviticus', 27], ['Numbers', 36], ['Deuteronomy', 34],
  ['Joshua', 24], ['Judges', 21], ['Ruth', 4], ['1 Samuel', 31], ['2 Samuel', 24],
  ['1 Kings', 22], ['2 Kings', 25], ['1 Chronicles', 29], ['2 Chronicles', 36], ['Ezra', 10],
  ['Nehemiah', 13], ['Esther', 10], ['Job', 42], ['Psalms', 150], ['Proverbs', 31],
  ['Ecclesiastes', 12], ['Song of Solomon', 8], ['Isaiah', 66], ['Jeremiah', 52], ['Lamentations', 5],
  ['Ezekiel', 48], ['Daniel', 12], ['Hosea', 14], ['Joel', 3], ['Amos', 9], ['Obadiah', 1],
  ['Jonah', 4], ['Micah', 7], ['Nahum', 3], ['Habakkuk', 3], ['Zephaniah', 3], ['Haggai', 2],
  ['Zechariah', 14], ['Malachi', 4], ['Matthew', 28], ['Mark', 16], ['Luke', 24], ['John', 21],
  ['Acts', 28], ['Romans', 16], ['1 Corinthians', 16], ['2 Corinthians', 13], ['Galatians', 6],
  ['Ephesians', 6], ['Philippians', 4], ['Colossians', 4], ['1 Thessalonians', 5],
  ['2 Thessalonians', 3], ['1 Timothy', 6], ['2 Timothy', 4], ['Titus', 3], ['Philemon', 1],
  ['Hebrews', 13], ['James', 5], ['1 Peter', 5], ['2 Peter', 3], ['1 John', 5], ['2 John', 1],
  ['3 John', 1], ['Jude', 1], ['Revelation', 22],
]

const specialAliases: Record<string, string[]> = {
  Psalms: ['psalm', 'ps'], Proverbs: ['prov', 'pr'], Ecclesiastes: ['eccl', 'ecc'],
  'Song of Solomon': ['song of songs', 'song', 'sos'], Matthew: ['matt', 'mt'], Mark: ['mk'],
  Luke: ['lk'], John: ['jn'], Romans: ['rom'], Corinthians: ['cor'], Thessalonians: ['thess'],
  Timothy: ['tim'], Philippians: ['phil'], Philemon: ['phlm'], Revelation: ['rev'],
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/\s+/g, ' ').trim()
}

export const BIBLE_BOOKS: BibleBook[] = books.map(([name, chapters]) => {
  const number = name.match(/^[1-3]/)?.[0]
  const base = name.replace(/^[1-3]\s+/, '')
  const baseAliases = specialAliases[name] ?? specialAliases[base] ?? []
  const aliases = number ? baseAliases.map((alias) => `${number} ${alias}`) : baseAliases
  return { name, aliases, chapters }
})

export function bookSuggestions(query: string, limit = 6): string[] {
  const fragment = normalize(query.match(/^\s*(?:[1-3]\s*)?[\p{L}\s]*/u)?.[0] ?? '')
  if (!fragment) return []
  return BIBLE_BOOKS
    .filter(({ name, aliases }) => normalize(name).startsWith(fragment) || aliases.some((alias) => normalize(alias).startsWith(fragment)))
    .map(({ name }) => name)
    .filter((name) => normalize(name) !== fragment)
    .slice(0, limit)
}

export function findBibleBook(value: string): BibleBook | undefined {
  const candidate = normalize(value)
  return BIBLE_BOOKS.find(({ name, aliases }) => normalize(name) === candidate || aliases.some((alias) => normalize(alias) === candidate))
}

export function applyBookSuggestion(query: string, book: string): string {
  const fragment = query.match(/^\s*(?:[1-3]\s*)?[\p{L}\s]*/u)?.[0] ?? query
  const suffix = query.slice(fragment.length).trimStart()
  return `${book}${suffix ? ` ${suffix}` : ' '}`
}

export function applyChapterSelection(book: BibleBook, chapter: number): string {
  if (!Number.isInteger(chapter) || chapter < 1 || chapter > book.chapters) throw new RangeError('Invalid Bible chapter')
  return `${book.name} ${chapter}`
}

export interface BibleChapterLocation {
  book: BibleBook
  chapter: number
}

function escapePattern(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').trim().replace(/\s+/g, '\\s+')
}

export function referenceChapter(reference: string): BibleChapterLocation | undefined {
  for (const book of BIBLE_BOOKS) {
    const candidates = [book.name, ...book.aliases].sort((left, right) => right.length - left.length)
    for (const candidate of candidates) {
      const match = reference.trim().match(new RegExp(`^${escapePattern(candidate)}\\s+(\\d+)`, 'i'))
      const chapter = Number(match?.[1])
      if (Number.isInteger(chapter) && chapter >= 1 && chapter <= book.chapters) return { book, chapter }
    }
  }
  return undefined
}

export function adjacentChapterReference(reference: string, amount: -1 | 1): string | undefined {
  const location = referenceChapter(reference)
  if (!location) return undefined
  const chapter = location.chapter + amount
  return chapter >= 1 && chapter <= location.book.chapters ? applyChapterSelection(location.book, chapter) : undefined
}
