// The 3D city around the place of an incident (owner's blueprint, end system, 29 Nov 2026: "a 3D model of the city in that
// area, focused on the agencies, linked to Google Maps"). MapLibre GL JS with the free OpenFreeMap tiles (OpenStreetMap
// buildings with their heights), tilted so the buildings stand up; the agencies near the point come from the free Overpass API
// (and, while it is slow or when it is down, from the map's own tiles: owner, 29 Nov 2026)
// and their buildings are drawn in strong colours. No key, no paid service. MapLibre (about 1 MB) is loaded only when this view
// opens, renders only while it is open and is removed when it closes. The agencies are also a plain list (for screen readers,
// keyboards and devices without WebGL), each with "open in Google Maps" (and Amap in China).
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Map as MlMap, Marker, Popup } from 'maplibre-gl'
import { useI18n } from '../i18n'
import { mapLinks, type Point } from '../domain/mapLinks'
import { AGENCY_COLOR, AGENCY_KINDS, agencyGeoJSON, agencyModels, agenciesFromTiles, fetchAgencies, parseOverpass, type Agency, type AgencyKind } from '../domain/city3d'
import { savedAreaFor, savedCentre, savedStyle, type SavedArea, type SavedAreas } from '../domain/offlineAreas'
import type { Country } from '../domain/match/types'
import { Icon } from './icons'
import { IS_FILE } from '../store'
import { TILE, flatTiles, flatZoom, world, type FlatView } from '../domain/flatMap'

const STYLE = 'https://tiles.openfreemap.org/styles/liberty'
// the offline file (owner, 6 Dec 2026: "in the offline file the 3D map does not work"): one HTML file cannot point at the map's
// worker file, so the worker's code goes inside it and starts from a blob; a few demo areas are saved inside it too, so the 3D
// city opens with no internet. Only the offline build carries either (a normal build drops these branches).
const OFFLINE_BUILD = import.meta.env.MODE === 'offline'
const loadSaved = (): Promise<SavedAreas | null> => OFFLINE_BUILD
  ? import('../data/offline-areas.json').then((m) => ((m as { default?: unknown }).default ?? m) as SavedAreas) : Promise.resolve(null)
async function workerUrl(): Promise<string> {
  if (OFFLINE_BUILD) {
    const raw = (await import('maplibre-gl/dist/maplibre-gl-worker.mjs?raw')).default
    return URL.createObjectURL(new Blob([raw], { type: 'text/javascript' }))
  }
  return (await import('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url')).default
}
const CREDIT = '© OpenStreetMap contributors'
const HERE_COLOR = '#ea580c'
const LABELS = 15 // name tags on the map (the nearest ones); the list has them all
type ML = typeof import('maplibre-gl')

const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
/** can this browser draw the map at all? MapLibre 6 needs WebGL 2 (a test canvas, released at once) */
function hasWebGL2(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  } catch { return false }
}
/** a flat street map made of plain OpenStreetMap tile pictures: no WebGL, so it works where the 3D map cannot (the LINE browser
 *  on iPad, owner 5 Dec 2026). Drag to move, two fingers / the wheel / + − to zoom, arrows and + − on the keyboard; the agencies are
 *  coloured dots with the names of the nearest ones. (The OpenStreetMap embed page itself needs WebGL, so it cannot stand in.) */
