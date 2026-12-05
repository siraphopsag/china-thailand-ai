// The 3D city around the place of an incident (owner's blueprint, end system, 29 Nov 2026: "a 3D model of the city in that
// area, focused on the agencies, linked to Google Maps"). Pure helpers: the free Overpass API (OpenStreetMap data, no key) is
// asked for the police, government offices, embassies and consulates, hospitals and town halls within about 2 km, and its JSON
// becomes markers (and building outlines, when the agency is mapped as a building) for the map and the plain list.
import type { Point } from './mapLinks'

export type AgencyKind = 'police' | 'gov' | 'embassy' | 'hospital'
export interface Agency {
  id: string
  kind: AgencyKind
  name: string
  at: Point
  /** metres from the point of the incident */
  dist: number
  /** outlines of the building(s) in [lng, lat] rings, when OpenStreetMap maps the agency as an area */
  rings: [number, number][][]
  /** height of the building in metres, from its tags (a guess when it has none) */
  height: number
}

export const OVERPASS_URL = 'https://overpass-api.de/api/interpreter'
export const AGENCY_COLOR: Record<AgencyKind, string> = { police: '#1d4ed8', gov: '#7c3aed', embassy: '#0f766e', hospital: '#dc2626' }
export const AGENCY_KINDS: AgencyKind[] = ['police', 'gov', 'embassy', 'hospital']

const f = (n: number) => n.toFixed(5)
/** the Overpass QL query: the agencies within `radius` metres (server time limit 8 s, at most `max` results) */
export function overpassQuery(at: Point, radius = 2000, max = 80): string {
  const r = Math.round(Math.min(5000, Math.max(100, radius)))
  const a = `(around:${r},${f(at.lat)},${f(at.lng)})`
  return `[out:json][timeout:8];(nwr["amenity"~"^(police|embassy|hospital|townhall)$"]${a};nwr["office"~"^(government|diplomatic)$"]${a};nwr["diplomatic"]${a};);out tags geom ${Math.max(1, Math.round(max))};`
}

/** what kind of agency a set of OpenStreetMap tags is (null: not one of ours) */
export function agencyKind(tags: Record<string, string> | undefined): AgencyKind | null {
  if (!tags) return null
  const am = tags.amenity, of = tags.office
  if (am === 'police') return 'police'
  if (am === 'embassy' || of === 'diplomatic' || tags.diplomatic) return 'embassy'
  if (am === 'hospital') return 'hospital'
  if (of === 'government' || am === 'townhall') return 'gov'
  return null
}

/** the name in the reader's language when OpenStreetMap has it, else the local name */
export function agencyName(tags: Record<string, string> | undefined, lang: 'th' | 'zh' | 'en'): string {
  if (!tags) return ''
  const pick = lang === 'zh' ? ['name:zh', 'name:zh-Hans', 'name:zh-CN'] : [`name:${lang}`]
  for (const k of [...pick, 'name', 'official_name', 'name:en', 'operator']) if (tags[k]?.trim()) return tags[k].trim()
  return ''
}

