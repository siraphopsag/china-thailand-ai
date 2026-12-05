// The basic employment contract of the country of work (owner, 29 Nov 2026: "make a basic contract from what the employer put in
// the post and the worker's details — the basic labour contract of that country, with the date, the subject and places to sign").
// Thailand: the points the Labour Protection Act expects an employment agreement to settle; China: the items Article 17 of the Labour
// Contract Law requires. Filled from the post (position, place, start, contract and probation, pay and pay cycle, hours, days off,
// overtime, housing, meals, insurance, work permit) and the contract terms checked on the page (pay, days off, passport, deposit,
// deductions). The worker's name and nationality are filled in; the passport number, the date of birth, the addresses and the
// registration number are left as lines to write by hand (owner's choice: no more personal data is kept). Thai and Chinese side by
// side; the version in the language of the country of work prevails. A starting point, not legal advice.
import { tr, type Lang } from '../../i18n/core'
import type { Benefit, Country, Employment } from './types'
import type { PostExtras } from './postExtras'
import type { ContractTerms } from './contract'

/** the clauses of the basic contract, in order (their numbers are what the checks point to) */
export const BASIC_CLAUSES = ['parties', 'job', 'term', 'pay', 'hours', 'benefits', 'documents', 'deposit', 'deductions', 'end', 'law'] as const
export type BasicClause = (typeof BASIC_CLAUSES)[number]
/** what the contract is made from */
export interface ContractInfo {
  country: Country; province: string; company: string; position: string
  /** the worker's name ('' = a line to write by hand) and nationality (the other country, or as recorded) */
  worker: string; nationality: Country | ''
  startDate: string | null; employment: Employment | null
  benefits: Benefit[]; extras: PostExtras
}
/**
 * What the two sides type into the contract's blanks (owner, 29 Nov 2026: "let us fill the blanks"). The shared part is saved with
 * the contract for both sides; the worker's passport number, date of birth and address stay on the device that typed them (never
 * the database, never the AI) and only appear on that device's screen and print-out.
 */
export interface ContractFill {
  madeAt?: string; signDate?: string; regNo?: string; companyAddress?: string; employerSigner?: string; employerPosition?: string
  witness1?: string; witness2?: string
  /** extra clauses the employer wrote (at most 5) — checked by the rules and the AI like the rest */
  extra?: string[]
  /** device only */
  passport?: string; birth?: string; workerAddress?: string
}
export const PRIVATE_FILL = ['passport', 'birth', 'workerAddress'] as const
export const FILL_MAX = 120, EXTRA_MAX = 5, EXTRA_LEN = 300
/** the part of the fill that may be saved and shared (and read by the AI) */
export const sharedFill = (f: ContractFill): ContractFill => { const o = { ...f }; for (const k of PRIVATE_FILL) delete o[k]; return o }
export interface ContractPaper {
  title: string; subject: string; madeAt: string; date: string
  clauses: { key: BasicClause | 'extra'; h: string; text: string }[]
  signers: { role: 'employer' | 'worker' | 'witness1' | 'witness2'; label: string; name: string; position?: string }[]
  /** "Signed …", "(………)", "Date …" in this language */
  signWord: string; dateWord: string; posWord: string
}
const BLANK = '________________'
/** the blanks a person fills in, in the order they appear in the contract */
export const FILL_KEYS = ['madeAt', 'signDate', 'regNo', 'companyAddress', 'passport', 'birth', 'workerAddress', 'employerSigner', 'employerPosition', 'witness1', 'witness2'] as const
export type FillKey = typeof FILL_KEYS[number]
/** a place-holder for one blank: the screen draws a box to type in at exactly that spot of the contract (owner, 5 Dec 2026:
 *  "put the boxes for names and addresses right in the sample contract, so people see where what they type goes") */
export const mark = (k: FillKey) => `⟦${k}⟧`
export const MARKED = Object.fromEntries(FILL_KEYS.map((k) => [k, mark(k)])) as ContractFill
export const MARK_RE = /⟦(\w+)⟧/
const isMark = (s: string) => /^⟦\w+⟧$/.test(s)
const day = (iso: string | null, lg: Lang) => {
  if (!iso) return '____ / ____ / ______'
  if (isMark(iso)) return iso
  const [y, m, d] = iso.split('-').map(Number)
  return lg === 'zh' ? `${y}年${m}月${d}日` : `${d} ${tr(`bc.month.${m}` as never, undefined, lg)} ${lg === 'th' ? y + 543 : y}`
}
const nm = (s: string, lg: Lang) => (s.startsWith('@') ? tr(s.slice(1) as never, undefined, lg) : s)
const fmt = (n: number) => n.toLocaleString('en-US')

