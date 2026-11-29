// The team's to-do list (owner, 29 Nov 2026: "make the admin pages easier"). Before, what the team had to decide was spread over
// four tabs, and complaints and missed check-ins were only visible inside each case. This puts every open item in one list, the
// urgent ones first: a complaint marked urgent, the secret word, an unsafe or passport check-in, a missed check-in; then the rest.
import { checkinStates, jobClosed, teamAlerts, type CheckIn, type Complaint, type TeamAlert } from './aftercare'
import type { Case } from './cases'

export type InboxItem =
  | { kind: 'complaint'; key: string; urgent: boolean; caseId: string; seekerId: string; complaint: Complaint; at: string }
  | { kind: 'alert'; key: string; urgent: boolean; caseId: string; alert: TeamAlert; at: string }
  | { kind: 'postReport'; key: string; urgent: false; postId: string; held: boolean; at: string }
  | { kind: 'verify'; key: string; urgent: false; id: string | null; at: string }
  | { kind: 'account'; key: string; urgent: false; userId: string; at: string }
  | { kind: 'chatReport'; key: string; urgent: false; id: string; at: string }
  | { kind: 'idPhoto'; key: string; urgent: false; userId: string; at: string }
  | { kind: 'evidence'; key: string; urgent: false; caseId: string; id: string; evKind: string; at: string }

/** what a case's aftercare holds that the team acts on */
export interface CaseCare { checkins: CheckIn[]; complaints: Complaint[] }

const URGENT_FLAGS = ['silent', 'unsafe', 'passport']
/** a check-in alert is kept by its case, kind, day and flag, so "seen" hides that one alert only */
export const alertKey = (caseId: string, a: TeamAlert) => `${caseId}:${a.kind}:${a.day}${a.kind === 'flag' ? `:${a.flag}` : ''}`

/** complaints the team must decide (still being checked) and check-in alerts not marked seen, for every case that has arrived */
export function caseItems(cases: Case[], careOf: (c: Case) => CaseCare | undefined, arrivalOf: (c: Case) => string | null, today: string, seen: ReadonlySet<string>): InboxItem[] {
  return cases.flatMap((c): InboxItem[] => {
    const arrival = arrivalOf(c), care = careOf(c)
    if (!arrival || !care) return []
    // still being checked, or urgent and passed on at once but not yet acknowledged by the agency (the team follows it up)
    const complaints = care.complaints.filter((cm) => cm.status === 'checking' || (cm.urgent && cm.status === 'forwarded')).map((cm): InboxItem => ({ kind: 'complaint', key: `cm:${cm.id}`, urgent: cm.urgent, caseId: c.id, seekerId: c.seekerId, complaint: cm, at: cm.at }))
    // a job that ended well raises nothing more (the last check-in is done and no complaint is open)
    const alerts = jobClosed(care.checkins, care.complaints) ? [] : teamAlerts(arrival, care.checkins, today)
      .filter((a) => !seen.has(alertKey(c.id, a)))
      .map((a): InboxItem => ({ kind: 'alert', key: `al:${alertKey(c.id, a)}`, urgent: a.kind === 'missed' || URGENT_FLAGS.includes(a.flag), caseId: c.id, alert: a,
        at: checkinStates(arrival, care.checkins, today).find((s) => s.day === a.day)?.due ?? arrival }))
    return [...complaints, ...alerts]
  })
}

const ORDER: InboxItem['kind'][] = ['complaint', 'alert', 'chatReport', 'postReport', 'evidence', 'account', 'idPhoto', 'verify']
/** urgent first; then by kind (people before posts and paperwork); oldest first within a kind (it has waited longest) */
export function rankItems(items: InboxItem[]): InboxItem[] {
  return [...items].sort((a, b) => Number(b.urgent) - Number(a.urgent) || ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || a.at.localeCompare(b.at))
}

/** per case: open complaints and alerts, for the case list */
export function caseFlags(items: InboxItem[]): Map<string, { complaints: number; alerts: number }> {
  const m = new Map<string, { complaints: number; alerts: number }>()
  for (const x of items) {
    if (x.kind !== 'complaint' && x.kind !== 'alert') continue
    const v = m.get(x.caseId) ?? { complaints: 0, alerts: 0 }
    if (x.kind === 'complaint') v.complaints++; else v.alerts++
    m.set(x.caseId, v)
  }
  return m
}
