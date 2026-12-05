// The saved demo areas of the offline file (owner, 6 Dec 2026: "in the offline file the 3D map does not work"). The offline file
// has no internet for the map's tiles, so a few places are kept inside it (src/data/offline-areas.json, made by
// scripts/offline-areas.mjs from OpenStreetMap): roads, water, parks and the agencies. This draws them as a MapLibre style with no
// outside source at all, so the 3D city opens with Wi-Fi off. Data © OpenStreetMap contributors (ODbL).
import type { Point } from './mapLinks'
import { distance } from './city3d'
import type { Country } from './match/types'

/** coordinates as whole numbers of 1e-5 degree, each point the change from the one before */
export type Packed = number[]
export interface SavedArea {
  k: string
  country: Country
  at: Point
  /** metres round `at` that the roads cover */
  radius: number
  /** roads by size: [big, middle, small] */
  roads: [Packed[], Packed[], Packed[]]
  rivers: Packed[]
  water: Packed[]
  parks: Packed[]
  /** the agencies as Overpass gave them (read with parseOverpass) */
  agencies: { elements: unknown[] }
}
export interface SavedAreas { source: string; taken: string; areas: SavedArea[] }

/** a packed line back to [lng, lat] pairs */
export function unpack(p: Packed): [number, number][] {
  const out: [number, number][] = []
  let x = 0, y = 0
  for (let i = 0; i + 1 < p.length; i += 2) { x += p[i]; y += p[i + 1]; out.push([x / 1e5, y / 1e5]) }
  return out
}

/** how far (km) from a saved area its map still stands in for a place: the same city or province, not another one */
export const NEAR_KM = 40
/** the saved area for a place: the nearest within NEAR_KM (the middle of Bangkok or Chonburi province is within it), else null */
export function savedAreaFor(at: Point, areas: SavedArea[]): SavedArea | null {
  let best: SavedArea | null = null, bestD = Infinity
  for (const a of areas) { const d = distance(at, a.at); if (d < bestD && d <= NEAR_KM * 1000) { best = a; bestD = d } }
  return best
}
/** where the saved map is centred: the place itself when the saved roads cover it, else the middle of the saved area */
export function savedCentre(at: Point, a: SavedArea): Point {
  return distance(at, a.at) <= a.radius * 0.75 ? at : a.at
}

const lines = (list: Packed[], props: Record<string, unknown> = {}) => ({ type: 'FeatureCollection' as const,
  features: list.map((p) => ({ type: 'Feature' as const, properties: props, geometry: { type: 'LineString' as const, coordinates: unpack(p) } })) })
const polys = (list: Packed[]) => ({ type: 'FeatureCollection' as const,
  features: list.map((p) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'Polygon' as const, coordinates: [unpack(p)] } })) })

/** a MapLibre style made only of the saved data (no tiles, fonts or pictures from outside), coloured like the live plain map */
export function savedStyle(a: SavedArea, credit: string) {
  const roads = a.roads.map((r, i) => lines(r, { size: i }))
  const src = (data: unknown) => ({ type: 'geojson' as const, data: data as never, attribution: credit })
  const width = (big: number) => ['interpolate', ['exponential', 1.6], ['zoom'], 13, big * 0.5, 16, big * 2, 18, big * 6]
  return {
    version: 8 as const,
    sources: {
      'sv-water': src(polys(a.water)), 'sv-rivers': src(lines(a.rivers)), 'sv-parks': src(polys(a.parks)),
      'sv-r0': src(roads[0]), 'sv-r1': src(roads[1]), 'sv-r2': src(roads[2]),
    },
    layers: [
      { id: 'sv-bg', type: 'background' as const, paint: { 'background-color': '#f2efe9' } },
      { id: 'sv-parks', type: 'fill' as const, source: 'sv-parks', paint: { 'fill-color': '#cfe8c3' } },
      { id: 'sv-water', type: 'fill' as const, source: 'sv-water', paint: { 'fill-color': '#a5d3f0' } },
      { id: 'sv-rivers', type: 'line' as const, source: 'sv-rivers', paint: { 'line-color': '#a5d3f0', 'line-width': width(2.5) } },
      { id: 'sv-r2', type: 'line' as const, source: 'sv-r2', layout: { 'line-cap': 'round' as const, 'line-join': 'round' as const }, paint: { 'line-color': '#ffffff', 'line-width': width(1.2) } },
      { id: 'sv-r1', type: 'line' as const, source: 'sv-r1', layout: { 'line-cap': 'round' as const, 'line-join': 'round' as const }, paint: { 'line-color': '#fde68a', 'line-width': width(2) } },
      { id: 'sv-r0', type: 'line' as const, source: 'sv-r0', layout: { 'line-cap': 'round' as const, 'line-join': 'round' as const }, paint: { 'line-color': '#fbbf24', 'line-width': width(3) } },
    ],
  }
}
