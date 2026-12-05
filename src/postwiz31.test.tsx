// The post form one step at a time (owner, 29 Nov 2026: "everything is piled on one side, and people skip the job details").
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { LanguageProvider } from './i18n'
import { tr } from './i18n/core'
import { Completeness, POST_STEPS, PostPreview, STEP_META, STEP_OF_FIELD, StepRow, missingSteps } from './pages/postWizard'
import { postwiz31 } from './locales/postwiz31'
import { vaguePosition } from './domain/match/positionCheck'
import { DatePick, HALF_HOURS, SHIFTS, TimeSelect } from './components/timeDate'

const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const T = (k: string, v?: Record<string, string | number>) => esc(tr(k as never, v, 'th'))
function html(node: ReactNode): string {
  const g = globalThis as { document?: unknown }
  const had = 'document' in g, prev = g.document
  g.document = { documentElement: { getAttribute: () => null, setAttribute: () => {}, lang: 'th' } }
  try { return renderToStaticMarkup(<LanguageProvider>{node}</LanguageProvider>) } finally { if (had) g.document = prev; else delete g.document }
}

describe('one step at a time', () => {
  it('eight steps; pay and working hours are required now, place and details are not; the last one checks and posts', () => {
    expect([...POST_STEPS]).toEqual(['job', 'skills', 'lang', 'pay', 'hours', 'contract', 'place', 'review'])
    expect(POST_STEPS.filter((k) => STEP_META[k].req)).toEqual(['job', 'skills', 'lang', 'pay', 'hours', 'contract'])
    expect(missingSteps({ job: false, pay: true, hours: true })).toEqual(['pay', 'hours'])
    for (const f of ['emp-company', 'emp-salary', 'emp-hours', 'emp-start', 'emp-langs', 'emp-details']) expect(STEP_OF_FIELD[f], f).toBeTruthy()
  })
  it('Next waits for the step’s required fields; Enter moves on a step; posting waits for every required step; a problem opens its step', () => {
    const h = src('./pages/hire.tsx')
    expect(h).toContain("pay: salMin.trim() === '' || salMax.trim() === '', hours: !hFrom || !hTo || !ex.days || hoursBad, contract: !start,")
    expect(h).toContain('const next = () => { if (need[stepK]) { setStepErr(true);')
    expect(h).toContain("if (stepK !== 'review') { next(); return }")
    expect(h).toContain('if (missing.length) { goStep(missing[0]); setStepErr(true); return }')
    expect(h).toContain("if (marked[0]) goStep(STEP_OF_FIELD[marked[0].key] ?? 'job')")
    expect(h).toContain(`<legend className="label">{t('m.f.salary')}<Req /></legend>`)
    expect(h).toContain(`<TimeSelect id="emp-hours" label={t('pf.h.from')} value={hFrom} onChange={setHFrom} />`) // 24-hour, no am/pm
    // beside the step on a computer: what job seekers will see and how complete the post is
    expect(h).toContain('<div className="grid lg:grid-cols-[minmax(0,1fr)_20rem] gap-4 items-start">')
    expect(h).toContain('<PostPreview d={preview} />'); expect(h).toContain('<Completeness need={need} onGo={goStep} />')
  })
  it('the row of steps names the current one; the preview says what is not filled in; completeness counts the required parts', () => {
    const row = html(<StepRow at="pay" need={{ job: false, skills: true }} visited={new Set(['job', 'skills', 'pay'])} onGo={() => {}} />)
    expect(row).toContain(T('pw.step', { n: 4, total: 8 })); expect(row).toContain('aria-current="step"')
    const prev = html(<PostPreview d={{ position: 'พนักงานคลังสินค้า', company: 'ร้าน A', place: 'กรุงเทพฯ', pay: null, hours: '08:00–17:00', days: null, start: null, langs: [], chips: [], people: '2 คน' }} />)
    expect(prev).toContain(T('pw.preview.h')); expect(prev).toContain('พนักงานคลังสินค้า'); expect(prev.split(T('pw.notSaid')).length - 1).toBe(3)
    const full = html(<Completeness need={{ job: false, skills: false, lang: true, pay: true, hours: false, contract: false }} onGo={() => {}} />)
    expect(full).toContain(T('pw.full.n', { n: 4, total: 6 })); expect(full).toContain(T('pw.full.go'))
  })
  it('a position that says nothing is caught (owner: "ไม่บอก"); real titles pass, also ones containing such a word', () => {
    for (const x of ['ไม่บอก', 'ไม่ระบุ', 'test', 'TEST', 'xxx', '---', '123', 'aaaa', 'งาน', '不知道', 'ทดสอบ']) expect(vaguePosition(x), x).toBe(true)
    for (const x of ['พนักงานคลังสินค้า', 'ล่ามภาษาจีน', 'พนักงานทดสอบระบบ', 'QA tester', 'Production Supervisor', '仓库管理员', 'Hr']) expect(vaguePosition(x), x).toBe(false)
    expect(src('./pages/hire.tsx')).toContain('job: company.trim().length < 2 || position.trim().length < 2 || vague ||')
  })
  it('times are 24-hour every half hour with the usual shifts; a date is day, month by name and year (B.E. in Thai)', () => {
    expect(HALF_HOURS).toHaveLength(48); expect(HALF_HOURS[12]).toBe('06:00'); expect(HALF_HOURS[36]).toBe('18:00')
    expect(SHIFTS).toContainEqual(['06:00', '18:00'])
    const sel = html(<TimeSelect value="18:00" onChange={() => {}} label="x" />)
    expect(sel).toContain('>18:00 น.</option>'); expect(sel).not.toMatch(/\b(AM|PM)\b/)
    const d = html(<DatePick id="d" value="2026-12-13" onChange={() => {}} min="2026-11-29" max="2028-11-28" now={Date.parse('2026-11-29T08:00:00Z')} />)
    expect(d).toContain('ธันวาคม'); expect(d).toContain('>2569</option>'); expect(d).toContain(T('td.in2w'))
    expect(src('./pages/hire.tsx')).toContain('<DatePick id="emp-start"')
  })
  it('the last step speaks plainly; the AI check is wide on a computer; skill groups are big buttons', () => {
    expect(T('m.f.workRight')).toBe(esc('ไม่ช่วยทำวีซ่าหรือใบอนุญาตทำงาน')); expect(T('pf.final.lead')).toContain('ถ้าไม่ติ๊กอะไรเลย')
    expect(src('./components/modal.tsx')).toContain("wide === 'xl' ? 'max-w-lg lg:max-w-4xl'")
    expect(src('./pages/hire.tsx')).toContain('<AiCheckResult res={aiOk.result} left={aiOk.left} cols />')
    expect(src('./index.css')).toMatch(/\.sk-tab-name \{ font-size: .8125rem; font-weight: 700/)
  })
  it('start from an earlier post (everything but the start date; the area only in the same place); the profile gives the business type and introduction', () => {
    const h = src('./pages/hire.tsx')
    expect(h).toContain('{!editing && mine.length > 0 && (')
    expect(h).toContain("setStart(''); setLangs(i.languages)")
    expect(h).toContain('setEx(samePlace ? e : { ...e, area: undefined })')
    expect(h).toContain("useEffect(() => { if (!editing && biz.industry) setIndustry((x) => (x === 'manufacturing' ? biz.industry as Industry : x)) }, [biz.industry, editing])")
    expect(h).toContain("{biz.about.trim() && !details.includes(biz.about.trim()) && <button")
    expect(h).toContain(".slice(0, 600)); clear('emp-details')") // never longer than the details allow
  })
  it('every new message has Thai, Chinese and English in the right scripts', () => {
    for (const [k, [th, zh, en]] of Object.entries(postwiz31)) {
      expect(th, k).toMatch(/[฀-๿]/); expect(zh, k).toMatch(/[一-鿿]/); expect(en, k).toMatch(/[A-Za-z]/)
      expect(en, k).not.toMatch(/[฀-๿一-鿿]/)
    }
  })
})
