import { useState, useRef, useEffect } from 'react'
import { gujlishToGujarati } from '../../../utils/gujlishSearch'

// Helper to find the edit range between old and new strings
function getEditRange(oldStr, newStr) {
  let start = 0
  while (start < oldStr.length && start < newStr.length && oldStr[start] === newStr[start]) {
    start++
  }
  let endOld = oldStr.length
  let endNew = newStr.length
  while (endOld > start && endNew > start && oldStr[endOld - 1] === newStr[endNew - 1]) {
    endOld--
    endNew--
  }
  return {
    start,
    removedLength: endOld - start,
    addedText: newStr.substring(start, endNew)
  }
}

// Custom offline transliterator that returns the result and the index map
function gujlishToGujaratiWithMap(text) {
  if (!text) return { result: '', map: [0] }
  
  const lower = text.toLowerCase()
  let result = ''
  const map = []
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

  const appendToResult = (str, sourceIndex) => {
    for (let k = 0; k < str.length; k++) {
      map.push(sourceIndex)
    }
    result += str
  }

  while (i < len) {
    let matched = false
    const char = lower[i]

    if (!/[a-z]/.test(char)) {
      appendToResult(text[i], i)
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
            appendToResult('્', i)
          }
          appendToResult(CONSONANTS_IME[sub], i)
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
              appendToResult('ં', i)
              i += 2
            } else {
              appendToResult(VOWELS_IME[sub], i)
              i += size
            }
          } else {
            appendToResult(INDEPENDENT_VOWELS_IME[sub], i)
            i += size
          }
          lastWasConsonant = false
          matched = true
          break
        }
      }
    }

    if (matched) continue

    appendToResult(text[i], i)
    lastWasConsonant = false
    i++
  }

  map.push(len)
  return { result, map }
}

function buildMapFromTokens(rawText, displayText) {
  const rawTokens = rawText.split(/([^a-zA-Z0-9]+)/)
  const displayTokens = displayText.split(/([^a-zA-Z0-9\u0a80-\u0aff]+)/)

  const map = []
  let rawIdx = 0
  let displayIdx = 0

  const minTokens = Math.min(rawTokens.length, displayTokens.length)
  for (let k = 0; k < minTokens; k++) {
    const rawTok = rawTokens[k]
    const displayTok = displayTokens[k]

    if (!rawTok && !displayTok) continue

    const rLen = rawTok ? rawTok.length : 0
    const dLen = displayTok ? displayTok.length : 0

    for (let d = 0; d < dLen; d++) {
      const offset = dLen > 0 ? Math.floor(d * rLen / dLen) : 0
      map.push(rawIdx + offset)
    }
    rawIdx += rLen
    displayIdx += dLen
  }

  while (map.length < displayText.length) {
    map.push(rawText.length)
  }
  map.push(rawText.length)

  return map
}

export function useGujlishInput(initialValue = '', onSearchChange) {
  // Initialize state with offline transliterated initialValue
  const initialTranslit = gujlishToGujaratiWithMap(initialValue)
  const [rawText, setRawText] = useState(initialValue)
  const [displayText, setDisplayText] = useState(initialTranslit.result)
  const [indexMap, setIndexMap] = useState(initialTranslit.map)

  const debounceTimer = useRef(null)
  const inputRef = useRef(null)
  const cursorToSet = useRef(null)

  // Handle restoring the selection range
  useEffect(() => {
    if (cursorToSet.current !== null && inputRef.current) {
      try {
        inputRef.current.setSelectionRange(cursorToSet.current, cursorToSet.current)
      } catch (e) {
        console.error(e)
      }
      cursorToSet.current = null
    }
  }) // Runs on every render to ensure selection range is synchronized

  const transliterateWithGoogle = async (text) => {
    if (!text.trim()) return
    const currentCursor = inputRef.current ? inputRef.current.selectionStart : null
    try {
      const googleResult = await window.api.search.transliterate(text)
      if (googleResult) {
        const newMap = buildMapFromTokens(text, googleResult)
        setDisplayText(googleResult)
        setIndexMap(newMap)
        if (currentCursor !== null) {
          const rawCursor = indexMap[currentCursor] !== undefined ? indexMap[currentCursor] : text.length
          let targetCursorInDisplay = newMap.findIndex((val) => val >= rawCursor)
          if (targetCursorInDisplay === -1) {
            targetCursorInDisplay = googleResult.length
          }
          cursorToSet.current = targetCursorInDisplay
        }
        if (onSearchChange) onSearchChange(googleResult)
      }
    } catch (err) {
      console.error('Google transliteration request failed:', err)
    }
  }

  const handleChange = (e) => {
    const newValue = e.target.value
    inputRef.current = e.target

    // 1. Calculate edit range in display string
    const { start, removedLength, addedText } = getEditRange(displayText, newValue)

    // 2. Map the edit range to raw English text
    const rawStart = indexMap[start]
    const rawEnd = indexMap[start + removedLength]
    
    // We assume inserted characters should be inserted into raw text
    const newRawText = rawText.substring(0, rawStart) + addedText + rawText.substring(rawEnd)

    // 3. Update offline transliteration and map
    const { result: newDisplayText, map: newMap } = gujlishToGujaratiWithMap(newRawText)

    setRawText(newRawText)
    setDisplayText(newDisplayText)
    setIndexMap(newMap)

    if (onSearchChange) onSearchChange(newDisplayText)

    // 4. Calculate new cursor position in newDisplayText
    const rawCursor = rawStart + addedText.length
    let targetCursorInDisplay = newMap.findIndex((val) => val >= rawCursor)
    if (targetCursorInDisplay === -1) {
      targetCursorInDisplay = newDisplayText.length
    }
    cursorToSet.current = targetCursorInDisplay

    // 5. Debounce call to Google Input Tools API for more accurate spelling
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current)
    }

    if (/[a-zA-Z]/.test(newRawText)) {
      debounceTimer.current = setTimeout(() => {
        transliterateWithGoogle(newRawText)
      }, 200)
    }
  }

  const handleClear = () => {
    setRawText('')
    setDisplayText('')
    setIndexMap([0])
    cursorToSet.current = 0
    if (onSearchChange) onSearchChange('')
  }

  useEffect(() => {
    return () => {
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current)
      }
    }
  }, [])

  return {
    value: displayText,
    onChange: handleChange,
    onKeyDown: () => {}, // Safe no-op to prevent breaking existing views
    clear: handleClear,
    setQuery: (val) => {
      const translit = gujlishToGujaratiWithMap(val)
      setRawText(val)
      setDisplayText(translit.result)
      setIndexMap(translit.map)
      cursorToSet.current = translit.result.length
    }
  }
}
