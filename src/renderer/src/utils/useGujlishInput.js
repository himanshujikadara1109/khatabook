import { useState } from 'react'
import { gujlishToGujarati } from '../../../utils/gujlishSearch'

export function useGujlishInput(initialValue = '', onSearchChange) {
  const [rawText, setRawText] = useState(initialValue)
  const [displayText, setDisplayText] = useState(gujlishToGujarati(initialValue))

  const handleKeyDown = (e) => {
    // 1. Handle backspace
    if (e.key === 'Backspace') {
      e.preventDefault()
      const newRaw = rawText.slice(0, -1)
      setRawText(newRaw)
      const newGuj = gujlishToGujarati(newRaw)
      setDisplayText(newGuj)
      if (onSearchChange) onSearchChange(newGuj)
    } 
    // 2. Handle English characters (both uppercase and lowercase)
    else if (e.key.length === 1 && /[a-zA-Z]/.test(e.key)) {
      e.preventDefault()
      const newRaw = rawText + e.key
      setRawText(newRaw)
      const newGuj = gujlishToGujarati(newRaw)
      setDisplayText(newGuj)
      if (onSearchChange) onSearchChange(newGuj)
    }
  }

  const handleChange = (e) => {
    const val = e.target.value
    // If it's a non-English character (e.g. space, number, Gujarati character, pasting)
    // We synchronize and reset the rawText stack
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
