import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { FILL_KEYS, MARKED, MARK_RE, basicContract, paperLines } from './domain/match/basicContract'

describe('contract blanks typed inside the contract (owner, 5 Dec 2026, trial)', () => {
  const info = { country: 'TH', province: 'bangkok', company: 'Sample Co.', position: 'Clerk', worker: 'MING LI', nationality: 'CN', startDate: '2026-12-15', employment: null, benefits: [], extras: {} }
  const terms = { pay: 36000, currency: 'THB', daysOff: 1, deposit: 0, deductPct: 0, keepsPassport: false } as never
  it('every blank appears as a place-holder somewhere in both languages, dates included', () => {
    for (const lg of ['th', 'zh'] as const) {
      const p = basicContract(info as never, terms, lg, MARKED)
      const all = [p.madeAt, p.date, ...p.clauses.map((c) => c.text), ...p.signers.flatMap((s) => [s.name, s.position ?? ''])].join(' ')
      for (const k of FILL_KEYS) expect(all, `${lg} ${k}`).toContain(`⟦${k}⟧`)
      expect('a ⟦regNo⟧ b'.split(MARK_RE)).toEqual(['a ', 'regNo', ' b'])
    }
  })
  it('the signed text never holds place-holders (only the screen does)', () => {
    const p = basicContract(info as never, terms, 'th', {})
    expect(paperLines(p).join(' ')).not.toContain('⟦')
  })
  it('the sign step draws the fill-in contract, a 3-line guide, and the chat links to the contract', () => {
    const src = readFileSync('src/pages/contract.tsx', 'utf8')
    expect(src).toContain('<FillPaper papers={papersMarked}')
    expect(src).toContain("t('cx.todo.h')")
    expect(src).toContain("t('cx.now', { n: at + 1 })")
    expect(readFileSync('src/pages/chat.tsx', 'utf8')).toContain("t('ch.toContract')")
  })
})
