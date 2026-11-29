// Stars, warnings, appeals, cancelled posts and reported chat messages (owner, 29 Nov 2026: the purple stars of the blueprint)
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { LanguageProvider } from './i18n'
import { tr } from './i18n/core'
import { ThemeProvider } from './theme'
import { MatchProvider } from './matchData'
import { AuthProvider } from './auth'
import { seedState } from './domain/match/seed'
import { ME, MY_EMPLOYER, type MatchState } from './domain/match/types'
import { LOW_STARS, MIN_REVIEWS, WARN_LIMIT, chatRisk, localWarnings, recentWarnings, reviewReasons } from './domain/match/standing'
import { appealProblem } from './standingStore'
import { StandingCard } from './pages/standingView'
import { standing29 } from './locales/standing29'

const NOW = Date.parse('2026-11-29T08:00:00.000Z')
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const T = (k: string, v?: Record<string, string | number>) => esc(tr(k as never, v, 'th'))
function html(node: ReactNode, st: MatchState): string {
  const g = globalThis as { document?: unknown }
  const had = 'document' in g, prev = g.document
  g.document = { documentElement: { getAttribute: () => null, setAttribute: () => {}, removeAttribute: () => {}, lang: 'th' } }
  try { return renderToStaticMarkup(<ThemeProvider><LanguageProvider><AuthProvider enabled={false}><MatchProvider initial={st}>{node}</MatchProvider></AuthProvider></LanguageProvider></ThemeProvider>) }
  finally { if (had) g.document = prev; else delete g.document }
}
const sql = readFileSync('supabase/migrations/0028_standing.sql', 'utf8')

describe('stars: only from people who worked together, shown when both sides have reviewed, an average from 3 on', () => {
  it('reviews are hidden until the other side of the same case has reviewed, or for 14 days', () => {
    expect(sql).toContain("exists (select 1 from public.worker_reviews w where w.case_id = r.case_id) or r.at <= now() - interval '14 days'")
    expect(sql).toContain("exists (select 1 from public.employer_reviews e where e.case_id = r.case_id) or r.at <= now() - interval '14 days'")
    expect(MIN_REVIEWS).toBe(3)
    const a = readFileSync('src/pages/aftercare.tsx', 'utf8')
    expect(a.match(/if \(s\.n < MIN_REVIEWS\) return/g)?.length).toBe(2) // employers and workers
    expect(readFileSync('src/pages/board.tsx', 'utf8')).toContain('<EmployerRating employerId={post.employerId} compact />')
  })
})

describe('warnings, kept apart from stars; a person on the team decides', () => {
  it('3 warnings in 180 days, a low average from 3 reviews, or an explanation put an account on the team’s list', () => {
    expect(reviewReasons({ warnings: WARN_LIMIT, stars: [], appeals: 0 })).toEqual(['warnings'])
    expect(reviewReasons({ warnings: 2, stars: [{ n: 3, avg: LOW_STARS - 0.1 }], appeals: 0 })).toEqual(['stars'])
    expect(reviewReasons({ warnings: 0, stars: [{ n: 2, avg: 1 }], appeals: 0 })).toEqual([]) // too few reviews to judge
    expect(reviewReasons({ warnings: 0, stars: [], appeals: 1 })).toEqual(['appeal'])
    const old = new Date(NOW - 200 * 86_400_000).toISOString(), recent = new Date(NOW - 5 * 86_400_000).toISOString()
    expect(recentWarnings([{ kind: 'chat_contact', at: old }, { kind: 'post_removed', at: recent }], NOW)).toEqual([{ kind: 'post_removed', at: recent }])
    expect(sql).toContain("where s.warn >= 3 or (s.en >= 3 and s.ea < 2.5) or (s.wn >= 3 and s.wa < 2.5) or s.ap > 0")
    expect(sql).not.toMatch(/suspended = true[^;]*warn/) // nothing suspends by itself
  })
  it('the demo counts my own ended matches and cancelled posts', () => {
    const st = seedState(NOW)
    const post = st.posts.find((p) => p.employerId === MY_EMPLOYER) ?? { ...st.posts[0], employerId: MY_EMPLOYER }
    const mine: MatchState = { ...st, posts: [{ ...post, cancelledAt: '2026-11-28T00:00:00.000Z' }, ...st.posts.filter((p) => p.id !== post.id)],
      acceptances: [{ id: 'x1', postId: post.id, seekerId: ME, status: 'rejected', at: '2026-11-27T00:00:00.000Z', decidedAt: '2026-11-27T01:00:00.000Z', endedFor: 'contact', endedBy: 'seeker' } as MatchState['acceptances'][number]] }
    expect(localWarnings(mine).map((w) => w.kind).sort()).toEqual(['chat_contact', 'post_cancelled'])
  })
  it('an explanation: 10–500 characters, no contact details; the database checks the same', () => {
    expect(appealProblem('สั้นไป')).toBe('short')
    expect(appealProblem('โทรหาผมที่ 081 234 5678 ได้เลยครับ')).toBe('contact')
    expect(appealProblem('นายจ้างให้ดาวต่ำเพราะผมลาป่วยตามสิทธิ์ครับ')).toBeNull()
    expect(sql).toContain("check (char_length(btrim(body)) between 10 and 500)"); expect(sql).toContain("if not public.no_contact(p_body) then raise exception 'contact'")
  })
  it('my standing card shows stars, warnings (x of 3) and the way to explain', () => {
    const st = seedState(NOW); st.role = 'employer'
    const h = html(<StandingCard />, st)
    for (const k of ['sd.h', 'sd.stars.emp', 'sd.warn', 'sd.appeal', 'sd.blind']) expect(h, k).toContain(T(k))
    expect(h).toContain(T('sd.warnN', { n: 0 }))
  })
})