/** the contract in one language */
export function basicContract(i: ContractInfo, terms: ContractTerms, lg: Lang, fill: ContractFill = {}): ContractPaper {
  const t = (k: string, v?: Record<string, string | number>) => tr(k as never, v as never, lg)
  const v = (s: string | undefined) => s?.trim() || BLANK
  const extra = (fill.extra ?? []).map((s) => s.trim()).filter(Boolean).slice(0, EXTRA_MAX)
  const x = i.extras
  const place = [x.area, tr(`prov.${i.province}` as never, undefined, lg), tr(`geo.c.${i.country}` as never, undefined, lg)].filter(Boolean).join(' ')
  const cur = tr(`m.cur.${terms.currency}` as never, undefined, lg)
  const position = nm(i.position, lg), company = nm(i.company, lg)
  const law = t(i.country === 'CN' ? 'c2.lawOf.CN' : 'c2.lawOf.TH')
  // the term: start, length, probation
  const term = [t('bc.term.start', { d: day(i.startDate, lg) }),
    x.contract === undefined ? t('bc.term.blank') : x.contract === 0 ? t('bc.term.open') : t('bc.term.months', { n: x.contract }),
    x.probation === undefined ? '' : x.probation === 0 ? t('bc.term.noProbation') : t('bc.term.probation', { n: x.probation })].filter(Boolean).join(' ')
  // hours and days off
  const hours = [x.hours ? t('bc.hours.range', { a: x.hours.from, b: x.hours.to }) : t('bc.hours.max'), t('bc.hours.days', { n: Math.max(0, 7 - terms.daysOff), off: terms.daysOff }),
    t('bc.hours.holidays'), x.ot === 'none' ? t('bc.hours.noOt') : t('bc.hours.ot')].join(' ')
  // benefits that were promised
  const ben: string[] = []
  if (i.benefits.includes('housing')) ben.push(x.housing === 'paid' ? t('bc.ben.housingPaid', { r: x.room ? t('bc.ben.room', { n: x.room }) : '' }) : t('bc.ben.housingFree', { r: x.room ? t('bc.ben.room', { n: x.room }) : '' }))
  if (i.benefits.includes('meals')) ben.push(x.meals ? t('bc.ben.mealsN', { n: x.meals }) : t('bc.ben.meals'))
  ben.push(t(i.country === 'CN' ? 'bc.ben.insuranceCN' : 'bc.ben.insuranceTH'))
  if (i.benefits.includes('workDocs')) ben.push(t('bc.ben.workDocs'))
  if (x.shuttle) ben.push(t('bc.ben.shuttle'))
  const texts: Record<BasicClause, string> = {
    parties: t('bc.parties', { company, worker: i.worker.trim() || BLANK, nat: i.nationality ? tr(`geo.c.${i.nationality}` as never, undefined, lg) : BLANK,
      reg: v(fill.regNo), caddr: v(fill.companyAddress), pp: v(fill.passport), dob: fill.birth ? day(fill.birth, lg) : BLANK, waddr: v(fill.workerAddress) }),
    job: t('bc.job', { position, place, kind: i.employment ? tr(`m.emp.type.${i.employment}` as never, undefined, lg) : t('bc.kindBlank') }),
    term,
    pay: t('bc.pay', { pay: fmt(terms.pay), cur, cycle: t(`bc.cycle.${x.pay ?? 'monthly'}`) }),
    hours,
    benefits: ben.join(' '),
    documents: tr(terms.keepsPassport ? 'c2.cl.passport.kept' : 'c2.cl.passport.own', undefined, lg),
    deposit: terms.deposit > 0 ? t('bc.deposit.some', { deposit: fmt(terms.deposit), cur }) : t('bc.deposit.none'),
    deductions: terms.deductPct > 0 ? t('bc.deduct.some', { deduct: terms.deductPct }) : t('bc.deduct.none'),
    end: t(i.country === 'CN' ? 'bc.end.CN' : 'bc.end.TH'),
    law: t('bc.law', { law, prevail: tr(i.country === 'CN' ? 'bc.lang.zh' : 'bc.lang.th', undefined, lg) }),
  }
  return {
    title: t('bc.title'), subject: t('bc.subject', { position }), madeAt: t('bc.madeAt', { b: v(fill.madeAt) }), date: fill.signDate ? t('bc.dateFilled', { d: day(fill.signDate, lg) }) : t('bc.date'),
    // the employer's own clauses come before the end of the contract, so the checked clauses keep their numbers
    clauses: BASIC_CLAUSES.flatMap((key) => [...(key === 'end' && extra.length ? [{ key: 'extra' as const, h: t('bc.h.extra'), text: extra.map((x, n) => `(${n + 1}) ${x}`).join(' ') }] : []), { key, h: t(`bc.h.${key}`), text: texts[key] }]),
    signers: [
      { role: 'employer', label: t('bc.sign.employer'), name: fill.employerSigner?.trim() || company, position: fill.employerPosition?.trim() || undefined },
      { role: 'worker', label: t('bc.sign.worker'), name: i.worker.trim() },
      { role: 'witness1', label: t('bc.sign.witness', { n: 1 }), name: fill.witness1?.trim() ?? '' },
      { role: 'witness2', label: t('bc.sign.witness', { n: 2 }), name: fill.witness2?.trim() ?? '' },
    ],
    signWord: t('bc.sign.word'), dateWord: t('bc.sign.date'), posWord: t('bc.sign.pos'),
  }
}
/** the contract as numbered lines (what the screen lists, what the AI reads and what the signatures are bound to) */
export const paperLines = (p: ContractPaper) => [`${p.title} · ${p.subject}`, ...p.clauses.map((c, n) => `${n + 1}. ${c.h}: ${c.text}`)]
