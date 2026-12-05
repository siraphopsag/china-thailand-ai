import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { flatTiles, flatZoom, world } from './domain/flatMap'

describe('flat street map without WebGL (owner, 5 Dec 2026: LINE on iPad, "a flat map that can be dragged and zoomed")', () => {
  it('zooms one step at a time, keeps the point under the finger, and stops at the limits', () => {
    const [x, y] = world({ lat: 13.75, lng: 100.5 }, 16)
    const v = { z: 16, x, y }
    const inn = flatZoom(v, 1, 40, -20)
    expect(inn.z).toBe(17)
    expect(inn.x).toBeCloseTo((v.x + 40) * 2 - 40) // the focus point stays on screen at the same place
    expect(inn.y).toBeCloseTo((v.y - 20) * 2 + 20)
    expect(flatZoom({ z: 19, x: 0, y: 0 }, 1)).toEqual({ z: 19, x: 0, y: 0 })
    expect(flatZoom({ z: 5, x: 0, y: 0 }, -1)).toEqual({ z: 5, x: 0, y: 0 })
  })
  it('covers the whole box with OpenStreetMap tiles and nothing outside the world', () => {
    const [x, y] = world({ lat: 18.79, lng: 98.98 }, 16)
    const t = flatTiles({ z: 16, x, y }, 600, 400)
    expect(t.length).toBeGreaterThanOrEqual(6)
    expect(t.every((a) => /^https:\/\/tile\.openstreetmap\.org\/16\/\d+\/\d+\.png$/.test(a.src))).toBe(true)
    expect(flatTiles({ z: 5, x: 10, y: -500 }, 300, 300).length).toBe(0)
  })
  it('is draggable in the 3D view, tells LINE users to open the page in a browser, and the map title has its own key', () => {
    const src = readFileSync('src/components/city3d.tsx', 'utf8')
    expect(src).toMatch(/onPointerDown=\{down\}/)
    expect(src).toMatch(/addEventListener\('wheel', wheel, \{ passive: false \}\)/)
    expect(src).toMatch(/Line\\\//)
    expect(src).toContain("tt('c3.subMap')")
    expect(readFileSync('src/locales/contract31.ts', 'utf8')).toContain("'c3.sub':") // the contract page keeps its own
  })
})
