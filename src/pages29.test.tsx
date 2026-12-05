// Settings, Help and Membership redesign (owner, 29 Nov 2026: "the three pages look old and plain")
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { LanguageProvider } from './i18n'
import { tr } from './i18n/core'
import { ThemeProvider, ACCENTS, TEXT_SIZES } from './theme'
import { MatchProvider } from './matchData'
import { AuthProvider } from './auth'
import { seedState } from './domain/match/seed'
import { FREE_POSTS_PER_WEEK, MEMBER_PINS_PER_WEEK, MEMBER_POSTS_PER_WEEK, PINS_PER_WEEK, type MatchState } from './domain/match/types'
import { SettingsPage } from './pages/settings'
import { HelpPage } from './pages/help'
import { MemberPage } from './pages/member'
import { help29 } from './locales/help29'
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

describe('Settings in the iPhone style', () => {
  it('grouped rows with a coloured icon, segmented controls, five text-size buttons, round swatches, a switch and a preview', () => {
    const h = html(<SettingsPage />, seedState(NOW))
    for (const k of ['st2.g.look', 'st2.g.smooth', 'st2.g.more', 'st2.preview', 'm.settings.lang', 'm.settings.theme', 'm.settings.text', 'm.settings.accent', 'm.settings.motion', 'm.settings.lite']) expect(h, k).toContain(T(k))
    expect(h.match(/class="ios-group"/g)!.length).toBeGreaterThanOrEqual(3)
    expect(h.match(/class="size-pick-a"/g)!.length).toBe(TEXT_SIZES.length) // five buttons, no slider
    expect(h).not.toContain('type="range"')
    for (const a of ACCENTS) expect(h).toContain(`swc swatch-${a}`)
    expect(h).toContain('role="switch" class="sw"')
    for (const to of ['/help', '/member', '/privacy', '/terms']) expect(h).toContain(`href="${to}"`)
  })
})

