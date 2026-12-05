import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'

describe('offline copy in one HTML file (owner, 5 Dec 2026: a backup that works with no Wi-Fi)', () => {
  it('opened from a file, the route lives after # and every in-app link and the query string follow it', () => {
    const src = readFileSync('src/store.tsx', 'utf8')
    expect(src).toContain("export const IS_FILE = typeof window !== 'undefined' && window.location.protocol === 'file:'")
    expect(src).toContain("export const appHref = (r: string) => (IS_FILE ? '#/' : '/') + r")
    expect(src).toContain('<a href={appHref(to)}')
    expect(src).toContain('new URLSearchParams(searchNow())')
    expect(readFileSync('src/pages/auth.tsx', 'utf8')).toContain('searchNow()).get(\'next\')')
    expect(readFileSync('src/ErrorBoundary.tsx', 'utf8')).not.toContain("window.location.href = '/'")
  })
  it('the offline build has no accounts or AI and puts everything in one file', () => {
    const cfg = readFileSync('vite.config.ts', 'utf8')
    expect(cfg).toContain("'import.meta.env.VITE_SUPABASE_URL': '\"\"'")
    expect(cfg).toContain('inlineDynamicImports: true')
    expect(cfg).toContain('assetsInlineLimit: () => true')
    const script = readFileSync('scripts/build-offline.mjs', 'utf8')
    expect(script).toContain("a file in assets/ is still linked, not inlined")
  })
  it('the 3D map works in the offline file (owner, 6 Dec 2026): worker inside the file, saved areas with no internet, live map with internet', () => {
    const c = readFileSync('src/components/city3d.tsx', 'utf8')
    expect(c).not.toContain('|| IS_FILE) { setMapState')
    expect(c).toContain("const OFFLINE_BUILD = import.meta.env.MODE === 'offline'")
    expect(c).toContain("import('maplibre-gl/dist/maplibre-gl-worker.mjs?raw')") // one HTML file cannot point at the worker file
    expect(c).toContain("import('../data/offline-areas.json')")
    expect(c).toContain("saved === undefined ? 'wait' : area && !online ? 'saved' : !IS_FILE || net ? 'live' : 'none'")
    expect(c).toContain("setMapState('offline')")
    expect(c).toContain("tt('c3.offNo')")
  })
})
