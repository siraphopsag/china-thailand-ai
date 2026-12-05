import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { NEAR_KM, savedAreaFor, savedCentre, savedStyle, unpack, type SavedAreas } from './offlineAreas'
import { distance, parseOverpass } from './city3d'

const data = JSON.parse(readFileSync('src/data/offline-areas.json', 'utf8')) as SavedAreas

describe('saved demo areas of the offline file (owner, 6 Dec 2026: "in the offline file the 3D map does not work")', () => {
  it('unpacks lines stored as changes of 1e-5 degree', () => {
    expect(unpack([10053930, 1374660, 10, -5, -10, 5])).toEqual([[100.5393, 13.7466], [100.5394, 13.74655], [100.5393, 13.7466]])
    expect(unpack([])).toEqual([])
  })
  it('keeps central Bangkok and Chonburi town, each with roads and agencies that the app can read', () => {
    expect(data.areas.map((a) => a.k)).toEqual(['bkk', 'chonburi'])
    expect(data.source).toMatch(/OpenStreetMap contributors/)
    for (const a of data.areas) {
      expect(a.roads.flat().length).toBeGreaterThan(100)
      const first = unpack(a.roads[0][0] ?? a.roads[2][0])[0]
      expect(distance({ lat: first[1], lng: first[0] }, a.at)).toBeLessThan(a.radius + 3000) // the roads are round the area
      const list = parseOverpass(a.agencies, a.at, 'th')
      expect(list.length).toBeGreaterThan(5)
      expect(list.every((x) => x.dist <= 2500)).toBe(true)
    }
    expect(readFileSync('src/data/offline-areas.json').length).toBeLessThan(600_000) // small enough to sit in the one file
  })
  it('the middle of Bangkok or Chonburi province opens its saved area; far places (Kunming) have none', () => {
    expect(savedAreaFor({ lat: 13.77, lng: 100.6196 }, data.areas)?.k).toBe('bkk') // TH-10 centre
    expect(savedAreaFor({ lat: 13.1992, lng: 101.212 }, data.areas)?.k).toBe('chonburi') // TH-20 centre
    expect(savedAreaFor({ lat: 25.0389, lng: 102.7183 }, data.areas)).toBeNull()
    expect(NEAR_KM).toBe(40)
  })
  it('centres on the place when the saved roads cover it, else on the middle of the area', () => {
    const bkk = data.areas[0]
    const near = { lat: 13.75, lng: 100.54 }
    expect(savedCentre(near, bkk)).toEqual(near)
    expect(savedCentre({ lat: 13.77, lng: 100.6196 }, bkk)).toEqual(bkk.at)
  })
  it('draws with no outside source at all: no tiles, fonts, sprites or links', () => {
    const s = savedStyle(data.areas[0], '© OpenStreetMap contributors')
    const json = JSON.stringify(s)
    expect(json).not.toMatch(/https?:\/\//)
    expect(s).not.toHaveProperty('glyphs')
    expect(s).not.toHaveProperty('sprite')
    expect(Object.values(s.sources).every((x) => x.type === 'geojson' && x.attribution.includes('OpenStreetMap'))).toBe(true)
    expect(s.layers.map((l) => l.id)).toEqual(['sv-bg', 'sv-parks', 'sv-water', 'sv-rivers', 'sv-r2', 'sv-r1', 'sv-r0'])
  })
})
