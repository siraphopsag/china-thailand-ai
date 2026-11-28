// Opening a place in the map apps people already use (owner, 28 Nov 2026: "connect to Google Maps or maps"). Only links: the
// person opens them; the website sends nothing and uses no paid map service. Thailand: Google Maps and Apple Maps. China: Amap
// (高德) and Baidu, because Google Maps does not work there; points are standard GPS (WGS-84) and the links say so, so the Chinese
// apps convert them to their own coordinates.
import type { Country } from './match/types'

export interface Point { lat: number; lng: number }
export type MapApp = 'google' | 'apple' | 'amap' | 'baidu'
export interface MapLink { app: MapApp; open: string; go: string }

const f = (n: number) => n.toFixed(6)
/** a valid point (also rejects 0,0, the "no location" of many apps) */
export const isPoint = (v: unknown): v is Point => !!v && typeof v === 'object' && typeof (v as Point).lat === 'number' && typeof (v as Point).lng === 'number'
  && Math.abs((v as Point).lat) <= 90 && Math.abs((v as Point).lng) <= 180 && !((v as Point).lat === 0 && (v as Point).lng === 0)
/** reads "13.7563, 100.5018" or a Google Maps / Apple Maps link with the point in it */
export function parsePoint(text: string): Point | null {
  const s = decodeURIComponent(text.trim())
  const m = /@(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/.exec(s) ?? /[?&](?:q|ll|query|destination|daddr)=(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/.exec(s) ?? /^(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)$/.exec(s)
  if (!m) return null
  const p = { lat: Number(m[1]), lng: Number(m[2]) }
  return isPoint(p) ? p : null
}
/** the apps for a country: open the point (or search a place name when there is no point) and get directions */
export function mapLinks(country: Country, at: Point | null, name: string): MapLink[] {
  const q = encodeURIComponent(name)
  if (country === 'CN') return [
    { app: 'amap', open: at ? `https://uri.amap.com/marker?position=${f(at.lng)},${f(at.lat)}&name=${q}&coordinate=wgs84&callnative=1` : `https://uri.amap.com/search?keyword=${q}`,
      go: at ? `https://uri.amap.com/navigation?to=${f(at.lng)},${f(at.lat)},${q}&coordinate=wgs84&callnative=1` : `https://uri.amap.com/search?keyword=${q}` },
    { app: 'baidu', open: at ? `https://api.map.baidu.com/marker?location=${f(at.lat)},${f(at.lng)}&title=${q}&content=${q}&coord_type=wgs84&output=html&src=webapp.call.jobs` : `https://api.map.baidu.com/geocoder?address=${q}&output=html&src=webapp.call.jobs`,
      go: at ? `https://api.map.baidu.com/direction?destination=latlng:${f(at.lat)},${f(at.lng)}|name:${q}&coord_type=wgs84&mode=transit&output=html&src=webapp.call.jobs` : `https://api.map.baidu.com/geocoder?address=${q}&output=html&src=webapp.call.jobs` },
  ]
  return [
    { app: 'google', open: at ? `https://www.google.com/maps/search/?api=1&query=${f(at.lat)},${f(at.lng)}` : `https://www.google.com/maps/search/?api=1&query=${q}`,
      go: at ? `https://www.google.com/maps/dir/?api=1&destination=${f(at.lat)},${f(at.lng)}` : `https://www.google.com/maps/dir/?api=1&destination=${q}` },
    { app: 'apple', open: at ? `https://maps.apple.com/?ll=${f(at.lat)},${f(at.lng)}&q=${q}` : `https://maps.apple.com/?q=${q}`,
      go: at ? `https://maps.apple.com/?daddr=${f(at.lat)},${f(at.lng)}` : `https://maps.apple.com/?daddr=${q}` },
  ]
}
