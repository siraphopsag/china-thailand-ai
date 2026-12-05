import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'

describe('chat translation never waits for ever (owner, 6 Dec 2026: "it loads long and seems never to end")', () => {
  it('the server gives a chat translation 25 s in all and 10 s per model; other AI work keeps its time', () => {
    const s = readFileSync('api/ai.ts', 'utf8')
    expect(s).toContain('const QUICK = { total: 25_000, each: 10_000, least: 4_000 }, SLOW = { total: 50_000, each: 30_000, least: 8_000 }')
    expect(s).toContain("await gemini(geminiKey, system, content, pages, kind === 'translate' ? QUICK : SLOW)")
    expect(s).toContain('Math.min(budget, time.each)')
  })
  it('the page stops waiting at 30 s, also when reading the sign-in stalls', () => {
    const c = readFileSync('src/ai/client.ts', 'utf8')
    expect(c).toContain('await within((await getClient()).auth.getSession(), 10_000)')
    expect(c).toContain("call<AiTranslation>({ kind: 'translate', lang, text }, 30_000)")
  })
  it('says why it is slow after 8 s, and a failed try can be tried again', () => {
    const c = readFileSync('src/pages/chat.tsx', 'utf8')
    expect(c).toContain('setTimeout(() => setSlow(true), 8000)')
    expect(c).toContain("{slow && <> · {t('ch.txSlow')}</>}")
    expect(c).toContain("t('ch.txAgain')")
  })
})
