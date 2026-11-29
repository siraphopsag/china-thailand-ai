// The letter the C.A.L.L. team sends to an agency when it passes a complaint on (blueprint, end system: "the system reports it to
// the agency for you"; 29 Nov 2026 the status "forwarded" was all there was). No server sends anything: the team copies or saves the
// letter, sends it through the agency's own channel, then presses "Pass to the agency". The letter is in the agency's language
// (Thai in Thailand, Chinese in China) and carries no name or contact of the worker: those go only with the worker's consent
// (PDPA s.19/24, PIPL art. 13/23). Pure: the translator is passed in.
import { AGENCIES, EVIDENCE } from './reportPack'
import type { Complaint } from './aftercare'
import { mapLinkOf } from './aftercare'

type Lang = 'th' | 'zh' | 'en'
type T = (key: string, vars?: Record<string, string | number>, lang?: Lang) => string

/** each agency's own hotline (numbers from src/data/helplines.ts, checked on official pages 22 Nov 2026) */
export const AGENCY_LINE: Record<string, string> = {
  thLabourProtection: '1546', thEmployment: '1694', thPolice: '191', thAntiTrafficking: '1300',
  cnLabourInspection: '12333', cnPolice: '110',
}
/** each agency's own official channel (checked 29 Nov 2026): labour.go.th and 1546 (thailand.go.th), doe.go.th and 1694, the police's
 *  only online channel thaipoliceonline.go.th (online and fraud cases only; others at the station), 1300 by phone only, China's
 *  labour inspection 12333 and mohrss.gov.cn, the Chinese police 110 by phone. Nothing is sent by the system: the team opens them. */
export const AGENCY_CHANNEL: Record<string, { web?: string; webNote?: 'onlineOnly' }> = {
  thLabourProtection: { web: 'https://www.labour.go.th' },
  thEmployment: { web: 'https://www.doe.go.th' },
  thPolice: { web: 'https://www.thaipoliceonline.go.th', webNote: 'onlineOnly' },
  thAntiTrafficking: {},
  cnLabourInspection: { web: 'https://www.mohrss.gov.cn' },
  cnPolice: {},
}
/** the language the agency reads */
export const letterLang = (c: Pick<Complaint, 'country'>): Lang => (c.country === 'CN' ? 'zh' : 'th')
/** a short reference the agency can quote back to the team (no personal data in it) */
export const letterRef = (c: Pick<Complaint, 'id' | 'at'>) => `CALL-${c.at.slice(0, 10).replace(/-/g, '')}-${c.id.replace(/[^A-Za-z0-9]/g, '').slice(-6).toUpperCase()}`

/** the letter as plain text, in the agency's language; `day` formats a date in that language */
export function agencyLetter(c: Complaint, t: T, day: (iso: string) => string, agency = c.agency): string {
  const L = letterLang(c)
  const tt = (k: string, v?: Record<string, string | number>) => t(k, v, L)
  const lines = [
    tt('lt.title'), '',
    tt('lt.to', { agency: tt(`rp.ag.${agency}`), province: tt(`prov.${c.province}`) }),
    tt('lt.from'),
    tt('lt.date', { d: day(new Date().toISOString()) }),
    tt('lt.ref', { ref: letterRef(c) }),
  ]
  if (c.urgent) lines.push('', tt('lt.urgent'))
  lines.push('', tt('lt.body'))
  if (c.noEvidence) lines.push(tt('lt.noEvidence'))
  lines.push('',
    `${tt('lt.problem')}: ${tt(`rp.p.${c.problem}`)}`,
    `${tt('lt.when')}: ${day(c.at)}`,
    `${tt('lt.where')}: ${tt(`prov.${c.province}`)}`)
  if (c.loc) lines.push(`${tt('lt.loc')}: ${c.loc.lat}, ${c.loc.lng} (${mapLinkOf(c.loc, c.country)})`)
  const have = EVIDENCE[c.problem].filter((e) => c.evidence.includes(e))
  lines.push('', `${tt('lt.evidence')}:`, ...(have.length ? have.map((e) => `- ${tt(`rp.ev.${e}`)}`) : [`- ${tt('lt.evidence.none')}`]))
  if (c.note.trim()) lines.push('', `${tt('lt.note')}:`, c.note.trim())
  lines.push('', tt('lt.score', { n: c.score }), '', tt('lt.contact'))
  const line = AGENCY_LINE[agency]
  if (line) lines.push(tt('lt.line', { n: line }))
  lines.push('', tt('lt.sign'))
  return lines.join('\n')
}

/** the agencies for this complaint (the first is the one it was filed to) */
export const letterAgencies = (c: Pick<Complaint, 'problem' | 'country' | 'agency'>) => [...new Set([c.agency, ...AGENCIES[c.problem][c.country]])]
