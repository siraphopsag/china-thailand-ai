// Finding a district / area for the 3D city (owner, 5 Dec 2026: "the box where we say which district, which province, which
// country we are in, or turn on our own location, and then the 3D city shows up"). The free Nominatim service of OpenStreetMap
// (no key, no fee) turns a typed name into a point, and a point (from "use my location") into names. Its rules ask for at most
// one request a second and no search-as-you-type, so a search runs only when the user presses the button.
import type { Point } from './mapLinks'

export const NOMINATIM = 'https://nominatim.openstreetmap.org'
export interface Found { at: Point; name: string; detail: string }
type Lang = 'th' | 'zh' | 'en'
type Addr = Partial<Record<'country' | 'state' | 'province' | 'region' | 'city' | 'county' | 'town' | 'municipality' | 'city_district' | 'district' | 'suburb' | 'quarter' | 'village', string>>
interface Hit { lat: string; lon: string; name?: string; display_name?: string; address?: Addr }

const iso = (c: 'TH' | 'CN') => (c === 'TH' ? 'th' : 'cn')
const accept = (l: Lang) => (l === 'zh' ? 'zh-CN,zh,en' : l === 'th' ? 'th,en' : 'en')

/** search address for a typed area inside one province ("บางรัก" + "กรุงเทพมหานคร") */
export function searchUrl(text: string, province: string, country: 'TH' | 'CN', lang: Lang): string {
  const q = [text.trim(), province].filter(Boolean).join(', ')
  return `${NOMINATIM}/search?format=jsonv2&addressdetails=1&limit=5&countrycodes=${iso(country)}&accept-language=${encodeURIComponent(accept(lang))}&q=${encodeURIComponent(q)}`
}
/** names for a point (district level) */
export const reverseUrl = (at: Point, lang: Lang) => `${NOMINATIM}/reverse?format=jsonv2&zoom=14&addressdetails=1&accept-language=${encodeURIComponent(accept(lang))}&lat=${at.lat.toFixed(5)}&lon=${at.lng.toFixed(5)}`

const area = (a: Addr) => a.city_district ?? a.district ?? a.suburb ?? a.quarter ?? a.county ?? a.town ?? a.municipality ?? a.village
const prov = (a: Addr) => a.state ?? a.province ?? a.city ?? a.region
/** "district, province, country" from an address, skipping parts that are missing or repeated */
export function placeLine(a: Addr | undefined): string {
  if (!a) return ''
  const out: string[] = []
  for (const s of [area(a), prov(a), a.country]) if (s && !out.includes(s)) out.push(s)
  return out.join(', ')
}
const toPoint = (h: Hit): Point | null => { const lat = Number(h.lat), lng = Number(h.lon); return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null }

/** the search answer as a short list (bad rows dropped) */
export function parseSearch(json: unknown): Found[] {
  if (!Array.isArray(json)) return []
  const out: Found[] = []
  for (const h of json as Hit[]) {
    const at = h && toPoint(h); if (!at) continue
    const detail = placeLine(h.address) || (h.display_name ?? '')
    if (out.some((o) => o.detail === detail)) continue // the same district as an area and as a point: show it once
    out.push({ at, name: h.name || detail.split(',')[0] || '', detail })
  }
  return out
}
/** the names of a point, or '' */
export const parseReverse = (json: unknown): string => placeLine((json as Hit | null)?.address)

export async function findArea(text: string, province: string, country: 'TH' | 'CN', lang: Lang, signal?: AbortSignal): Promise<Found[]> {
  const r = await fetch(searchUrl(text, province, country, lang), { signal, headers: { Accept: 'application/json' } })
  if (!r.ok) throw new Error(String(r.status))
  return parseSearch(await r.json())
}
export async function nameOf(at: Point, lang: Lang, signal?: AbortSignal): Promise<string> {
  const r = await fetch(reverseUrl(at, lang), { signal, headers: { Accept: 'application/json' } })
  if (!r.ok) throw new Error(String(r.status))
  return parseReverse(await r.json())
}
