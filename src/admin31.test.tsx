// The back office made easier (owner, 29 Nov 2026): one to-do list, urgent first; complaints and missed check-ins come out of the
// cases into the list; four tabs plus the demo tools.
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { tr } from './i18n/core'
import { alertKey, caseFlags, caseItems, rankItems, type CaseCare, type InboxItem } from './domain/match/inbox'
import { fileComplaint, type CheckIn } from './domain/match/aftercare'
import type { Case } from './domain/match/cases'
import { admin31 } from './locales/admin31'

const src = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')
const kase = (id: string): Case => ({ id, seekerId: 'w-' + id, postId: 'p', accId: 'a', steps: {} } as unknown as Case)
const arrival = () => '2026-11-20'
const complaint = (id: string, urgent: boolean) => ({ ...fileComplaint({ id, caseId: 'c1', problem: urgent ? 'passport' : 'unpaid', country: 'TH', province: 'TH-10', note: 'x', evidence: [], at: `2026-11-2${urgent ? 2 : 1}T00:00:00.000Z`, hasCase: true, arrived: true, flags: [] }), urgent })
const checkin = (day: 1 | 3 | 7, extra: Partial<CheckIn> = {}): CheckIn => ({ day, at: '2026-11-20T10:00:00.000Z', paid: 'yes', passport: 'me', hours: 'ok', safe: 'yes', note: '', ...extra })

describe('the to-do list', () => {
  it('takes the complaints still being checked and the check-in alerts out of each case; a seen alert stays hidden', () => {
    const care: CaseCare = { checkins: [checkin(1)], complaints: [complaint('cm-a', false), { ...complaint('cm-b', false), status: 'forwarded' }] }
    const items = caseItems([kase('c1'), kase('c2')], (c) => (c.id === 'c1' ? care : undefined), arrival, '2026-11-29', new Set())
    expect(items.filter((x) => x.kind === 'complaint').map((x) => x.key)).toEqual(['cm:cm-a'])
    // an urgent complaint is passed on at once; it stays on the list (urgent) until the agency has acknowledged it
    const urgent = fileComplaint({ id: 'u', caseId: 'c1', problem: 'forced', country: 'TH', province: 'TH-10', note: '', evidence: [], at: '2026-11-22T00:00:00.000Z', hasCase: true, arrived: true, flags: [] })
    expect(urgent.status).toBe('forwarded')
    const u = caseItems([kase('c1')], () => ({ checkins: [], complaints: [urgent, { ...urgent, id: 'v', status: 'acknowledged' }] }), arrival, '2026-11-20', new Set())
    expect(u.map((x) => [x.key, x.urgent])).toEqual([['cm:u', true]])
    const missed = items.filter((x) => x.kind === 'alert')
    expect(missed.length).toBeGreaterThan(0); expect(missed.every((x) => x.urgent)).toBe(true)
    const first = missed[0] as Extract<InboxItem, { kind: 'alert' }>
    const again = caseItems([kase('c1')], () => care, arrival, '2026-11-29', new Set([alertKey('c1', first.alert)]))
    expect(again.find((x) => x.key === first.key)).toBeUndefined()
  })
  it('a case not arrived yet raises nothing', () => {
    expect(caseItems([kase('c1')], () => ({ checkins: [], complaints: [complaint('x', true)] }), () => null, '2026-11-29', new Set())).toEqual([])
  })
  it('urgent first, then people before posts and paperwork, oldest first', () => {
    const items: InboxItem[] = [
      { kind: 'verify', key: 'v', urgent: false, id: 'v1', at: '2026-11-01' },
      { kind: 'postReport', key: 'p', urgent: false, postId: 'p', held: false, at: '' },
      { kind: 'complaint', key: 'c2', urgent: false, caseId: 'c', seekerId: 's', complaint: complaint('c2', false), at: '2026-11-21' },
      { kind: 'complaint', key: 'c1', urgent: true, caseId: 'c', seekerId: 's', complaint: complaint('c1', true), at: '2026-11-22' },
      { kind: 'chatReport', key: 'ch', urgent: false, id: 'r', at: '2026-11-25' },
    ]
    expect(rankItems(items).map((x) => x.key)).toEqual(['c1', 'c2', 'ch', 'p', 'v'])
    expect(caseFlags(items).get('c')).toEqual({ complaints: 2, alerts: 0 })
  })
})

describe('the back office page', () => {
  it('four tabs plus the demo tools, the to-do list first; old tabs folded in', () => {
    const m = src('./pages/match.tsx')
    expect(m).toContain("type AdminTab = 'todo' | 'cases' | 'posts' | 'accounts' | 'tools'")
    expect(m).toContain("const [tab, setTab] = useState<AdminTab>('todo')")
    expect(m).toContain('const count: Record<AdminTab, number> = { todo: inbox.items.length,')
    expect(m).toContain("{tab === 'accounts' && <div className=\"fit:overflow-y-auto fit:pr-1\"><TeamStanding /></div>}")
    expect(m).toContain('<SimTools />'); expect(m).toContain('<ClockControls />')
    expect(m).toContain("t('ad.caseFlags', {") // complaints and alerts on each case in the list
  })
  it('complaints are decided on the card (a warning first for a false one); alerts can be marked seen on this device', () => {
    const x = src('./pages/adminInbox.tsx')
    expect(x).toContain('<ComplaintCard cm={x.complaint} viewer="team" onAct={(a) => void act(a as ComplaintAction)} />')
    expect(x).toContain("if (a.kind === 'markFalse' && mode === 'remote' && !(await reportFalse('complaint', cm.id, x.seekerId)))")
    expect(x).toContain("const SEEN = 'call.team.seen.v1'")
    // shared by the team once SQL 0032 has run (only administrators read and add; nobody changes or removes a row)
    expect(x).toContain("sb.from('team_seen').upsert({ key }, { onConflict: 'key', ignoreDuplicates: true })")
    const sql = src('../supabase/migrations/0032_team_seen.sql')
    expect(sql).toContain('using (public.is_admin())'); expect(sql).toContain('with check (public.is_admin() and by = auth.uid())'); expect(sql).toContain('revoke update, delete on public.team_seen from authenticated')
    expect(src('./aftercareStore.ts')).toContain("sb.from('aftercare').select('seeker_id, case_key, data')")
  })
  it('every new message has Thai, Chinese and English in the right scripts', () => {
    for (const [k, [th, zh, en]] of Object.entries(admin31)) {
      expect(th, k).toMatch(/[฀-๿]/); expect(zh, k).toMatch(/[一-鿿]/); expect(en, k).toMatch(/[A-Za-z]/)
      expect(en, k).not.toMatch(/[฀-๿一-鿿]/)
    }
    expect(tr('ad.tab.todo' as never, undefined, 'th')).toBe('งานที่ต้องทำ')
  })
})
