import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { BASIC_CLAUSES, basicContract, paperLines, sharedFill, type ContractInfo } from './domain/match/basicContract'
import { hasContact } from './domain/contact'
import { signBlock } from './domain/match/sign'
import { CLAUSES, checkContract, checkExtra, draftFromPost, riskyDraft } from './domain/match/contract'
import { contractHtml } from './pages/contract-steps'

const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')
const info: ContractInfo = { country: 'TH', province: 'TH-10', company: 'Sample Hotel', position: 'Guest relations', worker: 'LI MING', nationality: 'CN',
  startDate: '2026-12-15', employment: 'permanent', benefits: ['housing', 'meals', 'insurance', 'workDocs'],
  extras: { hours: { from: '09:00', to: '18:00' }, ot: 'paid', contract: 24, probation: 3, pay: 'monthly', housing: 'free', room: 2, meals: 2 } }
const terms = draftFromPost({ salary: { min: 36000, max: 36000, currency: 'THB' }, country: 'TH' })

// owner, 29 Nov 2026: a basic employment contract of the country of work, from the post and the worker, with date, subject and signatures
describe('the basic employment contract', () => {
  it('fills the post and the worker in, leaves the personal numbers as lines, Thai and Chinese', () => {
    const th = basicContract(info, terms, 'th'), zh = basicContract(info, terms, 'zh')
    expect(th.title).toBe('สัญญาจ้างแรงงาน'); expect(zh.title).toBe('劳动合同')
    expect(th.subject).toContain('Guest relations'); expect(th.date).toContain('พ.ศ.'); expect(zh.date).toContain('年')
    expect(th.clauses.map((c) => c.key)).toEqual([...BASIC_CLAUSES])
    const all = paperLines(th).join('\n')
    expect(all).toContain('LI MING'); expect(all).toContain('36,000'); expect(all).toContain('09:00–18:00'); expect(all).toContain('24 เดือน')
    expect(all).toContain('15 ธันวาคม 2569') // the Buddhist year in Thai
    expect(all).toContain('หนังสือเดินทางเลขที่ ________________') // the passport number is written by hand
    expect(paperLines(zh).join('\n')).toContain('乙方（劳动者）：LI MING')
    expect(th.signers.map((s) => s.role)).toEqual(['employer', 'worker', 'witness1', 'witness2'])
  })
  it('China: Chinese social insurance and the 30-day notice; Thai text prevails in Thailand, Chinese in China', () => {
    const cn = basicContract({ ...info, country: 'CN', province: 'CN-GD', nationality: 'TH' }, { ...terms, currency: 'CNY' }, 'zh')
    expect(paperLines(cn).join('\n')).toContain('依法为乙方缴纳社会保险'); expect(paperLines(cn).join('\n')).toContain('提前三十日')
    expect(basicContract(info, terms, 'th').clauses.slice(-1)[0].text).toContain('ฉบับภาษาไทยเป็นหลัก')
    expect(cn.clauses.slice(-1)[0].text).toContain('以中文文本为准')
  })
  it('the checks point at the clauses of this contract; a risky draft shows in its text', () => {
    expect(CLAUSES).toBe(BASIC_CLAUSES)
    const risky = riskyDraft({ salary: { min: 36000, max: 36000, currency: 'THB' }, country: 'TH' })
    const f = checkContract(risky, { salary: { min: 36000, max: 36000, currency: 'THB' }, country: 'TH', province: 'TH-10' })
    expect(f.find((x) => x.flag === 'passportKept')?.clause).toBe(BASIC_CLAUSES.indexOf('documents') + 1)
    expect(paperLines(basicContract(info, risky, 'th')).join('\n')).toContain('นายจ้างเก็บพาสปอร์ต')
  })
  it('the printed and Word contract: both languages clause by clause and four signature boxes', () => {
    const papers = { th: basicContract(info, terms, 'th'), zh: basicContract(info, terms, 'zh') }
    const h = contractHtml({ th: [], zh: [] }, 'abc', 'x', 'y', null, papers)
    expect(h).toContain('สัญญาจ้างแรงงาน'); expect(h).toContain('劳动合同'); expect(h.match(/class="ln"/g)?.length).toBe(4)
    expect(h).toContain('พยาน คนที่ 1'); expect(h).toContain('见证人2'); expect(h).toContain('SHA-256: abc')
    expect(src('./pages/contract.tsx')).toContain('<SignStep sign={w.sign} hash={hash} block={block} sides={chosen.sides} docs={docs} papers={papers}') // shown with the signatures
  })
})