/** metres between two points (haversine) */
export function distance(a: Point, b: Point): number {
  const R = 6371000, rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** the height of a building from its tags: height="12 m", building:levels=4 (3 m a floor), else 12 m */
export function buildingHeight(tags: Record<string, string> | undefined): number {
  const h = parseFloat(tags?.height ?? '')
  if (Number.isFinite(h) && h > 0) return Math.min(400, h)
  const lv = parseFloat(tags?.['building:levels'] ?? '')
  if (Number.isFinite(lv) && lv > 0) return Math.min(400, lv * 3)
  return 12
}

interface LatLon { lat: number; lon: number }
interface OsmEl {
  type: 'node' | 'way' | 'relation'
  id: number
  lat?: number
  lon?: number
  tags?: Record<string, string>
  bounds?: { minlat: number; minlon: number; maxlat: number; maxlon: number }
  geometry?: (LatLon | null)[]
  members?: { type: string; role?: string; geometry?: (LatLon | null)[] }[]
}

const okLL = (p: LatLon | null | undefined): p is LatLon => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon)
/** a closed ring of at least 4 points (first = last), else null */
function ring(g: (LatLon | null)[] | undefined): [number, number][] | null {
  const pts = (g ?? []).filter(okLL)
  if (pts.length < 4) return null
  const a = pts[0], z = pts[pts.length - 1]
  if (a.lat !== z.lat || a.lon !== z.lon) return null
  return pts.map((p) => [p.lon, p.lat])
}
function centre(el: OsmEl, rings: [number, number][][]): Point | null {
  if (el.type === 'node') return Number.isFinite(el.lat) && Number.isFinite(el.lon) ? { lat: el.lat!, lng: el.lon! } : null
  if (el.bounds) return { lat: (el.bounds.minlat + el.bounds.maxlat) / 2, lng: (el.bounds.minlon + el.bounds.maxlon) / 2 }
  const all: [number, number][] = rings.length ? rings.flat() : [...(el.geometry ?? []), ...(el.members ?? []).flatMap((m) => m.geometry ?? [])].filter(okLL).map((q) => [q.lon, q.lat])
  if (!all.length) return null
  return { lat: all.reduce((s, p) => s + p[1], 0) / all.length, lng: all.reduce((s, p) => s + p[0], 0) / all.length }
}

/** the Overpass JSON as agencies, nearest first; unnamed ones get the name of their kind from `unnamed` */
export function parseOverpass(json: unknown, from: Point, lang: 'th' | 'zh' | 'en', unnamed: (k: AgencyKind) => string = (k) => k, max = 40): Agency[] {
  const els = (json && typeof json === 'object' && Array.isArray((json as { elements?: unknown }).elements) ? (json as { elements: OsmEl[] }).elements : [])
  const out: Agency[] = []
  const seen = new Set<string>()
  for (const el of els) {
    if (!el || typeof el !== 'object' || !['node', 'way', 'relation'].includes(el.type)) continue
    const kind = agencyKind(el.tags)
    if (!kind) continue
    const id = `${el.type}/${el.id}`
    if (seen.has(id)) continue
    seen.add(id)
    const rings: [number, number][][] = []
    if (el.type === 'way') { const r = ring(el.geometry); if (r) rings.push(r) }
    if (el.type === 'relation') for (const m of el.members ?? []) { if (m.type === 'way' && (m.role ?? 'outer') !== 'inner') { const r = ring(m.geometry); if (r) rings.push(r) } }
    const at = centre(el, rings)
    if (!at || Math.abs(at.lat) > 90 || Math.abs(at.lng) > 180) continue
    out.push({ id, kind, name: agencyName(el.tags, lang) || unnamed(kind), at: { lat: +at.lat.toFixed(6), lng: +at.lng.toFixed(6) }, dist: Math.round(distance(from, at)), rings, height: buildingHeight(el.tags) })
  }
  return out.sort((a, b) => a.dist - b.dist).slice(0, max)
}

/** GeoJSON of the agency buildings (extruded) and of the agencies that are only points (circles) */
export function agencyGeoJSON(list: Agency[], minHeight = 0) {
  const polys = list.filter((a) => a.rings.length).map((a) => ({ type: 'Feature' as const, properties: { id: a.id, kind: a.kind, color: AGENCY_COLOR[a.kind], height: Math.max(minHeight, a.height + 1) },
    geometry: { type: 'MultiPolygon' as const, coordinates: a.rings.map((r) => [r]) } }))
  const points = list.map((a) => ({ type: 'Feature' as const, properties: { id: a.id, kind: a.kind, color: AGENCY_COLOR[a.kind], area: a.rings.length > 0 },
    geometry: { type: 'Point' as const, coordinates: [a.at.lng, a.at.lat] } }))
  return { polys: { type: 'FeatureCollection' as const, features: polys }, points: { type: 'FeatureCollection' as const, features: points } }
}