function FlatMap({ at, label, dots, zin, zout, home, noTiles }: { at: Point; label: string; dots: { id: string; at: Point; color: string; name: string }[]; zin: string; zout: string; home: string; noTiles: string }) {
  const el = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const start = (): FlatView => { const [x, y] = world(at, 16); return { z: 16, x, y } }
  const [v, setV] = useState<FlatView>(start)
  // the street pictures may not load (OpenStreetMap is slow or blocked in mainland China, owner 5 Dec 2026): after several failures
  // and none loaded, say so — the coloured dots and the list below still work
  const [tiles, setTiles] = useState({ ok: 0, bad: 0 })
  const pts = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<number | null>(null)
  useEffect(() => {
    const e = el.current; if (!e) return
    const fit = () => setSize({ w: e.clientWidth, h: e.clientHeight }); fit()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null; ro?.observe(e)
    let acc = 0
    const wheel = (ev: WheelEvent) => { // the wheel zooms (one step per notch), around the mouse
      ev.preventDefault(); acc += ev.deltaY
      if (Math.abs(acc) < 60) return
      const r = e.getBoundingClientRect(), d = acc < 0 ? 1 : -1; acc = 0
      setV((o) => flatZoom(o, d, ev.clientX - r.left - r.width / 2, ev.clientY - r.top - r.height / 2))
    }
    e.addEventListener('wheel', wheel, { passive: false })
    return () => { ro?.disconnect(); e.removeEventListener('wheel', wheel) }
  }, [])
  const gap = () => { const [a, b] = [...pts.current.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0 }
  const down = (e: PointerEvent) => { e.currentTarget.setPointerCapture?.(e.pointerId); pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); pinch.current = pts.current.size === 2 ? gap() : null }
  const move = (e: PointerEvent) => {
    const p = pts.current.get(e.pointerId); if (!p) return
    const dx = e.clientX - p.x, dy = e.clientY - p.y
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pts.current.size === 1) { setV((o) => ({ ...o, x: o.x - dx, y: o.y - dy })); return }
    if (pts.current.size === 2 && pinch.current) {
      const g = gap(), q = g / pinch.current
      if (q > 1.45 || q < 0.69) { pinch.current = g; setV((o) => flatZoom(o, q > 1 ? 1 : -1)) }
    }
  }
  const up = (e: PointerEvent) => { pts.current.delete(e.pointerId); pinch.current = pts.current.size === 2 ? gap() : null }
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = 80, m: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
    if (m[e.key]) { e.preventDefault(); const [dx, dy] = m[e.key]; setV((o) => ({ ...o, x: o.x + dx, y: o.y + dy })) }
    else if (e.key === '+' || e.key === '=') { e.preventDefault(); setV((o) => flatZoom(o, 1)) }
    else if (e.key === '-' || e.key === '_') { e.preventDefault(); setV((o) => flatZoom(o, -1)) }
  }
  const x0 = v.x - size.w / 2, y0 = v.y - size.h / 2
  const pos = (p: Point) => { const [x, y] = world(p, v.z); return { left: x - x0, top: y - y0 } }
  const btn = 'grid h-9 w-9 place-items-center rounded-lg bg-white/95 text-black shadow border border-black/10 text-lg leading-none'
  return (
    <div className="relative min-h-0 flex-1">
      <div ref={el} role="application" aria-roledescription="map" aria-label={label} tabIndex={0} onKeyDown={key}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        className="c3-flat absolute inset-0 overflow-hidden bg-[#f2efe9] cursor-grab active:cursor-grabbing outline-none focus-visible:ring-2 focus-visible:ring-primary" style={{ touchAction: 'none' }}>
        {size.w > 0 && flatTiles(v, size.w, size.h).map((t) => <img key={t.key} src={t.src} alt="" width={TILE} height={TILE} decoding="async" referrerPolicy="strict-origin-when-cross-origin" draggable={false}
          onLoad={() => setTiles((o) => (o.ok ? o : { ...o, ok: 1 }))} onError={() => setTiles((o) => ({ ...o, bad: o.bad + 1 }))}
          className="pointer-events-none absolute max-w-none select-none" style={{ left: Math.round(t.left), top: Math.round(t.top) }} />)}
        {size.w > 0 && dots.map((d, i) => { const q = pos(d.at); return (
          <span key={d.id} className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2 items-center" style={q}>
            <span className="h-3.5 w-3.5 rounded-sm border-2 border-white shadow" style={{ background: d.color }} />
            {i < LABELS && v.z >= 15 && <span className="ml-1 max-w-[9rem] truncate rounded bg-white/90 px-1 text-[0.625rem] font-medium text-black shadow-sm" style={{ borderLeft: `3px solid ${d.color}` }}>{d.name}</span>}
          </span>) })}
        {size.w > 0 && <span className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow" style={{ ...pos(at), background: HERE_COLOR }} aria-hidden="true" />}
        <span className="pointer-events-none absolute bottom-0 right-0 bg-white/85 px-1.5 text-[0.625rem] text-black">© OpenStreetMap</span>
        {tiles.ok === 0 && tiles.bad >= 4 && <p role="status" className="pointer-events-none absolute inset-x-3 top-1/2 -translate-y-1/2 rounded-lg bg-white/95 p-3 text-center text-xs text-black shadow">{noTiles}</p>}
      </div>
      <div className="absolute right-2 top-2 flex flex-col gap-1">
        <button type="button" className={btn} aria-label={zin} onClick={() => setV((o) => flatZoom(o, 1))}>+</button>
        <button type="button" className={btn} aria-label={zout} onClick={() => setV((o) => flatZoom(o, -1))}>−</button>
        <button type="button" className={btn} aria-label={home} onClick={() => setV(start())}><Icon name="target" size={16} /></button>
      </div>
    </div>
  )
}
/** the LINE app's own browser (it often has no WebGL 2 on iPad): suggest opening the page in Safari / Chrome */
const inLine = () => typeof navigator !== 'undefined' && /\bLine\//i.test(navigator.userAgent)
/** this page with LINE's own switch that opens a link in the phone's browser (Safari / Chrome), where WebGL works
 *  (owner, 5 Dec 2026: in LINE on an iPhone the 3D map showed only the flat map) */
