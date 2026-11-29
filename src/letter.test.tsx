// The team's letter to an agency (29 Nov 2026: "forwarded" was only a status; now the team gets a ready letter to send itself)
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { tr } from './i18n/core'
import { fileComplaint } from './domain/match/aftercare'
import { AGENCY_LINE, agencyLetter, letterAgencies, letterLang, letterRef } from './domain/match/agencyLetter'
import { HELPLINES } from './data/helplines'
import { letter30 } from './locales/letter30'

const T = (k: string, v?: Record<string, string | number>, l?: 'th' | 'zh' | 'en') => tr(k as never, v, l)
const day = (iso: string) => iso.slice(0, 10)
const base = { id: 'cm-abc123', caseId: 'case-1', note: 'นายจ้างไม่จ่ายค่าจ้างเดือนตุลาคม', evidence: ['contract', 'payslips'], at: '2026-11-28T09:00:00.000Z', hasCase: true, arrived: true, flags: [] }

describe('the letter to the agency', () => {
  it('is in Thai for an agency in Thailand, with the matter, area, evidence, account, hotline and no worker contact', () => {
    const c = fileComplaint({ ...base, problem: 'unpaid', country: 'TH', province: 'TH-10', loc: { lat: 13.7456, lng: 100.5341 } })
    expect(letterLang(c)).toBe('th')
    const x = agencyLetter(c, T, day)
    for (const k of ['lt.title', 'lt.from', 'lt.body', 'lt.contact']) expect(x, k).toContain(T(k, undefined, 'th'))
    expect(x).toContain(T('rp.ag.thLabourProtection', undefined, 'th'))
    expect(x).toContain(T('prov.TH-10', undefined, 'th'))
    expect(x).toContain(T('rp.p.unpaid', undefined, 'th'))
    expect(x).toContain(`- ${T('rp.ev.payslips', undefined, 'th')}`)
    expect(x).not.toContain(`- ${T('rp.ev.bank', undefined, 'th')}`) // only what the worker has
    expect(x).toContain(base.note)
    expect(x).toContain('13.7456, 100.5341 (https://maps.google.com/?q=13.7456,100.5341)')
    expect(x).toContain(T('lt.line', { n: '1546' }, 'th'))
    expect(x).toContain(letterRef(c))
    expect(x).not.toContain(T('lt.urgent', undefined, 'th'))
    expect(letterRef(c)).toBe('CALL-20261128-ABC123')
  })
  it('is in Chinese for an agency in China, and says when it is urgent', () => {
    const c = fileComplaint({ ...base, note: '', evidence: [], problem: 'forced', country: 'CN', province: 'CN-GD' })
    expect(letterLang(c)).toBe('zh')
    const x = agencyLetter(c, T, day)
    expect(x).toContain(T('lt.title', undefined, 'zh'))
    expect(x).toContain(T('lt.urgent', undefined, 'zh'))
    expect(x).toContain(T('rp.ag.cnPolice', undefined, 'zh'))
    expect(x).toContain(`- ${T('lt.evidence.none', undefined, 'zh')}`)
    expect(x).toContain(T('lt.line', { n: '110' }, 'zh'))
  })
  it('can be written to each agency for the problem; every hotline is one of the checked numbers', () => {
    const c = fileComplaint({ ...base, problem: 'passport', country: 'TH', province: 'TH-10' })
    expect(letterAgencies(c)).toEqual(['thPolice', 'thLabourProtection'])
    expect(agencyLetter(c, T, day, 'thLabourProtection')).toContain(T('rp.ag.thLabourProtection', undefined, 'th'))
    const checked = new Set([...HELPLINES.TH, ...HELPLINES.CN].map((h) => h.tel))
    for (const [a, n] of Object.entries(AGENCY_LINE)) expect(checked.has(n), a).toBe(true)
  })
  it('only the team sees it, and the system sends nothing', () => {
    const v = readFileSync('src/pages/aftercare.tsx', 'utf8')
    expect(v).toContain("{cm.status !== 'acknowledged' && cm.status !== 'false' && <LetterBox cm={cm} />}")
    expect(v.indexOf('<LetterBox cm={cm} />')).toBeGreaterThan(v.indexOf("{viewer === 'team' && ("))
    expect(readFileSync('src/domain/match/agencyLetter.ts', 'utf8')).not.toMatch(/fetch\(|XMLHttpRequest/)
  })
  it('every message has Thai, Chinese and English', () => {
    for (const [k, v] of Object.entries(letter30)) { expect(v.length, k).toBe(3); for (const x of v) expect(x.trim().length, k).toBeGreaterThan(0) }
  })
})

describe('the letter in the team view', () => {
  it('renders folded under the complaint, with the copy and save buttons and the letter text', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server')
    const { LanguageProvider } = await import('./i18n')
    const { ThemeProvider } = await import('./theme')
    const { MatchProvider } = await import('./matchData')
    const { AuthProvider } = await import('./auth')
    const { seedState } = await import('./domain/match/seed')
    const { ComplaintCard } = await import('./pages/aftercare')
    const g = globalThis as { document?: unknown }
    g.document = { documentElement: { getAttribute: () => null, setAttribute: () => {}, removeAttribute: () => {}, lang: 'th' } }
    try {
      const cm = fileComplaint({ ...base, problem: 'unpaid', country: 'TH', province: 'TH-10' })
      const wrap = (viewer: 'team' | 'worker') => renderToStaticMarkup(<ThemeProvider><LanguageProvider><AuthProvider enabled={false}><MatchProvider initial={seedState(Date.parse(base.at))}><ComplaintCard cm={cm} viewer={viewer} onAct={() => {}} /></MatchProvider></AuthProvider></LanguageProvider></ThemeProvider>)
      const out = wrap('team')
      for (const k of ['lt.btn', 'lt.copy', 'lt.save']) expect(out, k).toContain(T(k, undefined, 'th'))
      expect(out).toContain(letterRef(cm))
      const worker = wrap('worker')
      expect(worker).not.toContain(T('lt.btn', undefined, 'th'))
    } finally { delete g.document }
  }, 30_000) // loads the whole page module: slow when every test file runs at once
})