describe('a post on which chat violations ended 3 matches is cancelled', () => {
  it('cancelled (hidden for good) with a warning; the team can bring it back', () => {
    expect(sql).toContain('update public.posts set hidden = true, held = false, cancelled_at = now() where id = a.post_id and cancelled_at is null;')
    expect(sql).toContain("insert into public.account_warnings (user_id, kind, ref) values (emp, 'post_cancelled', a.post_id)")
    expect(sql).toContain('update public.posts set hidden = false, held = false, cancelled_at = null where id = p_post;')
    expect(sql).toContain("insert into public.account_warnings (user_id, kind, ref) values (emp, 'post_removed', p_post)")
  })
})

describe('chat messages that may be illegal', () => {
  it('marks passport keeping, fees and debt, confinement, scam work and threats in Thai, Chinese and English', () => {
    expect(chatRisk('นายจ้างจะยึดพาสปอร์ตไว้ตลอดสัญญา')).toContain('passport')
    expect(chatRisk('到了以后护照交给公司保管')).toContain('passport')
    expect(chatRisk('You must pay a recruitment fee first')).toContain('fee')
    expect(chatRisk('ต้องจ่ายค่าหัวคิว 30,000 บาทก่อนเดินทาง')).toContain('fee')
    expect(chatRisk('工作期间不准离开宿舍')).toContain('confine')
    expect(chatRisk('งานคอลเซ็นเตอร์หลอก เงินดี')).toContain('scam')
    expect(chatRisk('你不干活就威胁你家人')).toContain('threat')
    expect(chatRisk('สวัสดีครับ เริ่มงานได้วันจันทร์ไหมครับ')).toEqual([])
    expect(chatRisk('明天几点面试？')).toEqual([])
  })
  it('the other side can report a message; the team reads it (with the AI on request) and decides; an upheld report is a warning', () => {
    const c = readFileSync('src/pages/chat.tsx', 'utf8')
    expect(c).toContain('const risk = !mine && !m.phrase ? chatRisk(m.text) : []')
    expect(c).toContain('const reports = useChatReports(accId ?? \'\', remote)')
    expect(sql).toContain('if not found or public.chat_side(m.acceptance_id) is null or m.sender = auth.uid() then raise exception')
    expect(sql).toContain("if p_upheld then insert into public.account_warnings (user_id, kind, ref) values (r.sender, 'chat_illegal', r.message_id)")
    const api = readFileSync('api/ai.ts', 'utf8')
    expect(api).toContain("kind === 'triage' ? (reported ? chatReportSystem(lang) : triageSystem(lang))")
  })
  it('every new message has Thai, Chinese and English', () => {
    for (const [k, v] of Object.entries(standing29)) { expect(v.length, k).toBe(3); for (const x of v) expect(x.trim().length, k).toBeGreaterThan(0) }
  })
})
