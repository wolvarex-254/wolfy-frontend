import { test } from 'node:test'
import assert from 'node:assert/strict'
import { COUNTRIES, DEFAULT_COUNTRY, findCountry } from '../src/lib/countries.js'
import { combinePhone, detectCountry } from '../src/lib/phone.js'

const KE = findCountry('KE')
const NG = findCountry('NG')
const UG = findCountry('UG')
const TZ = findCountry('TZ')
const US = findCountry('US')
const GB = findCountry('GB')

test('dataset: Kenya preselected, full list present', () => {
  assert.equal(DEFAULT_COUNTRY.iso, 'KE')
  assert.equal(DEFAULT_COUNTRY.dial, '254')
  assert.ok(COUNTRIES.length > 200)
  assert.equal(new Set(COUNTRIES.map((c) => c.iso)).size, COUNTRIES.length)
})

test('Kenya default path identical to before', () => {
  assert.equal(combinePhone(KE, '712345678').full, '254712345678')
  assert.equal(combinePhone(KE, '0712345678').full, '254712345678')
  assert.equal(combinePhone(KE, '254712345678').full, '254712345678')
  assert.equal(combinePhone(KE, '+254 712 345 678').full, '254712345678')
})

test('other countries combine dial code + national', () => {
  assert.equal(combinePhone(NG, '08031234567').full, '2348031234567')
  assert.equal(combinePhone(NG, '8031234567').full, '2348031234567')
  assert.equal(combinePhone(UG, '0772123456').full, '256772123456')
  assert.equal(combinePhone(TZ, '0712345678').full, '255712345678')
  assert.equal(combinePhone(US, '2025550123').full, '12025550123')
  assert.equal(combinePhone(GB, '07123456789').full, '447123456789')
})

test('pasted international number detects country, no double prefix', () => {
  const ng = combinePhone(KE, '+2348031234567')
  assert.equal(ng.ok, true)
  assert.equal(ng.country.iso, 'NG')
  assert.equal(ng.national, '8031234567')
  assert.equal(ng.full, '2348031234567')

  const gb = combinePhone(KE, '00447123456789')
  assert.equal(gb.country.iso, 'GB')
  assert.equal(gb.full, '447123456789')

  const bare = combinePhone(KE, '2348031234567')
  assert.equal(bare.country.iso, 'NG')
  assert.equal(bare.full, '2348031234567')
})

test('detectCountry uses longest dial prefix', () => {
  assert.equal(detectCountry('12425550123').country.iso, 'BS') // Bahamas, not US +1
  assert.equal(detectCountry('12025550123').country.dial, '1')
  assert.equal(detectCountry('254712345678').country.iso, 'KE')
  assert.equal(detectCountry('999123456'), null)
})

test('invalid numbers rejected with country named', () => {
  assert.equal(combinePhone(KE, '').ok, false)
  assert.equal(combinePhone(KE, '12345').ok, false)
  assert.match(combinePhone(NG, '123').error, /Nigeria/)
  assert.equal(combinePhone(US, '2025550123456789').ok, false) // total > 15
  assert.equal(combinePhone(KE, '+999123456789').ok, false)
})
