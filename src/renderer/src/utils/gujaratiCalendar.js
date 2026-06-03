// Known Diwali dates (Gujarati New Year starts the next day)
const DIWALI_DATES = {
  2023: new Date('2023-11-12'),
  2024: new Date('2024-11-01'),
  2025: new Date('2025-10-20'),
  2026: new Date('2026-11-08'),
  2027: new Date('2027-10-29'),
  2028: new Date('2028-11-17'),
  2029: new Date('2029-11-05'),
  2030: new Date('2030-10-26'),
}

const GUJARATI_NUMBERS = {
  '0': '૦', '1': '૧', '2': '૨', '3': '૩', '4': '૪',
  '5': '૫', '6': '૬', '7': '૭', '8': '૮', '9': '૯'
}

export function toGujaratiDigits(num) {
  return String(num).split('').map(char => GUJARATI_NUMBERS[char] || char).join('')
}

const GUJARATI_MONTHS = [
  'કાર્તક', // Kartak
  'માગશર', // Magsar
  'પોષ',    // Posh
  'મહા',   // Maha
  'ફાગણ',  // Fagun
  'ચૈત્ર',  // Chaitra
  'વૈશાખ', // Vaishakh
  'જેઠ',    // Jeth
  'અષાઢ',  // Ashadh
  'શ્રાવણ', // Shravan
  'ભાદરવો', // Bhadarvo
  'આસો'    // Aaso
]

export function getVikramSamvatDetails(date = new Date()) {
  const targetDate = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const gYear = targetDate.getFullYear()
  
  // Find Diwali date for the current Gregorian year
  let diwaliThisYear = DIWALI_DATES[gYear]
  if (!diwaliThisYear) {
    // Fallback: Diwali is usually early Nov/late Oct, approximate it as Nov 1st
    diwaliThisYear = new Date(gYear, 10, 1)
  }

  let vsYear
  let startDate // New Year start date (Diwali + 1 day)

  if (targetDate > diwaliThisYear) {
    vsYear = gYear + 57
    startDate = new Date(diwaliThisYear.getTime() + 24 * 60 * 60 * 1000)
  } else {
    vsYear = gYear + 56
    // Use previous year's Diwali + 1 day
    let prevDiwali = DIWALI_DATES[gYear - 1]
    if (!prevDiwali) {
      prevDiwali = new Date(gYear - 1, 10, 1)
    }
    startDate = new Date(prevDiwali.getTime() + 24 * 60 * 60 * 1000)
  }

  // Calculate days elapsed since start of the VS year
  const diffTime = Math.abs(targetDate - startDate)
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))

  // Lunar Month Length: ~29.53059 days
  const lunarMonthLength = 29.53059
  const monthIdx = Math.floor(diffDays / lunarMonthLength) % 12
  const monthName = GUJARATI_MONTHS[monthIdx]

  // Day inside current month
  const dayInMonth = diffDays % lunarMonthLength
  let tithiName = ''
  let tithiNum = 0

  if (dayInMonth < 15) {
    tithiNum = Math.floor(dayInMonth) + 1
    tithiName = tithiNum === 15 ? 'પુનમ (Poonam)' : `સુદ ${toGujaratiDigits(tithiNum)}`
  } else {
    tithiNum = Math.floor(dayInMonth - 15) + 1
    tithiName = tithiNum === 15 ? 'અમાસ (Amavasya)' : `વદ ${toGujaratiDigits(tithiNum)}`
  }

  return {
    vsYear: toGujaratiDigits(vsYear),
    month: monthName,
    tithi: tithiName,
    formatted: `વિક્રમ સંવત ${toGujaratiDigits(vsYear)}, ${monthName} ${tithiName}`
  }
}

export function formatEnglishDateGujarati(date = new Date()) {
  const months = [
    'જાન્યુઆરી', 'ફેબ્રુઆરી', 'માર્ચ', 'એપ્રિલ', 'મે', 'જૂન',
    'જુલાઈ', 'ઑગસ્ટ', 'સપ્ટેમ્બર', 'ઓક્ટોબર', 'નવેમ્બર', 'ડિસેમ્બર'
  ]
  const day = toGujaratiDigits(date.getDate())
  const month = months[date.getMonth()]
  const year = toGujaratiDigits(date.getFullYear())
  
  const daysOfWeek = ['રવિવાર', 'સોમવાર', 'મંગળવાર', 'બુધવાર', 'ગુરુવાર', 'શુક્રવાર', 'શનિવાર']
  const dayName = daysOfWeek[date.getDay()]

  return `${dayName}, ${day} ${month} ${year}`
}
