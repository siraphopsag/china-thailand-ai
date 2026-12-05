// The flat street map used where the 3D map cannot run (no WebGL 2, e.g. the LINE browser on iPad; owner, 5 Dec 2026):
// plain OpenStreetMap tile pictures placed by hand. These are the sums: a point on the world picture, a zoom step that keeps
// the point under the finger where it is, and the tiles that cover the box.
import type { Point } from './mapLinks'

export const TILE = 256
export const world = (p: Point, z: number): [number, number] => { const n = TILE * 2 ** z, r = (p.lat * Math.PI) / 180; return [((p.lng + 180) / 360) * n, ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n] }
export type FlatView = { z: number; x: number; y: number }
const Z_MIN = 5, Z_MAX = 19
export function flatZoom(v: FlatView, d: number, fx = 0, fy = 0): FlatView {
  const z = Math.min(Z_MAX, Math.max(Z_MIN, v.z + d)); if (z === v.z) return v
  const k = 2 ** (z - v.z) // keep the point under the finger / mouse (fx, fy from the middle) where it is
  return { z, x: (v.x + fx) * k - fx, y: (v.y + fy) * k - fy }
}
export function flatTiles(v: FlatView, w: number, h: number) {
  const n = 2 ** v.z, x0 = v.x - w / 2, y0 = v.y - h / 2, out: { key: string; src: string; left: number; top: number }[] = []
  for (let ty = Math.floor(y0 / TILE); ty <= Math.floor((y0 + h) / TILE); ty++) {
    if (ty < 0 || ty >= n) continue
    for (let tx = Math.floor(x0 / TILE); tx <= Math.floor((x0 + w) / TILE); tx++)
      out.push({ key: `${v.z}/${tx}/${ty}`, src: `https://tile.openstreetmap.org/${v.z}/${((tx % n) + n) % n}/${ty}.png`, left: tx * TILE - x0, top: ty * TILE - y0 })
  }
  return out
}
