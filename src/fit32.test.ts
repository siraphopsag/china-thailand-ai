import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'

describe('nothing sticks out of its frame on phones (owner, 5 Dec 2026, checked in Safari/WebKit on iPhone 13 and SE)', () => {
  it('the tabs above a panel wrap on phones instead of one tab being cut at the edge', () => {
    const css = readFileSync('src/index.css', 'utf8')
    expect(css).toMatch(/@media \(max-width: 639px\) \{\s*\.tabs-row \{ flex-wrap: wrap; overflow-x: visible \}/)
    expect(css).toMatch(/\.tabs-row > \[role='tab'\] \{ flex: 1 1 auto;[^}]*white-space: normal/)
  })
  it('long SOS phone numbers and their labels stay inside the card at the largest text size', () => {
    const src = readFileSync('src/pages/sos.tsx', 'utf8')
    expect(src).toContain('flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border p-3')
    expect(src).toContain('text-xl sm:text-2xl font-bold tabular-nums min-w-0 max-w-full [overflow-wrap:anywhere]')
    expect(src).not.toContain('text-2xl font-bold tabular-nums shrink-0')
  })
})

describe('owner iPhone test and user comments (5 Dec 2026)', () => {
  it('the min-width reset has no weight, so the district box keeps its own minimum width', () => {
    const css = readFileSync('src/index.css', 'utf8')
    expect(css).toContain(':where(label:has(> .input), .field:has(.input)) { min-width: 0 }')
    expect(css).not.toMatch(/^label:has\(> \.input\)/m)
    expect(readFileSync('src/components/placePicker.tsx', 'utf8')).toContain('basis-full sm:basis-auto sm:flex-1 min-w-[12rem]')
  })
  it('the phone chat has a boxed back button and the language and light/dark buttons', () => {
    const src = readFileSync('src/pages/chat.tsx', 'utf8')
    expect(src).toMatch(/className="ch-back"[^>]*>.*t\('m\.back'\)/)
    expect(src).toContain('<LanguageSwitcher /><ThemeSwitcher />')
  })
  it('translate is a real button for every typed message and says why when it cannot run', () => {
    const src = readFileSync('src/pages/chat.tsx', 'utf8')
    expect(src).toContain('className="ch-tx"')
    expect(src).toContain("if (!canAi) { setTx({ why: 'demo' }); return }")
    expect(src).toContain('ai.why.${tx.why}')
  })
  it('the signing box says why it is closed and jumps to the step that opens it', () => {
    const src = readFileSync('src/pages/contract-steps.tsx', 'utf8')
    expect(src).toContain("t('sg.why')")
    expect(src).toMatch(/onGo\(block === 'idNotChecked' \|\| block === 'idProblem' \? 'id' : 'check'\)/)
    expect(readFileSync('src/pages/contract.tsx', 'utf8')).toContain('onGo={(s) => { setStep(s)')
  })
  it('in LINE the 3D map offers to open the page in Safari / Chrome', () => {
    const src = readFileSync('src/components/city3d.tsx', 'utf8')
    expect(src).toContain("u.searchParams.set('openExternalBrowser', '1')")
    expect(src).toContain("tt('c3.inSafari')")
  })
})

describe('mainland China (owner, 5 Dec 2026: Google and OpenStreetMap may not answer there)', () => {
  it('Google sign-in that cannot load says what to use instead', () => {
    const src = readFileSync('src/components/google-signin.tsx', 'utf8')
    expect(src).toContain("setup().catch(() => { if (live) setState('blocked') })")
    expect(src).toContain("tr('gs.blocked' as never, undefined, lang)")
  })
  it('a profile picture that cannot load falls back to the letter', () => {
    expect(readFileSync('src/components/ui.tsx', 'utf8')).toContain('onError={() => setBad(src)}')
    expect(readFileSync('src/components/sidenav.tsx', 'utf8')).toContain('<PicOr src={user.avatar} noReferrer')
  })
  it('the flat map says so when its pictures cannot load', () => {
    const src = readFileSync('src/components/city3d.tsx', 'utf8')
    expect(src).toContain('tiles.ok === 0 && tiles.bad >= 4')
    expect(src).toContain("noTiles={tt('c3.noTiles')}")
  })
})

describe('China mirror on Cloudflare Pages (owner, 5 Dec 2026)', () => {
  it('_headers carries the same security headers as vercel.json, and every path opens the app', () => {
    const v = JSON.parse(readFileSync('vercel.json', 'utf8')) as { headers: { source: string; headers: { key: string; value: string }[] }[] }
    const h = readFileSync('public/_headers', 'utf8')
    for (const x of v.headers.flatMap((r) => r.headers)) expect(h).toContain(`  ${x.key}: ${x.value}`)
    expect(readFileSync('public/_redirects', 'utf8')).toMatch(/^\/\*\s+\/index\.html\s+200/m)
  })
})

describe('"See my location" works on the live sites (owner, 5 Dec 2026)', () => {
  it('both hosts let the site itself ask for location, while camera and microphone stay off', () => {
    const v = readFileSync('vercel.json', 'utf8')
    const h = readFileSync('public/_headers', 'utf8')
    for (const s of [v, h]) {
      expect(s).toContain('geolocation=(self)')
      expect(s).not.toContain('geolocation=()')
      expect(s).toContain('camera=(), microphone=()')
    }
    for (const f of ['src/pages/sos.tsx', 'src/components/placePicker.tsx', 'src/components/workplaceMap.tsx']) expect(readFileSync(f, 'utf8')).toContain('navigator.geolocation.getCurrentPosition')
  })
})
