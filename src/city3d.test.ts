// The 3D city around an incident: the Overpass query and how its JSON becomes markers (no network).
import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { agenciesFromTiles, agencyGeoJSON, agencyKind, agencyName, buildingHeight, distance, fetchAgencies, overpassQuery, parseOverpass, OVERPASS_URL } from './domain/city3d'

const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')
const AT = { lat: 13.7563, lng: 100.5018 }
const ring = (lat: number, lng: number, d = 0.0002) => [{ lat, lon: lng }, { lat, lon: lng + d }, { lat: lat + d, lon: lng + d }, { lat: lat + d, lon: lng }, { lat, lon: lng }]
const SAMPLE = {
  elements: [
    { type: 'node', id: 1, lat: 13.7600, lon: 100.5018, tags: { amenity: 'police', name: 'สถานีตำรวจนครบาลชนะสงคราม', 'name:en': 'Chana Songkhram Police Station' } },
    { type: 'way', id: 2, bounds: { minlat: 13.7570, minlon: 100.5020, maxlat: 13.7572, maxlon: 100.5022 }, geometry: ring(13.7570, 100.5020), tags: { office: 'government', name: 'สำนักงานเขตพระนคร', 'building:levels': '5' } },
    { type: 'relation', id: 3, bounds: { minlat: 13.7650, minlon: 100.4900, maxlat: 13.7670, maxlon: 100.4920 }, members: [{ type: 'way', role: 'outer', geometry: ring(13.7650, 100.4900) }, { type: 'way', role: 'inner', geometry: ring(13.7655, 100.4905, 0.0001) }], tags: { amenity: 'hospital', name: 'โรงพยาบาลศิริราช', 'name:zh': '诗里拉吉医院', height: '45' } },
    { type: 'node', id: 4, lat: 13.7300, lon: 100.5300, tags: { amenity: 'embassy', country: 'CN' } },
    { type: 'node', id: 5, lat: 13.7563, lon: 100.5019, tags: { amenity: 'cafe', name: 'not an agency' } },
    { type: 'node', id: 1, lat: 13.7600, lon: 100.5018, tags: { amenity: 'police' } },
    { type: 'way', id: 6, geometry: [{ lat: 13.7580, lon: 100.5030 }, { lat: 13.7581, lon: 100.5031 }, null], tags: { diplomatic: 'consulate', name: 'Consulate' } },
  ],
}

describe('the Overpass query', () => {
  it('asks for the five kinds of agency around the point, with a time limit and a result limit', () => {
    const q = overpassQuery(AT)
    expect(q.startsWith('[out:json][timeout:8];')).toBe(true)
    expect(q).toContain('nwr["amenity"~"^(police|embassy|hospital|townhall)$"](around:2000,13.75630,100.50180);')
    expect(q).toContain('nwr["office"~"^(government|diplomatic)$"](around:2000,13.75630,100.50180);')
    expect(q).toContain('nwr["diplomatic"](around:2000,13.75630,100.50180);')
    expect(q.endsWith('out tags geom 80;')).toBe(true)
    expect(overpassQuery(AT, 99999, 10)).toContain('(around:5000,')
    expect(overpassQuery(AT, 99999, 10).endsWith('out tags geom 10;')).toBe(true)
  })
  it('sorts tags into kinds and picks names in the reader\'s language', () => {
    expect(agencyKind({ amenity: 'police' })).toBe('police')
    expect(agencyKind({ amenity: 'townhall' })).toBe('gov')
    expect(agencyKind({ office: 'government' })).toBe('gov')
    expect(agencyKind({ diplomatic: 'consulate' })).toBe('embassy')
    expect(agencyKind({ amenity: 'hospital' })).toBe('hospital')
    expect(agencyKind({ amenity: 'school' })).toBeNull()
    expect(agencyKind(undefined)).toBeNull()
    expect(agencyName({ name: 'ก', 'name:en': 'A', 'name:zh': '甲' }, 'en')).toBe('A')
    expect(agencyName({ name: 'ก', 'name:zh': '甲' }, 'zh')).toBe('甲')
    expect(agencyName({ name: 'ก', 'name:en': 'A' }, 'th')).toBe('ก')
    expect(agencyName({}, 'th')).toBe('')
    expect(buildingHeight({ height: '45 m' })).toBe(45)
    expect(buildingHeight({ 'building:levels': '5' })).toBe(15)
    expect(buildingHeight({})).toBe(12)
    expect(Math.round(distance({ lat: 0, lng: 0 }, { lat: 0, lng: 1 }) / 1000)).toBe(111)
  })
})

