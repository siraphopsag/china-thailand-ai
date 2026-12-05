// Bug hunt, Oct 2026 (owner: "I found a bug, find it yourself" — it was two-finger zoom on the phone map). Each fix found on the
// way has a check here: the role chosen before signing in, Back after signing in, focus on language change, the account menu while
// the service is briefly unreachable, a cancelled Google sign-in, the profile gate, editing a post whose start has passed, local days.
import { afterEach, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { LanguageProvider } from './i18n'
import { tr } from './i18n/core'
import { ThemeProvider } from './theme'
import { MatchProvider } from './matchData'
import { AuthContext, rememberNext, takeNext, type AuthCtx } from './auth'
import { LoginButton } from './components/sidenav'
import { MePage } from './pages/match'
import { DAY_MS, localDay, makePost } from './domain/match/logic'
import type { MsgKey } from './locales/index'

const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;')
const T = (k: MsgKey, v?: Record<string, string | number>) => esc(tr(k, v, 'th'))
const ok = async () => 'ok' as const
const state = (o: Partial<AuthCtx>): AuthCtx => ({ status: 'signedOut', user: null, isAdmin: false, online: true, recovery: false,
  signInGoogle: ok, signInGoogleToken: ok, signInDemo: ok, signInEmail: ok, signUp: ok, sendReset: ok, resendConfirm: ok, updatePassword: ok, signOut: async () => {}, deleteAccount: async () => true, ...o })
const html = (node: ReactNode, auth: AuthCtx) => {
  const g = globalThis as { document?: unknown }
  const had = 'document' in g, prev = g.document
  g.document = { documentElement: { getAttribute: () => null, setAttribute: () => {}, lang: 'th' } }
  try { return renderToStaticMarkup(<ThemeProvider><LanguageProvider><AuthContext.Provider value={auth}><MatchProvider>{node}</MatchProvider></AuthContext.Provider></LanguageProvider></ThemeProvider>) }
  finally { if (had) g.document = prev; else delete g.document }
}
/** a sessionStorage stand-in for the server-side test run */
function withSession() {
  const m = new Map<string, string>()
  ;(globalThis as { sessionStorage?: unknown }).sessionStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
}
afterEach(() => { delete (globalThis as { sessionStorage?: unknown }).sessionStorage })

describe('the bug the owner found: two-finger zoom on the phone map', () => {
  it('two fingers pinch to zoom around the point between them; lifting one keeps dragging; a pinch is never a tap', () => {
    const g = src('./components/geomap.tsx')
    expect(g).toContain('const touches = useRef(new Map<number, { x: number; y: number }>())')
    expect(g).toContain('zoomed(live.current, n.dist / Math.max(1, p.dist), n.mx - (r?.left ?? 0), n.my - (r?.top ?? 0))')
    expect(g).toContain("if (down.current) down.current.moved = Infinity; return } // a pinch is never a tap")
    expect(g).toContain('down.current = rest ? { x: rest.x, y: rest.y, moved: Infinity } : null')
    expect(g).toContain('onPointerCancel={onCancel}')
    expect(g).toContain("style={{ touchAction: still ? 'auto' : 'none' }}") // the browser's own zoom stays off, so the gesture reaches the map
  })
})

describe('sign-in and navigation', () => {
  it('a role chosen before signing in survives the sign-in page (it no longer has to be chosen twice)', () => {
    withSession()
    rememberNext('hire', 'employer') // "Start as employer" while signed out
    rememberNext('hire') // the sign-in page remembers where to go, without a role
    expect(takeNext()).toEqual({ next: 'hire', role: 'employer' })
    rememberNext('hire', 'employer'); rememberNext('board') // another destination: the old role is not carried over
    expect(takeNext()).toEqual({ next: 'board', role: null })
  })
  it('after signing in, the sign-in page is replaced in the history, so Back does not bounce on it', () => {
    expect(src('./store.tsx')).toContain("if (opts?.replace) window.history.replaceState({ d: appDepth() }, '', appHref(r))")
    const a = src('./pages/auth.tsx')
    expect(a).toContain("go(next, { replace: true })"); expect(a).toContain("go(next || 'choose-role', { replace: true })")
    expect(src('./matchData.tsx')).toContain(", { replace: true })")
  })
  it('changing the language does not move keyboard focus to the heading (only a new page does)', () => {
    const app = src('./App.tsx')
    expect(app).toContain('const moveFocus = shown.current !== route')
    expect(app).not.toContain('first.current')
  })
  it('signed in but the service briefly unreachable: the account menu (and log out) stays; the check is retried every 20 s', () => {
    const ann = { id: 'u1', email: 'ann@example.com', name: 'Ann Example', avatar: null }
    expect(html(<LoginButton />, state({ status: 'signedIn', user: ann, online: false }))).toContain('ann@example.com')
    expect(html(<LoginButton />, state({ online: false }))).toBe('')
    expect(src('./auth.tsx')).toContain('retry = window.setInterval(check, 20_000)')
  })
  it('back from Google without signing in (e.g. cancelled): the sign-in page says so', () => {
    const a = src('./auth.tsx')
    expect(a).toContain("if (q.has('error') || q.has('error_code')) { try { sessionStorage.setItem(ERR_KEY, '1')")
    expect(src('./pages/auth.tsx')).toContain("t(err ? errText(err) : 'm.lg.err.google')")
    expect(tr('m.lg.err.google', undefined, 'th')).toContain('Google')
  })
  it('a reset link opened on another device: the pages say to open it where it was asked for', () => {
    expect(tr('m.fp.sent', undefined, 'th')).toContain('เครื่องและเบราว์เซอร์เดียวกับที่กดขอ')
    expect(tr('m.rp.invalid', undefined, 'th')).toContain('เครื่องและเบราว์เซอร์เดียวกับที่กดขอ')
  })
  it('the profile page waits for sign-in instead of showing "no role"', () => {
    const h = html(<MePage />, state({}))
    expect(h).toContain(T('m.need.title')); expect(h).not.toContain(T('m.profile.change'))
  })
  it('"Edit" where I come from starts from the saved place (it was empty after a refresh)', () => {
    expect(src('./pages/match.tsx')).toContain("onClick={() => { setOc(st.me.origin?.country ?? null); setOp(st.me.origin?.province ?? null); setEditOrigin(true); requestAnimationFrame(() => document.getElementById('origin-prov')?.focus()) }}")
  })
})

describe('posts and dates', () => {
  const at0 = '2026-10-01T03:00:00.000Z'
  const base = { place: { country: 'CN' as const, province: 'CN-SH' }, company: 'Sample Co', position: 'Chef', industry: 'food_service' as const, skills: ['culinary_arts' as const], minYears: 1, details: '',
    headcount: 1, employment: 'permanent' as const, salary: null, startDate: localDay(at0), languages: [{ lang: 'zh' as const, level: 'basic' as const }], education: 'none' as const, benefits: [] }
  it('editing a post whose start date has passed: the unchanged date is checked against the posting day, a new date against today', () => {
    const later = new Date(Date.parse(at0) + 20 * DAY_MS).toISOString()
    expect(makePost(base, 'p', 'employer:me', at0).ok).toBe(true) // kept as it was
    const moved = makePost(base, 'p', 'employer:me', later); expect(moved.ok ? 'ok' : moved.problem).toBe('startDate') // as a new date it is in the past
    expect(src('./matchData.tsx')).toContain('old.startDate && input.startDate === old.startDate ? old.createdAt : at()')
    expect(src('./pages/hire.tsx')).toContain('editing && editing.startDate && i.startDate === editing.startDate ? editing.createdAt')
  })
  it('date pickers and checks use the visitor\'s own calendar day, not UTC (before 7 am in Thailand "yesterday" was allowed)', () => {
    const d = new Date(2026, 9, 5, 6, 30) // 06:30 local time
    expect(localDay(d.toISOString())).toBe('2026-10-05')
    const r = makePost({ ...base, startDate: '2026-10-04' }, 'p', 'employer:me', d.toISOString())
    expect(r.ok ? 'ok' : r.problem).toBe('startDate')
    expect(src('./pages/hire.tsx')).toContain('const today = (now: number) => localDay(new Date(now).toISOString())')
  })
})

describe('in-page confirmations (owner, Oct 2026: delete / renew seemed to do nothing)', () => {
  it('no page uses the browser confirm() box (blocked in some in-app browsers); the site asks in its own window', () => {
    for (const p of ['./pages/hire.tsx', './pages/match.tsx', './pages/auth.tsx', './components/sidenav.tsx']) expect(src(p), p).not.toContain('window.confirm')
    const c = src('./components/confirm.tsx')
    expect(c).toContain('<Modal open={!!ask} onClose={() => answer(false)}>')
    expect(src('./pages/hire.tsx')).toContain("if (!(await ask(t('m.post.delete.confirm'), { yes: t('m.post.delete'), danger: true }))) return")
    expect(src('./pages/hire.tsx')).toContain("{deleting === x.id ? t('m.ask.busy') : t('m.post.delete')}")
  })
})

describe('the bug the owner found: the map stuttered on an iPhone whenever it moved (29 Nov 2026)', () => {
  it('a flight or a drag moves the drawn map on the GPU and redraws it once it stops; the page opens with the map in place', () => {
    const g = src('./components/geomap.tsx'), css = src('./index.css')
    expect(g).toContain("el.style.transform = a === b ? '' : `translate(${a.x - r * b.x}px,${a.y - r * b.y}px) scale(${r})`")
    expect(g).toContain('live.current = p < 1 ? lerpView(from, to, p) : to; place()') // no React render per frame
    expect(g).not.toMatch(/setView\(lerpView/)
    expect(g).toContain('if (!placed.current || was.w !== w || was.h !== h) { placed.current = true; setOff(false); jump(home()); return }') // home() = the chosen place's own view (5 Dec 2026)
    expect(g).toContain("useTween(country && !province ? 12 : 0, touch ? 0 : 420)") // the raise is not tweened on a touch screen
    expect(g).toContain('const hit = projected.find((x) => x.data === data && x.w === w && x.h === h)') // projected once per size
    expect(css).toContain('.map-move { position: absolute; inset: 0; transform-origin: 0 0; will-change: transform }')
    expect(css).toContain('.is-moving .map-labels { opacity: 0')
  })
})

describe('the owner asked: on a phone the map stays still until tapped, then opens full screen (29 Nov 2026)', () => {
  it('a still map jumps instead of flying, lets the page scroll, and a tap opens it full screen with a close button', () => {
    const g = src('./components/geomap.tsx'), css = src('./index.css')
    expect(g).toContain('const still = touch && !open')
    expect(g).toContain('if (still) { jump(to); return }')
    expect(g).toContain("onClick={() => setOpen(true)}")
    expect(g).toContain("onClick={() => setOpen(false)}><Icon name=\"close\"")
    expect(g).toContain('createPortal(map, document.body)')
    expect(g).toContain("if (e.key === 'Escape') setOpen(false)")
    expect(g).toContain('{data && !intro && !still && (') // no zoom buttons on a still map
    expect(css).toContain('.map-full { position: fixed; inset: 0; z-index: 70')
  })
})

describe('the owner found: opening the post page on a phone, the map made a small zoom (29 Nov 2026)', () => {
  it('the first view is set in a layout effect, so the map is never shown at the default view first', () => {
    const g = src('./components/geomap.tsx')
    expect(g).toMatch(/placed = useRef\(false\)\n(?:\s*\/\/.*\n)*\s*useLayoutEffect\(\(\) => \{\n\s*const was = last\.current/)
  })
})

describe('the owner asked: the opening map scene looked busy (29 Nov 2026)', () => {
  it('only Thailand and China get named flags; the others a small round flag; the map above a form is shorter on phones', () => {
    const g = src('./components/geomap.tsx'), m = src('./pages/match.tsx'), h = src('./pages/hire.tsx')
    expect(g).toContain("const OPEN: GeoCode[] = ['TH', 'CN']")
    expect(g).toContain('layoutFlags(OPEN.flatMap(')
    expect(g).toContain('className="map-dot"')
    expect(m).toContain("export const MAP_SIZE_FORM = MAP_SIZE.replace('h-[200px]', 'h-[160px]')")
    expect(h).toContain('<GeoMap className={MAP_SIZE_FORM}')
  })
})

describe('the bug the owner found: the 3D city map did not open on his iPad or phone (5 Dec 2026)', () => {
  it('checks for WebGL 2 first, shows why it failed with a retry, and stands in a flat street map made of plain tile pictures', () => {
    const c = src('./components/city3d.tsx')
    expect(c).toContain("getContext('webgl2')") // MapLibre 6 needs WebGL 2
    expect(c).toMatch(/if \(!hasWebGL2\(\)( \|\| IS_FILE)?\) \{ setMapState\('nogl'\); return \}/)
    expect(c).toContain("timer = window.setTimeout(() => { if (!loaded) failed(lastErr || 'timeout (25 s)') }, 25000)") // a map that never loads
    expect(c).toContain('<FlatMap at={at} label={tt(\'c3.flat\')}') // no iframe: the OpenStreetMap embed itself needs WebGL now
    expect(c).not.toContain('<iframe')
    expect(c).toContain("maplibre-gl-worker.mjs?worker&url") // the worker is built for older Safari too
    expect(src('../vite.config.ts')).toContain("'safari15'") // class static blocks lowered (Safari before 16.4)
  })
})

describe('user feedback passed on by the owner (5 Dec 2026)', () => {
  it('the 3D map has its own 2D / 3D switch that follows the compass too', () => {
    const c = src('./components/city3d.tsx')
    expect(c).toContain("m.on('pitchend', () => { if (alive) setTilted(m.getPitch() > 5) })")
    expect(c).toMatch(/m\.easeTo\(\{ pitch: to \? 55 : 0/)
    expect(c).toContain("tt(tilted ? 'c3.to2d' : 'c3.to3d')")
  })
  it('the post form refuses the same start and end time (and under an hour), and says when one day a week is chosen', () => {
    const h = src('./pages/hire.tsx')
    expect(h).toContain("const hoursBad = !!hFrom && !!hTo && (hFrom === hTo || (perDay !== null && perDay < 1))")
    expect(h).toContain('hours: !hFrom || !hTo || !ex.days || hoursBad')
    expect(h).toContain("{ex.days === 1 && <Warn tone=\"info\">{t('pf.days.one')}</Warn>}")
  })
  it('date and time fields cannot stick out of their box on iPhone / iPad', () => {
    const css = src('./index.css')
    expect(css).toContain("input.input[type='date'], input.input[type='time'], input.input[type='datetime-local'], input.input[type='month'] { -webkit-appearance: none; appearance: none; display: block; width: 100%; min-width: 0")
    expect(css).toContain('.input, select.input, textarea.input { min-width: 0; max-width: 100% }')
  })
})
