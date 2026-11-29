import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { isPoint, mapLinks, parsePoint } from './domain/mapLinks'

const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')

// owner, 28 Nov 2026: connect to Google Maps and other map apps; the exact workplace pin only after matching
describe('maps', () => {
  it('Thailand opens Google Maps and Apple Maps; China opens Amap and Baidu (Google does not work there), saying the point is GPS', () => {
    const th = mapLinks('TH', { lat: 13.7563, lng: 100.5018 }, 'Shop')
    expect(th.map((l) => l.app)).toEqual(['google', 'apple'])
    expect(th[0].go).toBe('https://www.google.com/maps/dir/?api=1&destination=13.756300,100.501800')
    const cn = mapLinks('CN', { lat: 31.2304, lng: 121.4737 }, '店')
    expect(cn.map((l) => l.app)).toEqual(['amap', 'baidu'])
    expect(cn[0].open).toContain('position=121.473700,31.230400'); expect(cn[0].open).toContain('coordinate=wgs84'); expect(cn[1].go).toContain('coord_type=wgs84')
    // no pin: a search for the area, no directions to a guessed point
    expect(mapLinks('TH', null, 'Bang Na Bangkok')[0].open).toBe('https://www.google.com/maps/search/?api=1&query=Bang%20Na%20Bangkok')
  })
  it('reads a pasted point or a Google Maps link', () => {
    expect(parsePoint('13.7563, 100.5018')).toEqual({ lat: 13.7563, lng: 100.5018 })
    expect(parsePoint('https://www.google.com/maps/place/x/@13.7466,100.5393,17z')).toEqual({ lat: 13.7466, lng: 100.5393 })
    expect(parsePoint('https://maps.google.com/?q=31.2304,121.4737')).toEqual({ lat: 31.2304, lng: 121.4737 })
    expect(parsePoint('hello')).toBeNull(); expect(isPoint({ lat: 0, lng: 0 })).toBe(false); expect(isPoint({ lat: 95, lng: 1 })).toBe(false)
  })
  it('the database shows the pin only to the employer, matched job seekers and the team; maps are free OpenStreetMap tiles', () => {
    const sql = src('../supabase/migrations/0027_post_location.sql')
    expect(sql).toContain("a.seeker_id = auth.uid() and a.status in ('accepted', 'confirmed', 'forwarded')")
    expect(sql).toContain('revoke all on public.post_locations from anon, authenticated')
    expect(src('./components/pinMap.tsx')).toContain("const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'")
    expect(src('../vercel.json')).toContain('https://tile.openstreetmap.org;')
    expect(src('./pages/hire.tsx')).toContain('<PinPicker value={pin} onChange={setPin} province={p} mapClass="h-56 lg:h-60 [@media(max-height:900px)]:!h-36" />')
    expect(src('./pages/case.tsx')).toContain('<CaseWorkplace postId={c.postId} />')
    // China's map apps read Chinese: the search uses the Chinese place names
    expect(src('./components/workplaceMap.tsx')).toContain("tr(`prov.${post.province}` as never, undefined, 'zh')")
  })
})

// owner, 29 Nov 2026: the post page felt slow on a phone (563 posts drew 563 pins, redrawn on every tab switch and zoom frame)
describe('the map stays light', () => {
  it('redraws only when its own props change; the post page groups pins by province; the best-value ring is inside its card', () => {
    expect(src('./components/geomap.tsx')).toContain('export const GeoMap = memo(GeoMapView)')
    const h = src('./pages/hire.tsx')
    expect(h).toContain('pins={minePins} onPickCountry={pickCountry} onPickProvince={pickProvince}')
    expect(h).toContain("const k = `${x.country}|${x.province}`")
    expect(src('./index.css')).toContain(".plan-best::after { content: ''; position: absolute; inset: 0;")
    expect(h).toContain('const myPaged = useEndless(myLive, 20, null, side)') // my posts load 20 at a time (563 at once took 3.4 s)
  })
})
