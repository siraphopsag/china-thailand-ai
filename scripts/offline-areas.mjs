// The saved demo areas of the offline file (owner, 6 Dec 2026: "in the offline file the 3D map does not work"): roads, water, parks
// and the agencies around a few places, taken once from OpenStreetMap through the free Overpass API and kept in
// src/data/offline-areas.json, so the offline file can draw the 3D city with no internet. Run again to refresh the data:
//   node scripts/offline-areas.mjs
// Data © OpenStreetMap contributors, ODbL (the map shows the credit). No personal data is sent: only the fixed points below.
import fs from 'node:fs'

const AREAS = [
  { k: 'bkk', country: 'TH', at: { lat: 13.7466, lng: 100.5393 } },
  { k: 'chonburi', country: 'TH', at: { lat: 13.3622, lng: 100.983 } },
]
const R_ROADS = 2300 // metres: a little past the 2 km agency circle
const R_AGENCY = 2000
const SERVERS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter']
const ROAD = { motorway: 1, trunk: 1, primary: 1, secondary: 2, tertiary: 2, motorway_link: 2, trunk_link: 2, primary_link: 2, secondary_link: 3, tertiary_link: 3, unclassified: 3, residential: 3, living_street: 3, pedestrian: 3 }

async function ask(q) {
  let last
  for (let round = 0; round < 4; round++) { // the free servers are often busy: a few rounds, a pause between them
    for (const url of SERVERS) {
      try {
        const res = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: q }), headers: { 'User-Agent': 'offline-areas-script' } })
        const text = await res.text()
        if (!res.ok || !text.startsWith('{')) throw new Error(`${url} ${res.status} ${text.slice(0, 80).replace(/\s+/g, ' ')}`)
        return JSON.parse(text)
      } catch (e) { last = e; console.warn(String(e)) }
    }
    await new Promise((r) => setTimeout(r, 20000))
  }
  throw last
}

// coordinates as whole numbers of 1e-5 degree, each point stored as the change from the one before (small numbers, small file)
const enc = (pts) => { const out = []; let x = 0, y = 0; for (const p of pts) { const X = Math.round(p.lon * 1e5), Y = Math.round(p.lat * 1e5); out.push(X - x, Y - y); x = X; y = Y } return out }
const KEEP = ['amenity', 'office', 'diplomatic', 'name', 'name:th', 'name:en', 'name:zh', 'name:zh-Hans', 'name:zh-CN', 'official_name', 'operator', 'height', 'building:levels']

const out = { source: '© OpenStreetMap contributors (ODbL), via Overpass API', taken: new Date().toISOString().slice(0, 10), areas: [] }
for (const a of AREAS) {
  const c = `${a.at.lat},${a.at.lng}`
  const ways = await ask(`[out:json][timeout:60];(way["highway"~"^(${Object.keys(ROAD).join('|')})$"](around:${R_ROADS},${c});way["natural"="water"](around:${R_ROADS},${c});way["waterway"~"^(river|canal)$"](around:${R_ROADS},${c});way["leisure"="park"](around:${R_ROADS},${c}););out geom;`)
  const roads = [[], [], []], water = [], rivers = [], parks = []
  for (const w of ways.elements) {
    const g = (w.geometry ?? []).filter(Boolean)
    if (g.length < 2) continue
    const t = w.tags ?? {}
    if (t.highway) roads[ROAD[t.highway] - 1].push(enc(g))
    else if (t.waterway) rivers.push(enc(g))
    else if (g.length >= 4) (t.natural === 'water' ? water : parks).push(enc(g))
  }
  const ag = await ask(`[out:json][timeout:60];(nwr["amenity"~"^(police|embassy|hospital|townhall)$"](around:${R_AGENCY},${c});nwr["office"~"^(government|diplomatic)$"](around:${R_AGENCY},${c});nwr["diplomatic"](around:${R_AGENCY},${c}););out tags geom 80;`)
  // the agencies as Overpass gives them (so the app reads them with the same code), with only the tags it uses
  const agencies = ag.elements.map((e) => ({ type: e.type, id: e.id, lat: e.lat, lon: e.lon, bounds: e.bounds, geometry: e.geometry,
    members: e.members?.filter((m) => m.type === 'way').map((m) => ({ type: m.type, role: m.role, geometry: m.geometry })),
    tags: Object.fromEntries(Object.entries(e.tags ?? {}).filter(([k]) => KEEP.includes(k))) }))
  out.areas.push({ ...a, radius: R_ROADS, roads, rivers, water, parks, agencies: { elements: agencies } })
  console.log(a.k, 'roads', roads.map((r) => r.length).join('/'), 'water', water.length, 'rivers', rivers.length, 'parks', parks.length, 'agencies', agencies.length)
}
fs.writeFileSync('src/data/offline-areas.json', JSON.stringify(out))
console.log('src/data/offline-areas.json', (fs.statSync('src/data/offline-areas.json').size / 1048576).toFixed(2), 'MB')
