// The post form one step at a time (owner, 29 Nov 2026: "everything is piled on one side, and people skip the job details").
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { LanguageProvider } from './i18n'
import { tr } from './i18n/core'
import { Completeness, POST_STEPS, PostPreview, STEP_META, STEP_OF_FIELD, StepRow, missingSteps } from './pages/postWizard'
import { postwiz31 } from './locales/postwiz31'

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
    expect(h).toContain("pay: salMin.trim() === '' || salMax.trim() === '', hours: !hFrom || !hTo || !ex.days, contract: !start,")
    expect(h).toContain('const next = () => { if (need[stepK]) { setStepErr(true);')
    expect(h).toContain("if (stepK !== 'review') { next(); return }")
    expect(h).toContain('if (missing.length) { goStep(missing[0]); setStepErr(true); return }')
    expect(h).toContain("if (marked[0]) goStep(STEP_OF_FIELD[marked[0].key] ?? 'job')")
    expect(h).toContain(`<legend className="label">{t('m.f.salary')}<Req /></legend>`)
    expect(h).toContain('<input id="emp-hours" type="time" className="input" aria-required="true"')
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
  it('every new message has Thai, Chinese and English in the right scripts', () => {
    for (const [k, [th, zh, en]] of Object.entries(postwiz31)) {
      expect(th, k).toMatch(/[฀-๿]/); expect(zh, k).toMatch(/[一-鿿]/); expect(en, k).toMatch(/[A-Za-z]/)
      expect(en, k).not.toMatch(/[฀-๿一-鿿]/)
    }
  })
})
