// Phonetic transliteration utility for matching Gujlish (English-script Gujarati) with Gujarati script.

const CONSONANTS = {
  'ક': 'k', 'ખ': 'kh', 'ગ': 'g', 'ઘ': 'gh',
  'ચ': 'ch', 'છ': 'chh', 'જ': 'j', 'ઝ': 'z',
  'ટ': 't', 'ઠ': 'th', 'ડ': 'd', 'ઢ': 'dh',
  'ણ': 'n', 'ત': 't', 'થ': 'th', 'દ': 'd', 'ધ': 'dh',
  'ન': 'n', 'પ': 'p', 'ફ': 'f', 'બ': 'b', 'ભ': 'bh',
  'મ': 'm', 'ય': 'y', 'ર': 'r', 'લ': 'l', 'ળ': 'l',
  'વ': 'v', 'શ': 'sh', 'ષ': 'sh', 'સ': 's', 'હ': 'h',
  'ક્ષ': 'ksh', 'જ્ઞ': 'gn'
}

const VOWELS = {
  'અ': 'a', 'આ': 'a', 'ઇ': 'i', 'ઈ': 'i', 'ઉ': 'u', 'ઊ': 'u',
  'એ': 'e', 'ઐ': 'ai', 'ઓ': 'o', 'ઔ': 'au',
  'ા': 'a', 'િ': 'i', 'ી': 'i', 'ુ': 'u', 'ૂ': 'u',
  'ે': 'e', 'ૈ': 'ai', 'ો': 'o', 'ૌ': 'au',
  'ં': 'n', 'ઃ': 'h'
}

/**
 * Transliterates Gujarati script string into a phonetic Latin (English) script string.
 */
export function gujaratiToEnglishPhonetic(str) {
  if (!str) return ''
  let result = ''
  const len = str.length

  for (let i = 0; i < len; i++) {
    const char = str[i]
    const nextChar = i + 1 < len ? str[i + 1] : null

    if (CONSONANTS[char]) {
      const mapped = CONSONANTS[char]
      if (nextChar === '્') {
        result += mapped
        i++ // Skip the virama
      } else if (nextChar && VOWELS[nextChar]) {
        result += mapped
      } else if (nextChar && CONSONANTS[nextChar]) {
        result += mapped + 'a'
      } else {
        result += mapped
      }
    } else if (VOWELS[char]) {
      result += VOWELS[char]
    } else {
      result += char
    }
  }
  return result
}

/**
 * Normalizes phonetic string to map similar sounds (e.g. ee -> i, sh -> s, w -> v, c -> k).
 */
export function normalizePhonetic(str) {
  if (!str) return ''
  return str
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, '')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/aa/g, 'a')
    .replace(/sh/g, 's')
    .replace(/w/g, 'v')
    .replace(/c/g, 'k')
    .replace(/y/g, 'i')
    .replace(/z/g, 'j')
    .replace(/ph/g, 'f')
    .trim()
}

/**
 * Strips all vowels from a normalized string except a leading vowel if it exists.
 */
export function stripVowels(str) {
  if (!str) return ''
  const first = str[0]
  const rest = str.slice(1)
  const isFirstVowel = /[aeiou]/.test(first)
  const strippedRest = rest.replace(/[aeiou]/g, '')
  return isFirstVowel ? first + strippedRest : first.replace(/[aeiou]/g, '') + strippedRest
}

/**
 * Matches a Gujarati script string against a search query (which can be in Gujarati or Gujlish).
 */
export function matchGujlish(gujaratiText, searchQuery) {
  if (!searchQuery) return true
  if (!gujaratiText) return false

  const queryClean = searchQuery.toLowerCase().trim()
  const textClean = gujaratiText.toLowerCase().trim()

  // 1. Direct match
  if (textClean.includes(queryClean)) return true

  // 2. Perform phonetic check only if query is English/Latin
  const isEnglishQuery = /^[a-zA-Z0-9\s]+$/.test(queryClean)
  if (isEnglishQuery) {
    const phoneticText = gujaratiToEnglishPhonetic(gujaratiText)
    const normText = normalizePhonetic(phoneticText)
    const normQuery = normalizePhonetic(queryClean)

    if (normText.includes(normQuery)) return true

    // Compare vowel-stripped Soundex-like representations
    const strippedText = stripVowels(normText)
    const strippedQuery = stripVowels(normQuery)
    if (strippedText.includes(strippedQuery) || strippedQuery.includes(strippedText)) return true
  }

  return false
}