describe('the Overpass JSON as markers', () => {
  const list = parseOverpass(SAMPLE, AT, 'en', (k) => `[${k}]`)
  it('keeps the agencies only, once each, nearest first', () => {
    expect(list.map((a) => a.id)).toEqual(['way/2', 'way/6', 'node/1', 'relation/3', 'node/4'])
    expect(list.map((a) => a.kind)).toEqual(['gov', 'embassy', 'police', 'hospital', 'embassy'])
    for (let i = 1; i < list.length; i++) expect(list[i].dist).toBeGreaterThanOrEqual(list[i - 1].dist)
  })
  it('gives names, centres, outlines and heights', () => {
    const police = list.find((a) => a.id === 'node/1')!
    expect(police.name).toBe('Chana Songkhram Police Station')
    expect(police.at).toEqual({ lat: 13.76, lng: 100.5018 })
    expect(police.rings).toEqual([])
    expect(police.dist).toBeGreaterThan(400); expect(police.dist).toBeLessThan(420)
    const office = list.find((a) => a.id === 'way/2')!
    expect(office.at).toEqual({ lat: 13.7571, lng: 100.5021 })
    expect(office.rings).toHaveLength(1); expect(office.rings[0][0]).toEqual([100.502, 13.757])
    expect(office.height).toBe(15)
    const hosp = list.find((a) => a.id === 'relation/3')!
    expect(hosp.rings).toHaveLength(1) // the inner ring (a courtyard) is not drawn as a building
    expect(hosp.height).toBe(45)
    expect(list.find((a) => a.id === 'node/4')!.name).toBe('[embassy]') // no name in OpenStreetMap
    expect(list.find((a) => a.id === 'way/6')!.rings).toEqual([]) // an open or broken outline: a dot only
    expect(parseOverpass(SAMPLE, AT, 'zh').find((a) => a.id === 'relation/3')!.name).toBe('诗里拉吉医院')
  })
  it('turns into GeoJSON: buildings for the outlines, points for all', () => {
    const g = agencyGeoJSON(list)
    expect(g.polys.features.map((f) => f.properties.id)).toEqual(['way/2', 'relation/3'])
    expect(g.polys.features[0].properties.height).toBe(16)
    expect(g.polys.features[0].geometry.type).toBe('MultiPolygon')
    expect(g.points.features).toHaveLength(5)
    expect(g.points.features.find((f) => f.properties.id === 'node/1')!.properties.area).toBe(false)
  })
  it('survives empty or broken answers', () => {
    expect(parseOverpass(null, AT, 'th')).toEqual([])
    expect(parseOverpass({ elements: 'x' }, AT, 'th')).toEqual([])
    expect(parseOverpass({ elements: [null, { type: 'node', id: 9, tags: { amenity: 'police' } }] }, AT, 'th')).toEqual([])
    expect(parseOverpass({ elements: Array.from({ length: 60 }, (_, i) => ({ type: 'node', id: i, lat: 13.75 + i / 1e4, lon: 100.5, tags: { amenity: 'police' } })) }, AT, 'th')).toHaveLength(40)
  })
})

describe('asking Overpass', () => {
  it('sends the point in a POST body (not in the link) and parses the answer', async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify(SAMPLE), { status: 200 }))
    const list = await fetchAgencies(AT, { lang: 'th', fetcher: fetcher as unknown as typeof fetch })
    expect(list).toHaveLength(5)
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe(OVERPASS_URL)
    expect(init.method).toBe('POST')
    expect(String(init.body)).toContain('data=')
    expect(init.credentials).toBe('omit')
  })
  it('gives up after the time limit and on errors', async () => {
    const hang = ((_u: string, init: RequestInit) => new Promise((_r, rej) => init.signal!.addEventListener('abort', () => rej(new Error('aborted'))))) as unknown as typeof fetch
    await expect(fetchAgencies(AT, { lang: 'th', fetcher: hang, ms: 20 })).rejects.toThrow()
    const bad = (async () => new Response('busy', { status: 429 })) as unknown as typeof fetch
    await expect(fetchAgencies(AT, { lang: 'th', fetcher: bad })).rejects.toThrow('overpass 429')
  })
})

