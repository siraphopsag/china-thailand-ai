import { describe, expect, it } from 'vitest'
import { tr } from './i18n/core'
import { reportHtml, reportLangs } from './domain/match/reportPack'
import { AGENCY_LINE } from './domain/match/agencyLetter'
import { inAppBrowser, markDraft } from './printDoc'
import { contractFile } from './pages/contract-steps'

const T = (k: string, v?: Record<string, string | number>, l?: 'th' | 'zh' | 'en') => tr(k as never, v, l)
const base = { problem: 'unpaid' as const, country: 'TH' as const, province: 'TH-10', note: 'ไม่ได้รับเงินสองเดือน', evidence: ['payslips'], when: '7 Dec 2026', loc: null }

describe('saving as PDF (owner, 7 Dec 2026)', () => {
  it('the report is in the agency’s language and the worker’s (English when they are the same)', () => {
    expect(reportLangs('TH', 'zh')).toEqual(['th', 'zh'])
    expect(reportLangs('CN', 'th')).toEqual(['zh', 'th'])
    expect(reportLangs('TH', 'th')).toEqual(['th', 'en'])
  })
  it('one page with both languages, the hotline, the ticked evidence, the worker’s words and the AI translation under them', () => {
    const h = reportHtml({ ...base, langs: ['th', 'zh'], noteTx: { zh: '两个月没有拿到工资' } }, T, (a) => AGENCY_LINE[a])
    expect(h).toContain(tr('rp.doc.title' as never, undefined, 'th'))
    expect(h).toContain(tr('rp.doc.title' as never, undefined, 'zh'))
    expect(h).toContain(tr('rp.ag.thLabourProtection' as never, undefined, 'zh'))
    expect(h).toContain('1546')
    expect(h).toContain(`☑ ${tr('rp.ev.payslips' as never, undefined, 'zh')}`)
    expect(h).toContain('ไม่ได้รับเงินสองเดือน')
    expect(h).toContain('两个月没有拿到工资')
    expect(h).toContain(tr('prov.TH-10' as never, undefined, 'zh'))
  })
  it('the worker’s words are escaped', () => {
    expect(reportHtml({ ...base, note: '<script>x</script>', langs: ['th', 'en'] }, T, () => undefined)).not.toContain('<script>x')
  })
  it('a contract not yet checked can be saved, marked as a draft in Thai and Chinese', () => {
    const docs = { th: ['ข้อ 1'], zh: ['第1条'] }
    const draft = contractFile(docs, 'abc', 'Co', 'W', null, undefined, true)
    expect(draft).toContain(tr('pd.draft' as never, undefined, 'th'))
    expect(draft).toContain(tr('pd.draft' as never, undefined, 'zh'))
    expect(contractFile(docs, 'abc', 'Co', 'W', null, undefined, false)).not.toContain('call-draft')
    expect(markDraft('<html><head></head><body>x</body></html>', 'a<b')).toContain('a&lt;b')
  })
  it('chat apps’ own browsers are told to open the page in Chrome or Safari', () => {
    expect(inAppBrowser('Mozilla/5.0 (iPhone) Line/13.0')).toBe(true)
    expect(inAppBrowser('Mozilla/5.0 (Linux; Android 13) MicroMessenger/8.0')).toBe(true)
    expect(inAppBrowser('Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537')).toBe(false)
  })
})
