// Older iPhones (Safari before iOS 16.4) cannot build a regular expression with a look-behind; building one at start-up stopped
// the whole app on such a phone (black screen after scanning the demo QR, owner 8 Dec 2026). These tests act out that browser.
import { describe, expect, it } from 'vitest'
import { CONTACT_RULES, compileRule, maskContact } from './domain/contact'

const LB = '(?<'
const hasLookbehind = (s: string) => [...s.matchAll(/\(\?<[=!]/g)].length > 0

describe('contact rules on a browser without look-behind', () => {
  it('the rules still use look-behind on newer browsers (unchanged, so the database copy still matches)', () => {
    expect(CONTACT_RULES.some((r) => r.includes(LB + '!'))).toBe(true)
    for (const r of CONTACT_RULES) expect(compileRule(r).source).toBe(new RegExp(r, 'gi').source)
  })

  it('every rule builds without look-behind when the browser refuses it', () => {
    const Real = globalThis.RegExp
    const Old = function (p: string | RegExp, f?: string) {
      const s = p instanceof Real ? p.source : String(p)
      if (hasLookbehind(s)) throw new SyntaxError('Invalid regular expression: invalid group specifier name')
      return new Real(p, f)
    } as unknown as RegExpConstructor
    globalThis.RegExp = Old
    try {
      for (const r of CONTACT_RULES) {
        const re = compileRule(r)
        expect(hasLookbehind(re.source)).toBe(false)
        expect(re.flags).toBe('gi')
      }
    } finally { globalThis.RegExp = Real }
  })

  it('without look-behind a phone number, a LINE id and an e-mail are still hidden', () => {
    const plain = CONTACT_RULES.map((r) => new RegExp(r.replace(/\(\?<[=!][^()]*\)/g, ''), 'gi'))
    for (const text of ['โทร 081-234-5678 นะครับ', 'แอดไลน์ nok.chef99 คุยกันต่อได้ไหมครับ', 'ส่งมาที่ somchai @ gmail . com']) {
      expect(plain.some((re) => { re.lastIndex = 0; return re.test(text) })).toBe(true)
      expect(maskContact(text).masked).toBe(true)
    }
  })
})
