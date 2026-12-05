import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { checkContract, draftFromPost, termsProblem } from './domain/match/contract'
import { identityCheck, parseMrz } from './domain/match/mrz'
import { signBlock } from './domain/match/sign'
import { FILL_KEYS, PRIVATE_FILL } from './domain/match/basicContract'
import { SAMPLE_FILL, SAMPLE_MRZ, SAMPLE_PRIVATE, SAMPLE_RECORD, idHigh } from './pages/contract-steps'
import { SAMPLE_POST } from './pages/contract'

describe('sample contract in one press (owner, 6 Dec 2026: "a button that puts in enough sample data" to try saving as PDF)', () => {
  const today = '2026-12-06'
  it('the filled sample unlocks signing and the PDF: no contract risk, the passport passes, nothing blocks', () => {
    const terms = draftFromPost(SAMPLE_POST as never)
    expect(termsProblem(terms)).toBeFalsy()
    const findings = checkContract(terms, SAMPLE_POST as never)
    const contractHigh = findings.filter((f) => f.severity === 'high').length
    expect(contractHigh).toBe(0)
    const p = parseMrz(SAMPLE_MRZ, today)
    expect(p.ok).toBe(true)
    const idF = p.ok ? identityCheck(p.value, SAMPLE_RECORD, 'TH', today) : null
    expect(idHigh(idF)).toBe(0)
    expect(signBlock({ checked: true, contractHigh, idChecked: true, idHigh: idHigh(idF) })).toBeNull()
  })
  it('fills all 11 blanks with invented data only', () => {
    const all = { ...SAMPLE_FILL, signDate: today, ...SAMPLE_PRIVATE } as unknown as Record<string, string>
    for (const k of FILL_KEYS) expect(all[k]?.trim(), k).toBeTruthy()
    for (const k of PRIVATE_FILL) expect(SAMPLE_FILL).not.toHaveProperty(k) // the private ones stay on the device
    expect(SAMPLE_FILL.regNo).toMatch(/^0+$/)
    for (const k of ['employerSigner', 'witness1', 'witness2'] as const) expect(SAMPLE_FILL[k]).toContain('ตัวอย่าง')
    expect(SAMPLE_MRZ).toContain('E12345678'); expect(SAMPLE_PRIVATE.passport).toBe('E12345678')
  })
  it('the button is on the sample only, on the first screen and at the signing step', () => {
    const c = readFileSync('src/pages/contract.tsx', 'utf8')
    expect(c).toContain('const sampleCard = isSample && <SampleFill onFill={fillSample} />')
    expect(c).toContain("{step === 'check' && !started && sampleCard}")
    expect(c).toMatch(/step === 'sign' && \(<>\s*\{sampleCard\}/)
  })
})

describe('the contract file prints the employer position typed in (found trying the sample, 6 Dec 2026)', () => {
  it('shows the position next to the employer, a line when it is empty', async () => {
    const { paperHtml } = await import('./pages/contract-steps')
    const { basicContract } = await import('./domain/match/basicContract')
    const info = { country: 'TH' as const, province: 'TH-10', company: 'X', position: 'Y', worker: 'MING LI', nationality: 'CN' as const, startDate: '2026-12-15', employment: 'permanent' as const, benefits: [], extras: {} }
    const terms = draftFromPost(SAMPLE_POST as never)
    const esc = (s: string) => s
    const paper = (fill: object) => ({ th: basicContract(info as never, terms, 'th', fill), zh: basicContract(info as never, terms, 'zh', fill) })
    expect(paperHtml(paper(SAMPLE_FILL), 'h', null, esc)).toContain('ผู้จัดการฝ่ายบุคคล')
    expect(paperHtml(paper({}), 'h', null, esc)).toMatch(/· [^<]*______________<\/p>/)
  })
})
