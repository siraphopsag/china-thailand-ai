// Saved posts like Instagram, and the apply page that reads as applying (owner, 1 Dec 2026)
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
import type { MatchState } from './domain/match/types'
import { toggleSaved } from './savedStore'
import { SaveButton } from './components/saveButton'
import { SavedPosts } from './pages/saved'
const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')
const NOW = Date.parse('2026-10-03T08:00:00.000Z')
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const T = (k: string, v?: Record<string, string | number>) => esc(tr(k as never, v, 'th'))
function html(node: ReactNode, st: MatchState): string {
  const g = globalThis as { document?: unknown }
  const had = 'document' in g, prev = g.document
  g.document = { documentElement: { getAttribute: () => null, setAttribute: () => {}, removeAttribute: () => {}, lang: 'th' } }
  try { return renderToStaticMarkup(<ThemeProvider><LanguageProvider><AuthProvider enabled={false}><MatchProvider initial={st}>{node}</MatchProvider></AuthProvider></LanguageProvider></ThemeProvider>) }
  finally { if (had) g.document = prev; else delete g.document }
}

describe('saved posts', () => {
  it('one tap saves (newest first), another removes; at most 500', () => {
    const a = toggleSaved([], 'p1', '2026-12-01T00:00:00Z')
    const b = toggleSaved(a, 'p2', '2026-12-01T01:00:00Z')
    expect(b.map((x) => x.postId)).toEqual(['p2', 'p1'])
    expect(toggleSaved(b, 'p1', 'x').map((x) => x.postId)).toEqual(['p2'])
    const many = Array.from({ length: 500 }, (_, i) => ({ postId: `x${i}`, at: 'a' }))
    expect(toggleSaved(many, 'new', 'b')).toHaveLength(500)
  })
  it('the bookmark is a toggle button named after the post', () => {
    const h = html(<SaveButton postId="p1" title="พนักงานคลัง" />, { ...seedState(NOW), role: 'seeker' })
    expect(h).toContain('aria-pressed="false"'); expect(h).toContain(T('sv.saveOf', { p: 'พนักงานคลัง' }))
  })
  it('the saved list says it is private and is empty at first', () => {
    const h = html(<SavedPosts />, { ...seedState(NOW), role: 'seeker' })
    expect(h).toContain(T('sv.private')); expect(h).toContain(T('sv.none'))
  })
  it('only my own profile has the Saved tab; board cards and the post page carry the bookmark', () => {
    const pv = src('./pages/profileView.tsx')
    expect(pv).toContain("const savedTab: ProfileTab = { k: 'saved', label: t('sv.tab')")
    expect(pv.match(/savedTab/g)!.length).toBe(3) // defined once, used in my employer page and my seeker page only
    expect(src('./pages/board.tsx')).toContain('<SaveButton postId={post.id} title={post.position}')
    expect(src('./pages/postView.tsx')).toContain('<SaveButton postId={p.id} title={p.position} pill')
  })
  it('SQL 0035: each person reads, adds and removes only their own rows', () => {
    const sql = src('../supabase/migrations/0035_saved_posts.sql')
    expect(sql).toContain('enable row level security')
    for (const k of ['for select to authenticated using (user_id = auth.uid())', 'for insert to authenticated with check (user_id = auth.uid())', 'for delete to authenticated using (user_id = auth.uid())']) expect(sql).toContain(k)
    expect(sql).not.toMatch(/for update/)
  })
})

describe('the apply page reads as applying', () => {
  it('no cover or big logo; the title first, the company one small line; phones get an apply bar, computers a sticky apply box', () => {
    const pv = src('./pages/postView.tsx'), post = src('./pages/post.tsx')
    const head = pv.slice(pv.indexOf('export function PostHero'), pv.indexOf('/** one key fact as a tile */'))
    expect(head).not.toContain('pp-cover'); expect(head).not.toContain('pp-logo')
    expect(pv.indexOf('id="pp-h1"')).toBeLessThan(pv.indexOf("t('pa.by')"))
    expect(post).toContain('<div className="pa-bar lg:hidden print:hidden">')
    expect(post).toContain('card pa-box space-y-3 scroll-mt-24 lg:sticky lg:top-20')
  })
})

describe('sample answers in the post form, one step at a time (owner, 1 Dec 2026)', () => {
  it('each call fills one step only, with invented names that say they are samples', async () => {
    const { sampleFor } = await import('./domain/match/sampleFill')
    let i = 0; const r = () => [0.1, 0.5, 0.9, 0.3][i++ % 4]
    const job = sampleFor('job', { position: '', company: '', country: 'TH' }, r)
    expect(job.position).toBeTruthy(); expect(job.company).toContain('ตัวอย่าง'); expect(job.salMin).toBeUndefined(); expect(job.skills).toBeUndefined()
    expect(sampleFor('job', { position: '', company: 'มีแล้ว', country: 'TH' }, r).company).toBeUndefined() // a typed company stays
    const pay = sampleFor('pay', { position: job.position!, company: '', country: 'CN' }, r)
    expect(pay.currency).toBe('CNY'); expect(Number(pay.salMax)).toBeGreaterThan(Number(pay.salMin)); expect(pay.position).toBeUndefined()
    expect(sampleFor('skills', { position: 'พนักงานคลังสินค้า', company: '', country: 'TH' }, r).skills).toEqual(['warehouse_operations', 'supply_chain'])
    expect(sampleFor('hours', { position: '', company: '', country: 'TH' }, r).hFrom).toMatch(/^\d\d:\d\d$/)
  })
})

describe('the post check knows the newer skills (owner, 1 Dec 2026)', () => {
  it('every sample job passes the skill-vs-field check (a warehouse post asking for warehouse work was told its skills did not fit)', async () => {
    const { precheck } = await import('./domain/match/precheck')
    const { sampleFor } = await import('./domain/match/sampleFill')
    for (let i = 0; i < 12; i++) {
      const j = sampleFor('job', { position: '', company: '', country: 'TH' }, () => i / 12 + 0.01)
      const sk = sampleFor('skills', { position: j.position!, company: '', country: 'TH' })
      const r = precheck({ company: 'x', position: j.position!, industry: j.industry!, skills: sk.skills!, minYears: 0, details: 'งานประจำในทีมเล็ก มีพี่เลี้ยงสอนงานช่วงแรก ทำงานเป็นกะตามตาราง', headcount: 1, employment: 'permanent', salary: { min: 15000, max: 18000, currency: 'THB' }, startDate: '2027-01-01', languages: [], education: 'none', benefits: [], place: { country: 'TH', province: 'TH-10' } } as never, '2026-12-01T00:00:00Z')
      expect(r.warnings, j.position).not.toContain('skillMismatch')
    }
  })
})
