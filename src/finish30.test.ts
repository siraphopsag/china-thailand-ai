// Finishing what was left of the blueprint (owner, 29 Nov 2026: "cut what costs money, finish the rest")
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { tr } from './i18n/core'
import { chatSignals } from './domain/match/standing'
import { actComplaint, fileComplaint } from './domain/match/aftercare'
import { AGENCY_CHANNEL, AGENCY_LINE, agencyLetter } from './domain/match/agencyLetter'
import { finish30 } from './locales/finish30'

const T = (k: string, v?: Record<string, string | number>, l?: 'th' | 'zh' | 'en') => tr(k as never, v, l)
const src = (p: string) => readFileSync(p, 'utf8')

describe('the AI reads received chat messages with risk signals', () => {
  it('only messages with money, documents or leaving in them are sent; ordinary chat never is', () => {
    expect(chatSignals('ต้องโอนเงินมัดจำก่อนนะ แล้วค่อยไปทำงาน')).toBe(true)
    expect(chatSignals('到了公司先把证件给我们保管')).toBe(true)
    expect(chatSignals('Please pay the deposit before you fly')).toBe(true)
    expect(chatSignals('สวัสดีครับ พรุ่งนี้สะดวกไหม')).toBe(false)
    expect(chatSignals('明天见')).toBe(false)
  })
  it('the receiver only, after the fixed rules, a few per visit, counted with their questions (not team-only)', () => {
    const c = src('src/pages/chat.tsx'), api = src('api/ai.ts')
    expect(c).toContain('useAiCheck(m, canAi && !mine && risk.length === 0 && chatSignals(m.text), lang)')
    expect(c).toContain('const AI_PER_VISIT = 6')
    expect(api).toContain("kind === 'translate' || kind === 'chatcheck' ? 'ask' : kind")
    expect(api).toContain("kind === 'chatcheck' ? chatCheckSystem(lang)")
    expect(api).toContain("if (kind === 'triage' && t.left !== null) return fail('signin', 403)") // the team's readings stay team-only
  })
})

describe('a complaint without evidence', () => {
  it('the team passes it on and the letter asks the agency to inspect', () => {
    const base = { id: 'cm-9', caseId: 'c', note: '', evidence: [], at: '2026-11-29T00:00:00.000Z', hasCase: true, arrived: true, flags: [], country: 'TH' as const, province: 'TH-10', problem: 'unpaid' as const }
    const more = actComplaint(fileComplaint(base), { kind: 'askMore' }, base.at)!
    const f = actComplaint(more, { kind: 'forwardNoEvidence' }, base.at)!
    expect(f.status).toBe('forwarded'); expect(f.noEvidence).toBe(true)
    expect(agencyLetter(f, T, (x) => x.slice(0, 10))).toContain(T('lt.noEvidence', undefined, 'th'))
    expect(actComplaint(f, { kind: 'forwardNoEvidence' }, base.at)).toBeNull()
  })
})

describe('the agencies’ official channels', () => {
  it('government sites only, and every agency has a hotline or a site', () => {
    for (const [k, v] of Object.entries(AGENCY_CHANNEL)) {
      if (v.web) expect(v.web, k).toMatch(/^https:\/\/www\.[a-z0-9.]+\.(go\.th|gov\.cn)$/)
      expect(!!(v.web || AGENCY_LINE[k]), k).toBe(true)
    }
    expect(src('src/pages/aftercare.tsx')).toContain("{t('ag.channel')}")
  })
})

describe('the team checks the Thai ID card photo', () => {
  it('optional, private, deleted as soon as the team decides or after 30 days; only the result is kept', () => {
    const sql = src('supabase/migrations/0031_id_review.sql'), st = src('src/idReviewStore.ts')
    expect(sql).toContain("values ('id-review', 'id-review', false,")
    expect(sql).toContain("using (bucket_id = 'id-review' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));")
    expect(sql).toContain("if not public.is_admin() then raise exception 'not_admin'")
    expect(st).toContain('await sb.storage.from(ID_BUCKET).remove([idPath(userId)]) // the photo goes as soon as the team has decided')
    expect(st).toContain('export const ID_KEEP_DAYS = 30')
    expect(st).toContain("const blob = await shrink(file, 'gallery')")
  })
  it('every new message has Thai, Chinese and English', () => {
    for (const [k, v] of Object.entries(finish30)) { expect(v.length, k).toBe(3); for (const x of v) expect(x.trim().length, k).toBeGreaterThan(0) }
  })
})
