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

/**
 * Real-time English/Gujlish to Gujarati script transliterator.
 */
export function gujlishToGujarati(text) {
  if (!text) return ''
  
  const lower = text.toLowerCase()
  let result = ''
  let i = 0
  const len = lower.length
  
  const CONSONANTS_IME = {
    'ksh': 'ક્ષ', 'gn': 'જ્ઞ', 'gy': 'જ્ઞ',
    'chh': 'છ', 'kh': 'ખ', 'gh': 'ઘ', 'ch': 'ચ',
    'jh': 'ઝ', 'th': 'થ', 'dh': 'ધ', 'bh': 'ભ',
    'sh': 'શ', 'ph': 'ફ',
    'k': 'ક', 'g': 'ગ', 'j': 'જ', 'z': 'ઝ',
    't': 'ત', 'd': 'દ', 'n': 'ન', 'p': 'પ',
    'f': 'ફ', 'b': 'બ', 'm': 'મ', 'y': 'ય',
    'r': 'ર', 'l': 'લ', 'v': 'વ', 'w': 'વ',
    's': 'સ', 'h': 'હ'
  }

  const VOWELS_IME = {
    'ai': 'ૈ', 'au': 'ૌ', 'aa': 'ા', 'ee': 'ી', 'oo': 'ૂ',
    'a': 'ા', 'i': 'િ', 'u': 'ુ', 'e': 'ે', 'o': 'ો'
  }
  
  const INDEPENDENT_VOWELS_IME = {
    'ai': 'ઐ', 'au': 'ઔ', 'aa': 'આ', 'ee': 'ઈ', 'oo': 'ઊ',
    'a': 'અ', 'i': 'ઇ', 'u': 'ઉ', 'e': 'એ', 'o': 'ઓ'
  }

  let lastWasConsonant = false

  while (i < len) {
    let matched = false
    const char = lower[i]

    if (!/[a-z]/.test(char)) {
      result += char
      lastWasConsonant = false
      i++
      continue
    }

    // 1. Match consonant clusters
    const prefixes = [3, 2, 1]
    for (const size of prefixes) {
      if (i + size <= len) {
        const sub = lower.substring(i, i + size)
        if (CONSONANTS_IME[sub]) {
          if (lastWasConsonant) {
            result += '્'
          }
          result += CONSONANTS_IME[sub]
          lastWasConsonant = true
          i += size
          matched = true
          break
        }
      }
    }

    if (matched) continue

    // 2. Match vowel clusters
    for (const size of [2, 1]) {
      if (i + size <= len) {
        const sub = lower.substring(i, i + size)
        if (VOWELS_IME[sub] || INDEPENDENT_VOWELS_IME[sub]) {
          if (lastWasConsonant) {
            // Anusvara condition: e.g. san -> સં
            if (sub === 'a' && i + 2 <= len && (lower[i+1] === 'n' || lower[i+1] === 'm') && !/[aeiou]/.test(lower[i+2])) {
              result += 'ં'
              i += 2
            } else {
              result += VOWELS_IME[sub]
              i += size
            }
          } else {
            result += INDEPENDENT_VOWELS_IME[sub]
            i += size
          }
          lastWasConsonant = false
          matched = true
          break
        }
      }
    }

    if (matched) continue

    result += lower[i]
    lastWasConsonant = false
    i++
  }

  return result
}

