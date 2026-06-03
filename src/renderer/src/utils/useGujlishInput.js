import { useState, useRef, useEffect } from 'react'
import { gujlishToGujarati } from '../../../utils/gujlishSearch'

export function useGujlishInput(initialValue = '', onSearchChange) {
  const [rawText, setRawText] = useState(initialValue)
  const [displayText, setDisplayText] = useState(gujlishToGujarati(initialValue))
  const debounceTimer = useRef(null)

  const transliterateWithGoogle = async (text) => {
    if (!text.trim()) return
    try {
      const googleResult = await window.api.search.transliterate(text)
      if (googleResult) {
        setDisplayText(googleResult)
        if (onSearchChange) onSearchChange(googleResult)
      }
    } catch (err) {
      console.error('Google transliteration request failed:', err)
    }
  }

  const updateText = (newRaw) => {
    setRawText(newRaw)
    
    // 1. Instantly update with offline translit for smooth typing experience
    const offlineGuj = gujlishToGujarati(newRaw)
    setDisplayText(offlineGuj)
    if (onSearchChange) onSearchChange(offlineGuj)

    // 2. Debounce call to Google Input Tools translit API for 100% accurate spelling
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current)
    }

    if (/[a-zA-Z]/.test(newRaw)) {
      debounceTimer.current = setTimeout(() => {
        transliterateWithGoogle(newRaw)
      }, 200)
    }
  }

  const handleKeyDown = (e) => {
    // 1. Handle Backspace
    if (e.key === 'Backspace') {
      e.preventDefault()
      const newRaw = rawText.slice(0, -1)
      updateText(newRaw)
    } 
    // 2. Handle English letters
    else if (e.key.length === 1 && /[a-zA-Z]/.test(e.key)) {
      e.preventDefault()
      const newRaw = rawText + e.key
      updateText(newRaw)
    }
  }

  const handleChange = (e) => {
    const val = e.target.value
    // If it contains no English letters (numbers, spaces, copy-pasted Gujarati, etc.)
    if (!/[a-zA-Z]/.test(val)) {
      setRawText(val)
      setDisplayText(val)
      if (onSearchChange) onSearchChange(val)
    }
  }

  const handleClear = () => {
    setRawText('')
    setDisplayText('')
    if (onSearchChange) onSearchChange('')
  }

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current)
      }
    }
  }, [])

  return {
    value: displayText,
    onKeyDown: handleKeyDown,
    onChange: handleChange,
    clear: handleClear,
    setQuery: (val) => {
      setRawText(val)
      setDisplayText(gujlishToGujarati(val))
    }
  }
}