describe('Help', () => {
  it('a search box, topics, folding answers, first steps for each role, the policies in short with links, and a contact box', () => {
    const h = html(<HelpPage />, seedState(NOW))
    expect(h).toContain('type="search"')
    for (const k of ['hp.t.start', 'hp.t.seek', 'hp.t.hire', 'hp.t.contract', 'hp.t.safe', 'hp.t.member', 'hp.t.account']) expect(h, k).toContain(T(k))
    expect(h.match(/<details class="hp-qa/g)!.length).toBe(6) // six first, then a button for all 16
    expect(h).toContain(T('hp.all', { n: 16 }))
    expect(h).toContain(T('hp.a.pins', { pins: PINS_PER_WEEK, mpins: MEMBER_PINS_PER_WEEK })) // the numbers the site uses
    expect(h).toContain(T('hp.a.posts', { posts: FREE_POSTS_PER_WEEK, mposts: MEMBER_POSTS_PER_WEEK }))
    expect(h.match(/class="hp-step"/g)!.length).toBe(5) // each step is one row that opens its page (owner, 30 Nov 2026: like LINE)
    for (const k of ['hp.p.pdpa', 'hp.p.rights', 'hp.p.device', 'hp.p.ai', 'hp.p.terms']) expect(h, k).toContain(T(k))
    for (const to of ['/privacy', '/terms', '/safety', '/sos']) expect(h).toContain(`href="${to}"`)
    expect(h).toContain('href="tel:1694"'); expect(h).toContain('href="mailto:c.a.l.l.project00@gmail.com"')
  })
  it('every new message has Thai, Chinese and English', () => {
    for (const [k, v] of Object.entries(help29)) { expect(v.length, k).toBe(3); expect(v[0], k).toMatch(/[฀-๿]|^[A-Za-z0-9 ,.:·()–—“”’/{}-]+$/); expect(v[1], k).toMatch(/[一-鿿]|^[A-Za-z0-9 ,.:·()–—“”’/{}-]+$/) }
  })
})

describe('Membership', () => {
  it('a status card with the allowance used, a free–member table, plan cards to pick with one button, and questions', () => {
    const st = seedState(NOW); st.role = 'employer'
    const h = html(<MemberPage />, st)
    expect(h).toContain('mb-hero'); expect(h).toContain(T('mb.usage'))
    expect(h).toContain('<table class="mb-table">')
    expect(h.match(/role="radio"/g)!.length).toBe(3)
    expect(h).toContain('aria-checked="true" class="mb-plan"') // the year plan is chosen first
    expect(h).toContain(T('mb.join', { p: tr('m.plan.y1', undefined, 'th') }))
    expect(h.match(/<details class="hp-qa">/g)!.length).toBe(4)
  })
})

describe('the privacy notice covers the November features (owner, 29 Nov 2026)', () => {
  it('photos, chat, contracts, the workplace pin, contact exchange and the device-only contract fields; photos go with the account', () => {
    const th = (k: string) => tr(k as never, undefined, 'th'), en = (k: string) => tr(k as never, undefined, 'en')
    expect(th('pri.sub')).toContain('ปรับปรุง 29 พ.ย. 2569')
    for (const w of ['รูปโปรไฟล์', 'แชต', 'สัญญาจ้าง', 'ตำแหน่งที่ทำงานแบบละเอียด', 'ช่องทางติดต่อ', 'เก็บเฉพาะในเครื่องที่กรอก']) expect(th('pri.2.t'), w).toContain(w)
    for (const w of ['ทีมผู้จัดทำไม่เห็น', 'ผู้หางานที่จับคู่แล้ว', 'ทั้งสองฝ่ายยินยอม']) expect(th('pri.4.t'), w).toContain(w)
    expect(en('pri.7.t')).toContain('The exact workplace: deleted with its post')
    expect(en('pri.9.t')).toContain('short-lived links')
    const auth = require('node:fs').readFileSync('src/auth.tsx', 'utf8') as string
    expect(auth.indexOf('removeMyPhotos(sb, user.id)')).toBeGreaterThan(-1)
    expect(auth.indexOf('removeMyPhotos(sb, user.id)')).toBeLessThan(auth.indexOf("sb.rpc('delete_my_account')")) // photos first
  })
})

describe('signed-in home (owner, 30 Nov 2026: like LINE MAN)', () => {
  it('a next-step row, four service tiles (5 Dec 2026: fewer buttons) and the three systems folded away', async () => {
    const { Dashboard } = await import('./pages/dashboard')
    const s = html(<Dashboard />, { ...seedState(NOW), role: 'seeker' })
    expect(s.match(/class="dash-tile /g)!.length).toBe(4); expect(s).not.toContain('dash-small') // 5 Dec 2026: four tiles, none repeating the menu bar; the rest under ⋯
    expect(s).toContain(T('dash.next')); expect(s).toContain('<details class="dash-about">')
    const e = html(<Dashboard />, { ...seedState(NOW), role: 'employer' })
    expect(e).toContain(T('t.hire')); expect(e).toContain(T('dash.n.verify'))
  })
})

describe('profiles like Facebook, my applications, the chat post card, the 3D city in more places (owner, 30 Nov 2026)', () => {
  it('tabs under the cover; my page has My applications and Edit profile; the chat links the post and the other side', async () => {
    const pv = src('./pages/profileView.tsx')
    expect(pv).toContain('role="tablist" aria-label={t(\'pf.tabs\')} className="pf-tabs"')
    for (const k of ["k: 'jobs'", "k: 'about'", "k: 'photos'", "k: 'reviews'", "k: 'history'", "k: 'applied'", "k: 'edit'"]) expect(pv, k).toContain(k)
    const chat = src('./pages/chat.tsx')
    expect(chat).toContain('postTo={demo ? undefined : `post?id=${p!.id}`}'); expect(chat).toContain('&k=e`')
    expect(src('./App.tsx')).toContain('applied: <AppliedPage />, city3d: <City3DPage />')
    expect(src('./pages/postView.tsx')).toContain('<City3DLauncher post={p} />')
    expect(src('./pages/aftercare.tsx')).toContain("<CareNear postId={c.postId} country={country} />")
    const { MyApplications } = await import('./pages/applied')
    const st = { ...seedState(NOW), role: 'seeker' as const }
    const h = html(<MyApplications />, st)
    const mine = st.acceptances.filter((a) => a.seekerId === 'me').length
    if (mine) expect(h).toContain('class="ap2-row"'); else expect(h).toContain(T('ap2.none'))
  })
  it('every new word has Thai, Chinese and English', async () => {
    const { prof30 } = await import('./locales/prof30')
    for (const [k, v] of Object.entries(prof30)) { expect(v.length, k).toBe(3); expect(v[1], k).toMatch(/[一-鿿]|^[A-Za-z0-9 ,.:·()–—'/{}-]+$/) }
  })
})