describe('from the map tiles, when Overpass is slow or down', () => {
  const pt = (lng: number, lat: number, p: Record<string, unknown>) => ({ properties: p, geometry: { type: 'Point', coordinates: [lng, lat] } })
  const sq = (lng: number, lat: number, d: number, h?: number) => ({ properties: h ? { render_height: h } : {},
    geometry: { type: 'Polygon', coordinates: [[[lng - d, lat - d], [lng + d, lat - d], [lng + d, lat + d], [lng - d, lat + d], [lng - d, lat - d]]] } })
  it('keeps the agencies (by the OpenStreetMap subclass) within 2 km, nearest first, with their building', () => {
    const pois = [
      pt(AT.lng + 0.002, AT.lat, { class: 'police', subclass: 'police', name: 'สน.ปทุมวัน', 'name:th': 'สน.ปทุมวัน', name_en: 'Pathum Wan Police' }),
      pt(AT.lng + 0.001, AT.lat, { class: 'hospital', subclass: 'hospital', name: 'รพ.ตัวอย่าง' }),
      pt(AT.lng + 0.0005, AT.lat, { class: 'hospital', subclass: 'clinic', name: 'คลินิก' }), // a clinic is not an agency
      pt(AT.lng, AT.lat + 0.001, { class: 'office', subclass: 'diplomatic' }), // no name: the name of its kind
      pt(AT.lng, AT.lat + 0.0015, { class: 'office', subclass: 'government', name: 'Immigration Office' }),
      pt(AT.lng + 0.05, AT.lat, { class: 'police', subclass: 'police', name: 'far' }), // ~5 km
      pt(AT.lng + 0.002, AT.lat + 0.00001, { class: 'police', subclass: 'police', name: 'สน.ปทุมวัน' }), // the same, from the next tile
    ]
    const list = agenciesFromTiles(pois, [sq(AT.lng + 0.001, AT.lat, 0.0002, 30)], AT, 'en', (k) => `[${k}]`)
    expect(list.map((a) => [a.kind, a.name])).toEqual([['hospital', 'รพ.ตัวอย่าง'], ['embassy', '[embassy]'], ['gov', 'Immigration Office'], ['police', 'Pathum Wan Police']])
    expect(list[0].rings).toHaveLength(1)
    expect(list[0].height).toBe(30)
    expect(list[1].rings).toEqual([])
    // the tiles merge neighbouring buildings into one multipolygon: only the part the agency stands in is coloured
    const sqr = (lng: number, lat: number, d: number) => [[lng - d, lat - d], [lng + d, lat - d], [lng + d, lat + d], [lng - d, lat + d], [lng - d, lat - d]]
    const merged = { properties: { render_height: 20 }, geometry: { type: 'MultiPolygon', coordinates: [[sqr(AT.lng + 0.003, AT.lat, 0.0001)], [sqr(AT.lng + 0.001, AT.lat, 0.0001)], [sqr(AT.lng + 0.005, AT.lat, 0.0001)]] } }
    expect(agenciesFromTiles([pois[1]], [merged], AT, 'th')[0].rings).toEqual([sqr(AT.lng + 0.001, AT.lat, 0.0001)])
    expect(agenciesFromTiles([pois[1]], [sq(AT.lng + 0.001, AT.lat, 0.01)], AT, 'th')[0].rings).toEqual([]) // a campus, not a building
    expect(agenciesFromTiles([{ properties: null, geometry: null }, pt(NaN, 1, { subclass: 'police' })], [], AT, 'th')).toEqual([])
  })
  it('the view shows the tile list while Overpass is slow and keeps it when Overpass fails', () => {
    const view = src('./components/city3d.tsx')
    expect(view).toContain("m.querySourceFeatures(vec, { sourceLayer: 'poi' })")
    expect(view).toContain("const viaTiles = !overpassHas && !!fromTiles?.length")
    expect(view).toContain("{viaTiles && <p className=\"text-xs text-muted\">{tt('c3.tiles')}</p>}")
  })
})

describe('wiring', () => {
  it('loads MapLibre only inside the 3D view, opens it from the SOS page and allows its hosts in the CSP', () => {
    const sos = src('./pages/sos.tsx'), view = src('./components/city3d.tsx')
    expect(sos).toContain("const City3D = lazy(() => import('../components/city3d'))")
    expect(sos).not.toMatch(/from 'maplibre-gl'/)
    expect(view).toContain("import('maplibre-gl')")
    expect(view).toContain("import('maplibre-gl/dist/maplibre-gl.css')")
    expect(view).toContain('map.current?.remove()')
    expect(view).toContain("const STYLE = 'https://tiles.openfreemap.org/styles/liberty'")
    const csp = src('../vercel.json')
    expect(csp).toContain('https://tiles.openfreemap.org https://overpass-api.de https://overpass.kumi.systems;')
    expect(csp).toContain("worker-src 'self' blob:;")
  })
})