/* ---------- from the map's own tiles (owner, 29 Nov 2026: when the free Overpass servers are down) ---------- */
type Ring = [number, number][]
/** a feature as MapLibre's querySourceFeatures gives it (GeoJSON in lng/lat) */
export interface TileFeature { properties?: Record<string, unknown> | null; geometry?: { type: string; coordinates?: unknown } | null }

/** is the point inside the ring? (ray casting, lng/lat) */
function inRing(p: [number, number], r: Ring): boolean {
  let inside = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j]
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}
/** a building, not a whole campus: at most about 400 m across */
const small = (r: Ring) => Math.max(...r.map((p) => p[0])) - Math.min(...r.map((p) => p[0])) < 0.004 && Math.max(...r.map((p) => p[1])) - Math.min(...r.map((p) => p[1])) < 0.004
const outerRings = (g: TileFeature['geometry']): Ring[] =>
  g?.type === 'Polygon' ? [(g.coordinates as Ring[])[0]].filter(Boolean)
    : g?.type === 'MultiPolygon' ? (g.coordinates as Ring[][]).map((p) => p[0]).filter(Boolean) : []

/**
 * The agencies in the map tiles already on screen (OpenMapTiles "poi" layer; its subclass is the OpenStreetMap tag value),
 * with the building each one stands in (the "building" layer) so it can be coloured. No extra server and the point is not
 * sent anywhere: the tiles are the ones the map already loaded. Fewer than Overpass (only what the tiles carry).
 */
export function agenciesFromTiles(pois: TileFeature[], buildings: TileFeature[], from: Point, lang: 'th' | 'zh' | 'en', unnamed: (k: AgencyKind) => string = (k) => k, radius = 2000, max = 40): Agency[] {
  const out: Agency[] = []
  for (const f of pois) {
    const p = f.properties ?? {}
    const sub = typeof p.subclass === 'string' ? p.subclass : ''
    const kind = agencyKind({ amenity: sub, office: sub })
    if (!kind || f.geometry?.type !== 'Point' || !Array.isArray(f.geometry.coordinates)) continue
    const [lng, lat] = f.geometry.coordinates as [number, number]
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue
    const at = { lat: +lat.toFixed(6), lng: +lng.toFixed(6) }
    const dist = Math.round(distance(from, at))
    if (dist > radius) continue
    const tags = Object.fromEntries(Object.entries(p).filter(([, v]) => typeof v === 'string')) as Record<string, string>
    if (tags.name_en && !tags['name:en']) tags['name:en'] = tags.name_en
    const name = agencyName(tags, lang) || unnamed(kind)
    // the same place in two tiles (a tile edge) comes back twice: one per kind within 30 m
    if (out.some((a) => a.kind === kind && distance(a.at, at) < 30)) continue
    // only the one outline the agency stands in: the tiles merge neighbouring buildings into one multipolygon
    let home: { ring: Ring; h: number } | null = null
    for (const b of buildings) {
      const ring = outerRings(b.geometry).find((r) => r.length >= 4 && small(r) && inRing([lng, lat], r))
      if (ring) { home = { ring, h: Number(b.properties?.render_height) }; break }
    }
    const h = home?.h ?? NaN
    out.push({ id: `tile/${kind}/${at.lng},${at.lat}`, kind, name, at, dist, rings: home ? [home.ring] : [],
      height: Number.isFinite(h) && h > 0 ? Math.min(400, h) : 12 })
  }
  return out.sort((a, b) => a.dist - b.dist).slice(0, max)
}

