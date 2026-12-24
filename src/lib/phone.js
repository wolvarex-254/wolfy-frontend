// International phone handling for the pairing step. Pure functions,
// unit-tested in test/phone.test.js. The backend wants full
// international digits (country code + national number, 9-15 total).
import { COUNTRIES, DEFAULT_COUNTRY } from './countries.js'

// Longest dial-code prefix match for a full international digit string.
// Shared codes (+1, +7, +262...) resolve to the first country listed
// with that code at the longest length; the digits are what matter.
export function detectCountry(digits) {
  let best = null
  for (const country of COUNTRIES) {
    if (!digits.startsWith(country.dial)) continue
    const national = digits.slice(country.dial.length)
    if (national.length < 6) continue
    if (!best || country.dial.length > best.country.dial.length) {
      best = { country, national }
    }
  }
  return best
}

function validate(country, national) {
  const full = country.dial + national
  if (national.length < 6 || full.length < 9 || full.length > 15) {
    return {
      ok: false,
      country,
      national,
      error: `Enter a valid ${country.name} number, e.g. +${country.dial} followed by your number without the leading 0.`,
    }
  }
  return { ok: true, country, national, full }
}

// Combine the selected country with whatever the user typed/pasted.
// Handles: national number, national with leading 0, full international
// with + or 00, and a pasted full international number without +.
export function combinePhone(country, raw) {
  const selected = country || DEFAULT_COUNTRY
  const text = String(raw || '').trim()
  const hasPlus = text.startsWith('+') || text.startsWith('00')
  let digits = text.replace(/\D/g, '')
  if (text.startsWith('00')) digits = digits.slice(2)
  if (!digits) {
    return { ok: false, country: selected, national: '', error: `Enter your ${selected.name} WhatsApp number.` }
  }

  if (hasPlus) {
    const detected = detectCountry(digits)
    if (detected) return validate(detected.country, detected.national)
    return {
      ok: false,
      country: selected,
      national: digits,
      error: 'That country code is not recognised. Pick your country from the list and enter your number.',
    }
  }

  // Pasted full international number for the selected country,
  // e.g. Kenya selected and 254712345678 pasted: do not double-prefix.
  if (
    digits.startsWith(selected.dial) &&
    digits.length > 10 &&
    digits.length >= selected.dial.length + 7
  ) {
    return validate(selected, digits.slice(selected.dial.length))
  }

  // Pasted full international number for another country (long enough
  // that it cannot be a national number for the selected country).
  if (digits.length >= 12) {
    const detected = detectCountry(digits)
    if (detected && detected.national.length >= 7) {
      return validate(detected.country, detected.national)
    }
  }

  const national = digits.startsWith('0') ? digits.slice(1) : digits
  return validate(selected, national)
}