const outOfLine = () => { const u = new URL(window.location.href); u.searchParams.set('openExternalBrowser', '1'); return u.toString() }
const phone = () => typeof window !== 'undefined' && !!window.matchMedia?.('(max-width: 639px)').matches

/** "open in Google Maps" for every agency, plus Amap in China (Google Maps does not work there) */
function agencyLinks(country: Country, a: Agency) {
  const google = mapLinks('TH', a.at, a.name)[0]
  return country === 'CN' ? [{ app: 'Google Maps', href: google.open }, { app: '高德地图 Amap', href: mapLinks('CN', a.at, a.name)[0].open }] : [{ app: 'Google Maps', href: google.open }]
}

export default function City3D({ at, country, onClose }: { at: Point; country: Country; onClose: () => void }) {
  const { t, lang } = useI18n()
  const tt = (k: string, v?: Record<string, string | number>) => t(k as never, v)
  const box = useRef<HTMLDivElement>(null)
  const head = useRef<HTMLHeadingElement>(null)
  const map = useRef<MlMap | null>(null)
  const ml = useRef<ML | null>(null)
  const markers = useRef<Marker[]>([])
  const popup = useRef<Popup | null>(null)
  // nogl: the browser has no WebGL 2 at all; fail: it has, but the map did not start (the reason is shown, with a retry); either
  // way a flat street map stands in (owner, 5 Dec 2026: on his iPad and phone the 3D map only said "no WebGL")
  // offline: the offline file with no internet and no saved map of this place
  const [mapState, setMapState] = useState<'loading' | 'ready' | 'nogl' | 'fail' | 'offline'>('loading')
  const [mapErr, setMapErr] = useState('')
  const [mapTry, setMapTry] = useState(0)
  const [agencies, setAgencies] = useState<Agency[] | null>(null)
  const [agState, setAgState] = useState<'busy' | 'done' | 'fail'>('busy')
  const [tries, setTries] = useState(0)
  const [sel, setSel] = useState<string | null>(null)
  const [tilted, setTilted] = useState(true) // 3D (tilted) or 2D (from above): user feedback 5 Dec 2026, the compass flattened the map and nothing tilted it back
  // the agencies in the tiles the map already loaded: shown while Overpass is slow and kept when it fails
  const [fromTiles, setFromTiles] = useState<Agency[] | null>(null)
  const [tilesTick, setTilesTick] = useState(0)
  // the saved areas (offline file only; undefined while they load), the user's choice of the online map, a saved area picked by hand
  const [saved, setSaved] = useState<SavedAreas | null | undefined>(IS_FILE ? undefined : null)
  const [online, setOnline] = useState(false)
  const [forced, setForced] = useState<SavedArea | null>(null)
  useEffect(() => {
    if (saved !== undefined) return
    let alive = true
    loadSaved().then((d) => { if (alive) setSaved(d) }).catch(() => { if (alive) setSaved(null) })
    return () => { alive = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps -- once
  const net = typeof navigator === 'undefined' || navigator.onLine !== false
  const area = forced ?? (saved ? savedAreaFor(at, saved.areas) : null)
  // wait: the saved areas are loading · saved: draw the saved area · live: the online map · none: no internet and nothing saved here
  const plan: 'wait' | 'saved' | 'live' | 'none' = saved === undefined ? 'wait' : area && !online ? 'saved' : !IS_FILE || net ? 'live' : 'none'
  const centre = plan === 'saved' && area ? savedCentre(at, area) : at
  const far = plan === 'saved' && !!area && (centre.lat !== at.lat || centre.lng !== at.lng)
  const where: Country = plan === 'saved' && area ? area.country : country // the links of a saved area are those of its country
  const areaName = area ? tt(`c3.area.${area.k}`) : ''
  const kindName = (k: AgencyKind) => tt(`c3.k.${k}`)
  const dist = (m: number) => (m < 1000 ? tt('c3.dist.m', { n: m }) : tt('c3.dist.km', { n: (m / 1000).toFixed(1) }))
  // the strings the map's DOM needs, read when it is drawn (the map lives outside React)
  const txt = useRef({ kindName, dist, open: (app: string) => t('mp.open', { app }), here: tt('c3.here') })
  txt.current = { kindName, dist, open: (app: string) => t('mp.open', { app }), here: tt('c3.here') }

  // focus the heading when the view opens; on phones it covers the screen, so the page behind it does not scroll
  useEffect(() => {
    head.current?.focus()
    if (!phone()) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [])

  // the agencies near the point (Overpass, 8 s at most); the map works without them
  // (a saved area has its agencies inside the file; with no internet and nothing saved there is no list)
  useEffect(() => {
    setAgState('busy'); setSel(null)
    if (plan === 'wait') return
    if (plan === 'saved' && area) { setAgencies(parseOverpass(area.agencies, centre, lang, (k) => tt(`c3.k.${k}`))); setAgState('done'); return }
    if (plan === 'none') { setAgencies(null); setAgState('done'); return }
    const ctl = new AbortController()
    fetchAgencies(at, { lang, unnamed: (k) => tt(`c3.k.${k}`), signal: ctl.signal, ms: 8000 })
      .then((list) => { setAgencies(list); setAgState('done') })
      .catch(() => { if (!ctl.signal.aborted) setAgState('fail') })
    return () => ctl.abort()
  }, [at.lat, at.lng, lang, tries, plan, area?.k]) // eslint-disable-line react-hooks/exhaustive-deps -- centre follows plan and area

  // the map itself, once while open; removed (with its WebGL context and workers' tiles) when the view closes
  useEffect(() => {
    let alive = true, timer = 0
    setMapState('loading'); setMapErr('')
    const failed = (why: string) => { if (!alive) return; clearTimeout(timer); console.warn('[3D map]', why); setMapErr(why.slice(0, 180)); setMapState('fail') }
    if (plan === 'wait') return () => { alive = false }
    if (plan === 'none') { setMapState('offline'); return () => { alive = false } }
    const here = centre, own = plan === 'saved' && area ? area : null
    void (async () => {
      if (!hasWebGL2()) { setMapState('nogl'); return }
      try {
        const [lib, , worker] = await Promise.all([import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl.css'), workerUrl()])
        if (!alive || !box.current) return
        const L = ((lib as { default?: ML }).default ?? lib) as ML
        ml.current = L
        L.setWorkerUrl(worker)
        const still = reduced()
        // a saved area: its own roads only (no outside tiles or fonts), kept within the part the file covers
        const pad = own ? own.radius * 1.4 : 0, dLat = pad / 111320, dLng = pad / (111320 * Math.cos((here.lat * Math.PI) / 180))
        const m = new L.Map({
          container: box.current, style: own ? (savedStyle(own, CREDIT) as never) : STYLE, center: [here.lng, here.lat], zoom: own ? 15.2 : 15.6, pitch: 55, bearing: -20, maxPitch: 70,
          minZoom: own ? 13.5 : 12, maxZoom: 19, ...(own ? { maxBounds: [[own.at.lng - dLng, own.at.lat - dLat], [own.at.lng + dLng, own.at.lat + dLat]] as [[number, number], [number, number]] } : {}),
          pixelRatio: Math.min(window.devicePixelRatio || 1, 2), maxTileCacheSize: 60, fadeDuration: still ? 0 : 300, reduceMotion: still || undefined,
          attributionControl: { compact: true }, cooperativeGestures: false, locale: { 'Map.Title': tt('c3.map') },
        })
        map.current = m
        let loaded = false, lastErr = ''
        m.on('error', (ev: { error?: { message?: string } }) => { lastErr = ev.error?.message || String(ev.error ?? 'error') })
        // a map that never loads (a worker that cannot start, tiles that never come) also counts as failed
        timer = window.setTimeout(() => { if (!loaded) failed(lastErr || 'timeout (25 s)') }, 25000)
        m.addControl(new L.NavigationControl({ visualizePitch: true }), 'top-right')
        m.on('pitchend', () => { if (alive) setTilted(m.getPitch() > 5) })
        new L.Marker({ color: HERE_COLOR }).setLngLat([here.lng, here.lat]).addTo(m).getElement().setAttribute('aria-label', txt.current.here)
        m.on('load', () => {
          if (!alive) return
          loaded = true; clearTimeout(timer)
          addLayers(m)
          setMapState('ready')
          m.once('idle', () => { if (alive) setTilesTick((n) => n + 1) })
        })
      } catch (e) {
        failed(e instanceof Error ? `${e.name}: ${e.message}` : String(e)) // the library could not load or start
      }
    })()
    return () => {
      alive = false; clearTimeout(timer)
      popup.current?.remove(); popup.current = null
      markers.current.forEach((x) => x.remove()); markers.current = []
      map.current?.remove(); map.current = null
    }
  }, [mapTry, plan, area?.k]) // eslint-disable-line react-hooks/exhaustive-deps -- opened once per point (the view is keyed by it); mapTry = retry; plan/area: saved or online map

  // a plain map (owner, 5 Dec 2026): roads, water, parks and names stay; every other building, shop and house number is hidden, so
  // only the agencies stand up. Their tiles are still read (querySourceFeatures reads the data, not the drawn layers)
  function addLayers(m: MlMap) {
    for (const l of m.getStyle().layers) {
      const sl = (l as { 'source-layer'?: string })['source-layer']
      if (sl === 'building' || sl === 'poi' || sl === 'housenumber' || sl === 'aerodrome_label' || l.id.startsWith('road_one_way')) m.setLayoutProperty(l.id, 'visibility', 'none')
    }
    const empty = { type: 'FeatureCollection' as const, features: [] }
    m.addSource('c3-polys', { type: 'geojson', data: empty })
    m.addSource('c3-points', { type: 'geojson', data: empty })
    m.addSource('c3-models', { type: 'geojson', data: empty })
    m.addLayer({ id: 'c3-ext', type: 'fill-extrusion', source: 'c3-polys', paint: { 'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-height': ['get', 'height'], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0.95 } })
    m.addLayer({ id: 'c3-model', type: 'fill-extrusion', source: 'c3-models', paint: { 'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-height': ['get', 'top'], 'fill-extrusion-base': ['get', 'base'], 'fill-extrusion-opacity': 1, 'fill-extrusion-vertical-gradient': true } })
    m.addLayer({ id: 'c3-sel', type: 'line', source: 'c3-polys', filter: ['==', ['get', 'id'], ''], paint: { 'line-color': '#111827', 'line-width': 3 } })
    m.addLayer({ id: 'c3-dot', type: 'circle', source: 'c3-points', filter: ['!', ['get', 'area']], paint: { 'circle-radius': 8, 'circle-color': ['get', 'color'], 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2, 'circle-pitch-alignment': 'map' } })
    for (const id of ['c3-ext', 'c3-dot', 'c3-model']) {
      m.on('click', id, (e) => { const f = e.features?.[0]; const v = f?.properties?.id; if (typeof v === 'string') setSel(v) })
      m.on('mouseenter', id, () => { m.getCanvas().style.cursor = 'pointer' })
      m.on('mouseleave', id, () => { m.getCanvas().style.cursor = '' })
    }
  }

  // read the agencies from the loaded tiles (no extra server; the point is not sent anywhere)
  useEffect(() => {
    const m = map.current
    if (mapState !== 'ready' || !m || !tilesTick) return
    const vec = Object.entries(m.getStyle().sources).find(([, s]) => s.type === 'vector')?.[0]
    if (!vec) return
    try {
      const pois = m.querySourceFeatures(vec, { sourceLayer: 'poi' })
      const blds = m.querySourceFeatures(vec, { sourceLayer: 'building' })
      setFromTiles(agenciesFromTiles(pois, blds, at, lang, (k) => tt(`c3.k.${k}`)))
    } catch { setFromTiles([]) }
  }, [mapState, tilesTick, lang, at.lat, at.lng])

  // what is shown: Overpass when it answered, else what the tiles have
  const overpassHas = agState === 'done' && !!agencies?.length
  const viaTiles = !overpassHas && !!fromTiles?.length
  const shown = overpassHas ? agencies : viaTiles ? fromTiles : agState === 'done' ? agencies : null

  // the agencies on the map: coloured buildings, dots for those that are only points, name tags for the nearest
  useEffect(() => {
    const m = map.current, L = ml.current
    if (mapState !== 'ready' || !m || !L || !shown) return
    const g = agencyGeoJSON(shown, 18), empty = { type: 'FeatureCollection' as const, features: [] }
    ;(m.getSource('c3-polys') as import('maplibre-gl').GeoJSONSource | undefined)?.setData(g.polys)
    ;(m.getSource('c3-points') as import('maplibre-gl').GeoJSONSource | undefined)?.setData(empty) // every agency is a model now
    ;(m.getSource('c3-models') as import('maplibre-gl').GeoJSONSource | undefined)?.setData(agencyModels(shown))
    markers.current.forEach((x) => x.remove())
    markers.current = shown.slice(0, LABELS).map((a) => {
      const el = document.createElement('div')
      el.className = 'pointer-events-auto cursor-pointer select-none rounded-full border border-white/80 bg-white/95 px-2 py-0.5 text-[11px] font-medium text-gray-900 shadow max-w-[9rem] truncate'
      el.style.borderLeft = `4px solid ${AGENCY_COLOR[a.kind]}`
      el.textContent = a.name
      el.setAttribute('aria-hidden', 'true') // the list below is the accessible way to reach each agency
      el.addEventListener('click', (e) => { e.stopPropagation(); setSel(a.id) })
      return new L.Marker({ element: el, anchor: 'bottom', offset: [0, -6] }).setLngLat([a.at.lng, a.at.lat]).addTo(m)
    })
  }, [shown, mapState])

  // the chosen agency: outline its building, move to it (no flight when motion is reduced) and show its links
  useEffect(() => {
    const m = map.current, L = ml.current
    if (mapState !== 'ready' || !m || !L) return
    m.setFilter('c3-sel', ['==', ['get', 'id'], sel ?? ''])
    popup.current?.remove(); popup.current = null
    const a = sel ? shown?.find((x) => x.id === sel) : null
    if (!a) return
    const still = reduced()
    if (still) m.jumpTo({ center: [a.at.lng, a.at.lat] })
    else m.easeTo({ center: [a.at.lng, a.at.lat], duration: 500 })
    const div = document.createElement('div')
    div.className = 'space-y-1 text-sm text-gray-900'
    const name = document.createElement('p'); name.className = 'font-semibold pr-4'; name.textContent = a.name
    const meta = document.createElement('p'); meta.className = 'text-xs text-gray-600'; meta.textContent = `${txt.current.kindName(a.kind)} · ${txt.current.dist(a.dist)}`
    div.append(name, meta)
    for (const l of agencyLinks(where, a)) {
      const link = document.createElement('a')
      link.href = l.href; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.className = 'block underline text-blue-700'
      link.textContent = txt.current.open(l.app)
      div.append(link)
    }
    popup.current = new L.Popup({ offset: 14, maxWidth: '240px', focusAfterOpen: false }).setLngLat([a.at.lng, a.at.lat]).setDOMContent(div).addTo(m)
    popup.current.on('close', () => setSel((s) => (s === a.id ? null : s)))
  }, [sel, shown, mapState, where])

  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }

  return (
    <section aria-labelledby="c3-h" onKeyDown={onKey}
      className="fixed inset-0 z-[60] flex flex-col gap-2 overflow-y-auto overscroll-contain bg-surface p-3 sm:static sm:z-auto sm:overflow-visible sm:rounded-xl sm:border sm:border-line sm:p-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 id="c3-h" ref={head} tabIndex={-1} className="font-semibold text-sm flex items-center gap-2 outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"><Icon name="business" size={16} className="text-primary" />{tt('c3.h')}</h3>
          <p className="text-xs text-muted">{tt('c3.subMap')}</p>
        </div>
        <button type="button" className="btn-ghost text-sm shrink-0" onClick={onClose}><Icon name="close" size={15} />{tt('c3.close')}</button>
      </div>
      {/* the offline file: which map this is, and the switch between the saved map and the online one */}
      {(plan === 'saved' || (online && area)) && (
        <div role="status" className="flex flex-wrap items-center gap-2 rounded-lg bg-brand/30 px-2.5 py-1.5 text-xs">
          <Icon name="download" size={14} className="text-primary shrink-0" />
          <span className="min-w-0 flex-1">{plan === 'saved' ? tt(far && !forced ? 'c3.savedFar' : 'c3.saved', { p: areaName }) : tt('c3.useOnline')}</span>
          {plan === 'saved' && net && <button type="button" className="btn-ghost text-xs shrink-0 !min-h-[32px]" onClick={() => { setOnline(true); setForced(null) }}><Icon name="globe" size={13} />{tt('c3.useOnline')}</button>}
          {plan !== 'saved' && <button type="button" className="btn-ghost text-xs shrink-0 !min-h-[32px]" onClick={() => setOnline(false)}><Icon name="download" size={13} />{tt('c3.useSaved')}</button>}
        </div>)}

      <div className="relative h-[55vh] min-h-[280px] shrink-0 sm:h-[420px]">
        {/* maplibre's own CSS makes this box position: relative, so it takes the full size by height and width, not by inset */}
        <div ref={box} className="h-full w-full overflow-hidden rounded-xl border border-line bg-surface3" />
        {mapState === 'ready' && <button type="button" className="c3-view absolute left-2 top-2 z-10" aria-pressed={tilted} onClick={() => { const m = map.current; if (!m) return; const to = !tilted; m.easeTo({ pitch: to ? 55 : 0, bearing: to ? -20 : 0, duration: reduced() ? 0 : 600 }); setTilted(to) }}>
          <Icon name="globe" size={14} />{tt(tilted ? 'c3.to2d' : 'c3.to3d')}</button>}
        {mapState === 'loading' && <p role="status" className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-muted">{tt('c3.loading')}</p>}
        {mapState === 'offline' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 overflow-y-auto rounded-xl border border-line bg-surface p-4 text-center">
            <p role="status" className="max-w-md text-sm text-warn-fg">{tt('c3.offNo')}</p>
            <p className="text-xs font-semibold text-muted">{tt('c3.offAreas')}</p>
            <div className="flex flex-wrap justify-center gap-2">{(saved?.areas ?? []).map((a) => (
              <button key={a.k} type="button" className="btn-primary text-sm" onClick={() => { setOnline(false); setForced(a) }}><Icon name="pin" size={14} />{tt(`c3.area.${a.k}`)}</button>))}</div>
            <button type="button" className="btn-ghost text-xs" onClick={() => setMapTry((n) => n + 1)}><Icon name="renew" size={13} />{tt('c3.retry')}</button>
          </div>)}
        {(mapState === 'nogl' || mapState === 'fail') && (
          <div className="absolute inset-0 flex flex-col overflow-hidden rounded-xl border border-line bg-surface">
            <div role="status" className="flex flex-wrap items-center gap-2 p-2 text-xs text-warn-fg">
              <span className="min-w-0 flex-1">{tt(mapState === 'nogl' ? 'c3.nogl' : 'c3.glfail')}{inLine() && <> {tt('pp.line')}</>}</span>
              {inLine() && <a className="btn-primary text-xs shrink-0 !min-h-[36px]" href={outOfLine()}><Icon name="globe" size={14} />{tt('c3.inSafari')}</a>}
              {mapState === 'fail' && <button type="button" className="btn-ghost text-xs shrink-0" onClick={() => { map.current?.remove(); map.current = null; setMapTry((n) => n + 1) }}>{tt('c3.retry')}</button>}
            </div>
            {mapErr && <p className="px-2 pb-1 text-[0.6875rem] text-muted break-all">{tt('c3.why')}: {mapErr}</p>}
            <FlatMap at={at} label={tt('c3.flat')} zin={tt('c3.zin')} zout={tt('c3.zout')} home={tt('c3.home')} noTiles={tt('c3.noTiles')} dots={(shown ?? []).map((a) => ({ id: a.id, at: a.at, color: AGENCY_COLOR[a.kind], name: a.name }))} />
          </div>)}
      </div>
      {mapState === 'ready' && <p className="text-xs text-muted">{tt('c3.how')}</p>}
      {(mapState === 'nogl' || mapState === 'fail') && <p className="text-xs text-muted">{tt('c3.flatHow')}</p>}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" aria-label={tt('c3.legend')} role="group">
        <span className="inline-flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-full" style={{ background: HERE_COLOR }} aria-hidden="true" />{tt('c3.here')}</span>
        {AGENCY_KINDS.map((k) => <span key={k} className="inline-flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-sm" style={{ background: AGENCY_COLOR[k] }} aria-hidden="true" />{kindName(k)}</span>)}
      </div>

      {plan !== 'none' && <div className="space-y-1.5">
        <h4 className="text-sm font-medium">{tt('c3.list')}{shown && shown.length > 0 && <span className="text-muted font-normal"> · {tt('c3.found', { n: shown.length })}</span>}</h4>
        {viaTiles && <p className="text-xs text-muted">{tt('c3.tiles')}</p>}
        {agState === 'busy' && !viaTiles && <p role="status" className="text-xs text-muted">{tt('c3.busy')}</p>}
        {agState === 'fail' && <div role="status" className="text-xs text-warn-fg space-y-1">{!viaTiles && <p>{tt('c3.fail')}</p>}<button type="button" className="btn-ghost text-xs" onClick={() => setTries((n) => n + 1)}><Icon name="renew" size={13} />{tt('c3.retry')}</button></div>}
        {agState === 'done' && !shown?.length && <p className="text-xs text-muted">{tt('c3.none')}</p>}
        {!!shown?.length && (
          <ul className="space-y-1.5 sm:max-h-72 sm:overflow-y-auto">{shown.map((a) => (
            <li key={a.id} className={`rounded-lg border p-2.5 text-sm ${sel === a.id ? 'border-primary bg-brand/30' : 'border-line'}`}>
              <p className="font-medium flex items-start gap-2"><span className="mt-1.5 inline-block h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: AGENCY_COLOR[a.kind] }} aria-hidden="true" /><span className="min-w-0">{a.name}</span></p>
              <p className="text-xs text-muted">{kindName(a.kind)} · {dist(a.dist)}</p>
              <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1">
                {mapState === 'ready' && <button type="button" className="text-primary underline text-xs inline-flex items-center gap-1 min-h-[24px]" aria-pressed={sel === a.id} onClick={() => setSel(a.id)}><Icon name="target" size={13} />{tt('c3.show')}</button>}
                {agencyLinks(where, a).map((l) => <a key={l.app} className="text-primary underline text-xs inline-flex items-center gap-1 min-h-[24px]" href={l.href} target="_blank" rel="noopener noreferrer"><Icon name="external" size={13} />{t('mp.open', { app: l.app })}</a>)}
              </div>
            </li>))}</ul>)}
        <p className="text-xs text-muted">{plan === 'saved' && saved ? tt('c3.savedSrc', { d: saved.taken }) : tt('c3.source')}</p>
      </div>}
    </section>
  )
}