/** asks Overpass (POST, so the point is not in a link), giving up after `ms` milliseconds */
export async function fetchAgencies(at: Point, opts: { lang: 'th' | 'zh' | 'en'; unnamed?: (k: AgencyKind) => string; signal?: AbortSignal; ms?: number; fetcher?: typeof fetch }): Promise<Agency[]> {
  // the free main server is often busy: a second free server is tried before giving up (each with its own time limit)
  let last: unknown = new Error('overpass')
  for (const url of OVERPASS_MIRRORS) {
    if (opts.signal?.aborted) break
    const ctl = new AbortController()
    const stop = () => ctl.abort()
    opts.signal?.addEventListener('abort', stop)
    const timer = setTimeout(stop, opts.ms ?? 8000)
    try {
      const res = await (opts.fetcher ?? fetch)(url, { method: 'POST', body: new URLSearchParams({ data: overpassQuery(at) }), signal: ctl.signal, referrerPolicy: 'no-referrer', credentials: 'omit' })
      if (!res.ok) throw new Error(`overpass ${res.status}`)
      return parseOverpass(await res.json(), at, opts.lang, opts.unnamed)
    } catch (e) { last = e } finally {
      clearTimeout(timer)
      opts.signal?.removeEventListener('abort', stop)
    }
  }
  throw last
}
/** the main free Overpass server, then a free mirror (both need to be in the CSP connect-src, vercel.json) */
export const OVERPASS_MIRRORS = [OVERPASS_URL, 'https://overpass.kumi.systems/api/interpreter']

/* ---------- the agencies as 3D models on a plain map (owner, 5 Dec 2026: "a plain map like the country map, only the roads and
   the agencies' 3D models standing out; no models of people's houses") ---------- */
const SHADE: Record<AgencyKind, [string, string, string]> = { // walls, roof, sign
  police: ['#93c5fd', '#1d4ed8', '#1e3a8a'], gov: ['#c4b5fd', '#7c3aed', '#4c1d95'], embassy: ['#5eead4', '#0f766e', '#134e4a'], hospital: ['#fecaca', '#dc2626', '#7f1d1d'],
}
/** a square of side `m` metres round a point, shifted east/north by dx/dy metres */
function square(at: Point, m: number, dx = 0, dy = 0): [number, number][] {
  const dLat = 1 / 111320, dLng = 1 / (111320 * Math.cos((at.lat * Math.PI) / 180)), h = m / 2
  const x = at.lng + dx * dLng, y = at.lat + dy * dLat
  return [[x - h * dLng, y - h * dLat], [x + h * dLng, y - h * dLat], [x + h * dLng, y + h * dLat], [x - h * dLng, y + h * dLat], [x - h * dLng, y - h * dLat]]
}
/** the parts of each model as extruded squares. An agency whose building outline is known stands as that real building (drawn from
 *  agencyGeoJSON) with a sign on its roof; one known only as a point gets a small model: walls, a roof slab, a sign post and board */
export function agencyModels(list: Agency[]) {
  const out: { type: 'Feature'; properties: { id: string; color: string; base: number; top: number }; geometry: { type: 'Polygon'; coordinates: [number, number][][] } }[] = []
  const part = (a: Agency, ring: [number, number][], base: number, top: number, color: string) => out.push({ type: 'Feature', properties: { id: a.id, color, base, top }, geometry: { type: 'Polygon', coordinates: [ring] } })
  for (const a of list) {
    const [wall, roof, sign] = SHADE[a.kind]
    if (!a.rings.length) {
      part(a, square(a.at, 44), 0, 32, wall)
      part(a, square(a.at, 50), 32, 38, roof)
      part(a, square(a.at, 6), 38, 78, sign)
      part(a, square(a.at, 24), 78, 94, roof)
    } else {
      const lift = Math.max(18, a.height) + 6
      part(a, square(a.at, 3), lift, lift + 34, sign)
      part(a, square(a.at, 14), lift + 34, lift + 46, roof)
    }
  }
  return { type: 'FeatureCollection' as const, features: out }
}
