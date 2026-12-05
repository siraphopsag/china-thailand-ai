import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'

describe('nothing sticks out of its frame on phones (owner, 5 Dec 2026, checked in Safari/WebKit on iPhone 13 and SE)', () => {
  it('the tabs above a panel wrap on phones instead of one tab being cut at the edge', () => {
    const css = readFileSync('src/index.css', 'utf8')
    expect(css).toMatch(/@media \(max-width: 639px\) \{\s*\.tabs-row \{ flex-wrap: wrap; overflow-x: visible \}/)
    expect(css).toMatch(/\.tabs-row > \[role='tab'\] \{ flex: 1 1 auto;[^}]*white-space: normal/)
  })
  it('long SOS phone numbers and their labels stay inside the card at the largest text size', () => {
    const src = readFileSync('src/pages/sos.tsx', 'utf8')
    expect(src).toContain('flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border p-3')
    expect(src).toContain('text-xl sm:text-2xl font-bold tabular-nums min-w-0 max-w-full [overflow-wrap:anywhere]')
    expect(src).not.toContain('text-2xl font-bold tabular-nums shrink-0')
  })
})
