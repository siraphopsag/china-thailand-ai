// Proof of progress on a case (owner, 29 Nov 2026): certificates, results, tickets and photos the employer can see; personal papers
// the employer never opens; the team accepts each one and the case item is ticked.
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { LanguageProvider } from './i18n'
import { tr } from './i18n/core'
import { ThemeProvider } from './theme'
import { MatchProvider } from './matchData'
import { AuthProvider } from './auth'
import { seedState } from './domain/match/seed'
import type { Case } from './domain/match/cases'
import { EV_KINDS, SHARED_KINDS, STEP_OF, tickFor } from './evidenceStore'
import { rankItems, type InboxItem } from './domain/match/inbox'
import { evidence31 } from './locales/evidence31'
import { ProgressProof } from './pages/caseEvidence'

const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const T = (k: string) => esc(tr(k as never, undefined, 'th'))
const NOW = Date.parse('2026-11-29T08:00:00.000Z')
function html(node: ReactNode): string {
  const g = globalThis as { document?: unknown }
  const had = 'document' in g, prev = g.document
  g.document = { documentElement: { getAttribute: () => null, setAttribute: () => {}, lang: 'th' } }
  try { return renderToStaticMarkup(<ThemeProvider><LanguageProvider><AuthProvider enabled={false}><MatchProvider initial={seedState(NOW)}>{node}</MatchProvider></AuthProvider></LanguageProvider></ThemeProvider>) }
  finally { if (had) g.document = prev; else delete g.document }
}
const kase = { id: 'case-1', seekerId: 'me', accId: 'a', postId: 'p', steps: { submitted: 'x' }, docs: { passport: true }, tests: {}, permit: {}, trainings: [], departureDate: null, note: '', dates: {}, createdAt: 'x' } as unknown as Case

describe('what the employer may open', () => {
  it('results, certificates, tickets and progress photos; never the passport, health check, contract, permit or visa', () => {
    expect([...SHARED_KINDS].sort()).toEqual(['language', 'photo', 'skill', 'ticket', 'training'])
    const sql = src('../supabase/migrations/0033_case_evidence.sql')
    expect(sql).toContain("shared boolean generated always as (kind in ('language', 'skill', 'training', 'ticket', 'photo')) stored")
    expect(sql).toContain('where e.path = name and e.shared and c.employer_id = auth.uid()')
    expect(sql).toContain("values ('case-evidence', 'case-evidence', false,")
    expect(sql).toContain("revoke insert, update, delete on public.case_evidence from authenticated")
    expect(sql).toContain("if not public.is_admin() then raise exception 'not_admin'")
    // the employer is never sent a link to a private file
    expect(src('./evidenceStore.ts')).toContain('const mayOpen = (r: { shared: boolean }) => user?.id === c.seekerId || isAdmin || r.shared')
  })
  it('every kind belongs to a step of the case, and passing one ticks the matching item if it is not ticked yet', () => {
    for (const k of EV_KINDS) expect(STEP_OF[k], k).toBeTruthy()
    expect(tickFor('passport', kase)).toBeNull() // already ticked
    expect(tickFor('health', kase)).toEqual({ kind: 'doc', key: 'health' })
    expect(tickFor('language', kase)).toEqual({ kind: 'test', key: 'language' })
    expect(tickFor('visa', kase)).toEqual({ kind: 'permit', key: 'visa' })
    expect(tickFor('photo', kase)).toBeNull()
  })
  it('photos are shrunk (no place or time inside) before they leave the device; deleting the account empties the folder first', () => {
    expect(src('./evidenceStore.ts')).toContain("try { blob = await shrink(file, 'gallery') } catch { return 'type' }")
    expect(src('./auth.tsx')).toContain('if (user && !(await removeMyEvidence(sb, user.id))) return false')
  })
  it('on my own case the worker is "me" in the page: the folder uses my account id (found on Preview); demo accounts play the team (0034)', () => {
    expect(src('./evidenceStore.ts')).toContain("const seeker = c.seekerId === ME ? user?.id ?? '' : c.seekerId")
    const sql = src('../supabase/migrations/0034_case_evidence_demo.sql')
    expect(sql).toContain('select public.is_demo_user() and exists (select 1 from public.cases c where c.id = p_case and (c.seeker_id = auth.uid() or c.employer_id = auth.uid()))')
    expect(sql).not.toContain('case evidence: read') // what the employer may open is unchanged
  })
})

describe('on the case page and the team’s list', () => {
  it('the worker and the team can add proof; the employer only follows', () => {
    const worker = html(<ProgressProof c={kase} isSeeker team={false} />)
    expect(worker).toContain(T('ev.h')); expect(worker).toContain(T('ev.d.seeker')); expect(worker).toContain(T('ev.add')); expect(worker).toContain(T('ev.demo'))
    const employer = html(<ProgressProof c={kase} isSeeker={false} team={false} />)
    expect(employer).toContain(T('ev.d.employer')); expect(employer).not.toContain(T('ev.add'))
    expect(html(<ProgressProof c={kase} isSeeker={false} team />)).toContain(T('ev.d.team'))
    expect(src('./pages/case.tsx')).toContain('<ProgressProof c={c} isSeeker={isSeeker} team={!!agency} tick={agency ? act : undefined} />')
  })
  it('proof waiting for the team is on its to-do list, after reported chats and posts', () => {
    const items: InboxItem[] = [
      { kind: 'verify', key: 'v', urgent: false, id: 'v', at: '' },
      { kind: 'evidence', key: 'e', urgent: false, caseId: 'c', id: 'e', evKind: 'training', at: '2026-11-29' },
      { kind: 'postReport', key: 'p', urgent: false, postId: 'p', held: false, at: '' },
    ]
    expect(rankItems(items).map((x) => x.key)).toEqual(['p', 'e', 'v'])
    expect(src('./pages/adminInbox.tsx')).toContain("if (x.kind === 'evidence') return shell(t('ad.k.evidence')")
  })
  it('every new message has Thai, Chinese and English in the right scripts', () => {
    for (const [k, [th, zh, en]] of Object.entries(evidence31)) {
      expect(th, k).toMatch(/[฀-๿]/); expect(zh, k).toMatch(/[一-鿿]/); expect(en, k).toMatch(/[A-Za-z]/)
      expect(en, k).not.toMatch(/[฀-๿一-鿿]/)
    }
  })
})
