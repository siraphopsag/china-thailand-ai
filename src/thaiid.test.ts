// Thai ID card check (owner, 29 Nov 2026): the number's form and check digit, what is kept (the last 4 digits only), and the
// stored record. Pure tests: no component is rendered (the new strings are not registered yet).
import { describe, expect, it } from 'vitest'
import { cleanThaiId, isThaiId, thaiIdLast4, withThaiCheck } from './domain/match/verify'
import { cleanThaiIdRecord, rowToThaiId, thaiIdToRow } from './thaiIdStore'
import { thaiIdProblem } from './pages/thai-id'
import { thaiid29 } from './locales/thaiid29'

describe('Thai ID number', () => {
  const ok = withThaiCheck('110170012345')
  it('accepts 13 digits with the right check digit', () => {
    expect(ok).toHaveLength(13)
    expect(isThaiId(ok)).toBe(true)
    expect(isThaiId(withThaiCheck('310050098765'))).toBe(true)
  })
  it('rejects a wrong check digit, a wrong length and letters', () => {
    expect(isThaiId(ok.slice(0, 12) + String((Number(ok[12]) + 1) % 10))).toBe(false)
    expect(isThaiId(ok.slice(0, 12))).toBe(false)
    expect(isThaiId(ok + '0')).toBe(false)
    expect(isThaiId(ok.replace('7', 'A'))).toBe(false)
    expect(isThaiId('')).toBe(false)
  })
  it('ignores the dashes and spaces printed on the card', () => {
    const dashed = `${ok[0]}-${ok.slice(1, 5)}-${ok.slice(5, 10)}-${ok.slice(10, 12)}-${ok[12]}`
    expect(dashed).toHaveLength(17) // why the input allows 17 characters
    expect(cleanThaiId(dashed)).toBe(ok)
    expect(cleanThaiId(` ${ok.slice(0, 6)} ${ok.slice(6)} `)).toBe(ok)
    expect(isThaiId(cleanThaiId(dashed))).toBe(true)
  })
  it('keeps only the last 4 digits', () => {
    expect(thaiIdLast4(ok)).toBe(ok.slice(-4))
    expect(thaiIdLast4(`${ok.slice(0, 10)}-${ok.slice(10)}`)).toBe(ok.slice(-4))
  })
  it('names the problem shown under the field', () => {
    expect(thaiIdProblem(ok)).toBeNull()
    expect(thaiIdProblem('1234')).toBe('len')
    expect(thaiIdProblem(ok.slice(0, 12) + String((Number(ok[12]) + 1) % 10))).toBe('check')
  })
})

describe('Thai ID record', () => {
  it('stores 4 digits and a photo flag, never more', () => {
    expect(cleanThaiIdRecord({ last4: '1234', photoOk: true, at: '2026-11-29T00:00:00.000Z' })).toEqual({ last4: '1234', photoOk: true, at: '2026-11-29T00:00:00.000Z' })
    expect(cleanThaiIdRecord({ last4: '1101700123453', photoOk: true, at: '' })).toBeNull()
    expect(cleanThaiIdRecord({ last4: '12a4' })).toBeNull()
    expect(cleanThaiIdRecord(null)).toBeNull()
    expect(cleanThaiIdRecord({ last4: '1234', photoOk: 'yes', full: '1101700123453' })).toEqual({ last4: '1234', photoOk: false, at: '' })
  })
  it('maps to and from the profile columns', () => {
    const v = { last4: '5678', photoOk: true, at: '2026-11-29T01:02:03.000Z' }
    expect(thaiIdToRow(v)).toEqual({ thai_id4: '5678', thai_id_photo_ok: true, thai_id_at: v.at })
    expect(rowToThaiId(thaiIdToRow(v))).toEqual(v)
    expect(thaiIdToRow(null)).toEqual({ thai_id4: null, thai_id_photo_ok: false, thai_id_at: null })
    expect(rowToThaiId(thaiIdToRow(null))).toBeNull()
  })
})

describe('Thai ID strings', () => {
  it('has Thai, Chinese and English for every message', () => {
    for (const [k, m] of Object.entries(thaiid29)) { expect(k.startsWith('tid.')).toBe(true); expect(m).toHaveLength(3); for (const s of m) expect(s.trim()).not.toBe('') }
  })
})
