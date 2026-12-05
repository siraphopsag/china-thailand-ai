import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { parseReverse, parseSearch, placeLine, reverseUrl, searchUrl } from './domain/placeSearch'

describe('place search (owner, 5 Dec 2026: country › province › district or my location → 3D city)', () => {
  it('builds a Nominatim search limited to the country, with the province added', () => {
    const u = searchUrl(' บางรัก ', 'กรุงเทพมหานคร', 'TH', 'th')
    expect(u).toMatch(/^https:\/\/nominatim\.openstreetmap\.org\/search\?/)
    expect(u).toContain('countrycodes=th')
    expect(decodeURIComponent(u)).toContain('q=บางรัก, กรุงเทพมหานคร')
    expect(searchUrl('', '广东省', 'CN', 'zh')).toContain('countrycodes=cn')
    expect(reverseUrl({ lat: 13.7, lng: 100.5 }, 'en')).toContain('lat=13.70000&lon=100.50000')
  })
  it('reads results and drops bad rows', () => {
    const r = parseSearch([{ lat: '13.73', lon: '100.52', name: 'บางรัก', address: { city_district: 'เขตบางรัก', state: 'กรุงเทพมหานคร', country: 'ประเทศไทย' } }, { lat: 'x', lon: '1' }, null])
    expect(r).toHaveLength(1)
    expect(r[0]).toEqual({ at: { lat: 13.73, lng: 100.52 }, name: 'บางรัก', detail: 'เขตบางรัก, กรุงเทพมหานคร, ประเทศไทย' })
    expect(parseSearch({ error: 1 })).toEqual([])
    expect(placeLine({ city: 'Bangkok', state: 'Bangkok', country: 'Thailand' })).toBe('Bangkok, Thailand')
    expect(parseReverse({ address: { suburb: '天河区', city: '广州市', country: '中国' } })).toBe('天河区, 广州市, 中国')
    expect(parseReverse(null)).toBe('')
  })
  it('is on the 3D page and the SOS page, and the CSP lets the browser reach Nominatim', () => {
    expect(readFileSync('src/pages/city3dPage.tsx', 'utf8')).toContain('<PlacePicker')
    expect(readFileSync('src/pages/sos.tsx', 'utf8')).toMatch(/<PlacePicker compact me=\{false\}/)
    expect(readFileSync('vercel.json', 'utf8')).toMatch(/connect-src[^;]*https:\/\/nominatim\.openstreetmap\.org/)
  })
})
