interface BibleBook {
  name: string
  aliases: string[]
}

const names = [
  'Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy', 'Joshua', 'Judges', 'Ruth',
  '1 Samuel', '2 Samuel', '1 Kings', '2 Kings', '1 Chronicles', '2 Chronicles', 'Ezra', 'Nehemiah',
  'Esther', 'Job', 'Psalms', 'Proverbs', 'Ecclesiastes', 'Song of Solomon', 'Isaiah', 'Jeremiah',
  'Lamentations', 'Ezekiel', 'Daniel', 'Hosea', 'Joel', 'Amos', 'Obadiah', 'Jonah', 'Micah', 'Nahum',
  'Habakkuk', 'Zephaniah', 'Haggai', 'Zechariah', 'Malachi', 'Matthew', 'Mark', 'Luke', 'John', 'Acts',
  'Romans', '1 Corinthians', '2 Corinthians', 'Galatians', 'Ephesians', 'Philippians', 'Colossians',
  '1 Thessalonians', '2 Thessalonians', '1 Timothy', '2 Timothy', 'Titus', 'Philemon', 'Hebrews',
  'James', '1 Peter', '2 Peter', '1 John', '2 John', '3 John', 'Jude', 'Revelation',
]

const specialAliases: Record<string, string[]> = {
  Psalms: ['psalm', 'ps'],
  Proverbs: ['prov', 'pr'],
  Ecclesiastes: ['eccl', 'ecc'],
  'Song of Solomon': ['song of songs', 'song', 'sos'],
  Matthew: ['matt', 'mt'],
  Mark: ['mk'],
  Luke: ['lk'],
  John: ['jn'],
  Romans: ['rom'],
  Corinthians: ['cor'],
  Thessalonians: ['thess'],
  Timothy: ['tim'],
  Philippians: ['phil'],
  Philemon: ['phlm'],
  Revelation: ['rev'],
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/\s+/g, ' ').trim()
}

export const BIBLE_BOOKS: BibleBook[] = names.map((name) => {
  const number = name.match(/^[1-3]/)?.[0]
  const base = name.replace(/^[1-3]\s+/, '')
  const baseAliases = specialAliases[name] ?? specialAliases[base] ?? []
  const aliases = number ? baseAliases.map((alias) => `${number} ${alias}`) : baseAliases
  return { name, aliases }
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

export function applyBookSuggestion(query: string, book: string): string {
  const fragment = query.match(/^\s*(?:[1-3]\s*)?[\p{L}\s]*/u)?.[0] ?? query
  const suffix = query.slice(fragment.length).trimStart()
  return `${book}${suffix ? ` ${suffix}` : ' '}`
}