// owner, 29 Nov 2026: fill the blanks on the web, the employer's own clauses, one check with the rules and the AI
describe('filling the contract', () => {
  it('the blanks show what was typed; the private ones never reach the shared text', () => {
    const fill = { madeAt: 'Bangkok office', signDate: '2026-12-01', regNo: '0105599000001', witness1: 'Witness A', passport: 'EA1234567', birth: '1999-05-04', workerAddress: 'Room 1' }
    const th = paperLines(basicContract(info, terms, 'th', fill)).join('\n')
    expect(th).toContain('0105599000001'); expect(th).toContain('EA1234567')
    expect(basicContract(info, terms, 'th', fill).madeAt).toContain('Bangkok office'); expect(basicContract(info, terms, 'th', fill).date).toContain('1 ธันวาคม 2569')
    const shared = paperLines(basicContract(info, terms, 'th', sharedFill(fill))).join('\n')
    expect(shared).not.toContain('EA1234567'); expect(shared).not.toContain('Room 1'); expect(shared).toContain('0105599000001')
    expect(basicContract(info, terms, 'th', fill).signers[2].name).toBe('Witness A')
  })
  it('the employer’s extra clauses come before the end; traps in them are caught in Thai, Chinese and English', () => {
    const p = basicContract(info, terms, 'th', { extra: ['ห้ามนำอาหารเข้าห้องพัก'] })
    expect(p.clauses.map((c) => c.key).indexOf('extra')).toBe(BASIC_CLAUSES.indexOf('end'))
    const flags = (x: string) => checkExtra([x], 'TH', hasContact).map((f) => f.flag)
    expect(flags('นายจ้างจะเก็บพาสปอร์ตไว้ตลอดสัญญา')).toContain('extraPassport')
    expect(flags('ลูกจ้างห้ามลาออกก่อนครบ 2 ปี')).toContain('extraNoQuit')
    expect(flags('员工须偿还中介费 5000 元')).toContain('extraDebt')
    expect(flags('Workers are not allowed to leave the dormitory after 8 pm')).toContain('extraConfine')
    expect(flags('มาสายถูกปรับ 500 บาท')).toContain('extraFines')
    expect(flags('ติดต่อ LINE: boss_99')).toContain('extraContact')
    expect(flags('ห้ามนำอาหารเข้าห้องพัก')).toEqual([])
  })
  it('a high-risk AI verdict on this text locks signing; the page checks everything with one button', () => {
    expect(signBlock({ checked: true, contractHigh: 0, idChecked: true, idHigh: 0, aiHigh: true })).toBe('aiRisk')
    expect(signBlock({ checked: true, contractHigh: 0, idChecked: true, idHigh: 0, aiHigh: false })).toBeNull()
    const page = src('./pages/contract.tsx')
    expect(page).toContain("const aiHigh = !!w.aiVerdict && w.aiVerdict.hash === hash && w.aiVerdict.verdict === 'high_risk'")
    expect(page).toContain('const clauses = basicContract(info, w.terms, lang, shared).clauses') // the AI never gets the private blanks
    expect(src('./contractStore.ts')).toContain("const PKEY = 'call.contract.private.v1'")
    // a contract with no pay is caught by the rules too (found with the AI on Preview, 29 Nov 2026)
    expect(checkContract({ ...terms, pay: 0 }, { salary: null, country: 'TH', province: 'TH-10' }).map((f) => f.flag)).toContain('payMissing')
  })
})
