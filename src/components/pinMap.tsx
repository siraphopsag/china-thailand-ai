// A street map with one pin (owner, 28 Nov 2026: connect the app to maps). OpenStreetMap tiles through Leaflet: free, no key,
// no paid service. Loaded only when a page shows it. With `onPick`, a tap or a drag sets the pin (the post form); without it the
// map only shows the pin (the post, the company and the case). The map draws its own attribution, as OpenStreetMap requires.
import { useEffect, useRef, useState } from 'react'
import type { Map as LMap, Marker } from 'leaflet'
import { useI18n } from '../i18n'
import type { Point } from '../domain/mapLinks'
import { provinceCenter } from './geomap'

const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const ATTRIB = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'

export function PinMap({ value, onPick, province, className = 'h-64', label }: { value: Point | null; onPick?: (p: Point) => void; province?: string; className?: string; label: string }) {
  const { t } = useI18n()
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<LMap | null>(null)
  const pin = useRef<Marker | null>(null)
  const L = useRef<typeof import('leaflet') | null>(null)
  const pick = useRef(onPick); pick.current = onPick
  const pinAt = useRef<[number, number] | null>(value ? [value.lat, value.lng] : null); pinAt.current = value ? [value.lat, value.lng] : null
  const [failed, setFailed] = useState(false)
  // the map itself, once
  useEffect(() => {
    let alive = true
    let ro: ResizeObserver | null = null
    void (async () => {
      try {
        const [lf] = await Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')])
        if (!alive || !box.current) return
        const Lf = (lf as { default?: typeof import('leaflet') }).default ?? (lf as typeof import('leaflet'))
        L.current = Lf
        const start = value ?? (province ? await provinceCenter(province) : null) ?? { lat: 13.75, lng: 100.5 }
        if (!alive || !box.current) return
        const m = Lf.map(box.current, { zoomControl: true, attributionControl: true, scrollWheelZoom: false }).setView([start.lat, start.lng], value ? 16 : 11)
        Lf.tileLayer(TILES, { maxZoom: 19, attribution: ATTRIB }).addTo(m)
        m.on('click', (e) => { if (pick.current) pick.current({ lat: e.latlng.lat, lng: e.latlng.lng }) })
        map.current = m
        place(value)
        // a map made inside a closed group has no size yet: redraw it whenever its box changes size (the group opens, the screen turns)
        let shownOnce = (box.current.clientWidth ?? 0) > 0
        if (typeof ResizeObserver !== 'undefined') {
          ro = new ResizeObserver(() => {
            m.invalidateSize()
            const now = (box.current?.clientWidth ?? 0) > 0
            if (pinAt.current) m.setView(pinAt.current, m.getZoom())
            else if (now && !shownOnce) m.setView([start.lat, start.lng], m.getZoom())
            if (now) shownOnce = true
          })
          ro.observe(box.current)
        }
      } catch { if (alive) setFailed(true) }
    })()
    return () => { alive = false; ro?.disconnect(); map.current?.remove(); map.current = null; pin.current = null }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // the pin follows the value
  const place = (p: Point | null) => {
    const Lf = L.current, m = map.current; if (!Lf || !m) return
    if (!p) { pin.current?.remove(); pin.current = null; return }
    const icon = Lf.divIcon({ className: 'pm-pin', html: '<span></span>', iconSize: [28, 28], iconAnchor: [14, 28] })
    if (!pin.current) {
      pin.current = Lf.marker([p.lat, p.lng], { icon, draggable: !!pick.current, keyboard: false }).addTo(m)
      pin.current.on('dragend', () => { const ll = pin.current!.getLatLng(); pick.current?.({ lat: ll.lat, lng: ll.lng }) })
    } else pin.current.setLatLng([p.lat, p.lng])
    if (!m.getBounds().pad(-0.1).contains([p.lat, p.lng])) m.setView([p.lat, p.lng], Math.max(m.getZoom(), 15))
  }
  useEffect(() => { place(value) }, [value?.lat, value?.lng]) // eslint-disable-line react-hooks/exhaustive-deps
  if (failed) return <p className="text-sm text-muted">{t('mp.failed')}</p>
  return <div ref={box} role="application" aria-label={label} className={`pm-map rounded-xl overflow-hidden border border-line ${className}`} />
}
