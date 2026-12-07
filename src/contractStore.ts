// What the middle system remembers per case on this device (v2 model, owner Nov 2026): the contract terms being worked on, the
// identity record and passport lines, the partner review and the signatures. In the local demo and the offline kit it is kept in
// the browser (localStorage 'call.contract.v1'), read back item by item, and cleared with "start again"; signed in, the contract
// page keeps the same record in the database for both sides of the case (shared.ts, SQL 0014).
import type { ContractTerms } from './domain/match/contract'
import type { IdRecord } from './domain/match/mrz'
import { cleanSignature, type Review, type SignState } from './domain/match/sign'
import { EXTRA_LEN, EXTRA_MAX, FILL_MAX, type ContractFill } from './domain/match/basicContract'
import { SOURCES, type ContractSource, type ReadNote } from './domain/match/contractRead'

export interface ContractSave {
  terms?: ContractTerms
  checked?: boolean
  record?: IdRecord
  mrz?: string
  review?: Review
  sign?: SignState
  /** the blanks both sides see (owner, 29 Nov 2026) — never the passport number, the date of birth or the worker's address */
  fill?: ContractFill
  /** the AI's verdict on one text of the contract (its fingerprint); a high risk locks signing until the text changes */
  ai?: { hash: string; verdict: 'ok' | 'review' | 'high_risk'; at: string }
  /** where the contract came from (29 Nov 2026) and what the AI read from it (never the photo) */
  source?: ContractSource
  read?: ReadNote
  /** shared with the other side instead of the passport lines (owner, 7 Dec 2026): the name and nationality the contract prints and
   *  the result of the check made on the device that holds the passport. The lines themselves (record, mrz) stay on that device. */
  id?: SharedId | null
}
export interface SharedId { name: string; nat: string; status: 'done' | 'warn' | null; at: string }
const KEY = 'call.contract.v1'
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function readAll(): Record<string, ContractSave> {
  try { const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return isObj(v) ? (v as Record<string, ContractSave>) : {} } catch { return {} }
}
export const loadContract = (id: string): ContractSave => cleanContract(readAll()[id])
/** only well-formed parts are kept (what this device stored, or what the database returned) */
export function cleanContract(v: unknown): ContractSave {
  if (!isObj(v)) return {}
  const out: ContractSave = {}
  if (isObj(v.terms) && typeof v.terms.pay === 'number' && typeof v.terms.daysOff === 'number') out.terms = v.terms as unknown as ContractTerms
  if (typeof v.checked === 'boolean') out.checked = v.checked
  if (isObj(v.record) && typeof v.record.surname === 'string') out.record = v.record as unknown as IdRecord
  if (typeof v.mrz === 'string' && v.mrz.length <= 120) out.mrz = v.mrz
  if (isObj(v.review) && typeof v.review.status === 'string' && Array.isArray(v.review.notes)) out.review = v.review as unknown as Review
  if (isObj(v.sign) && typeof v.sign.hash === 'string' && (v.sign.mode === 'online' || v.sign.mode === 'paper')) {
    const w = cleanSignature(v.sign.worker), e = cleanSignature(v.sign.employer), p = v.sign.paper as SignState['paper']
    out.sign = { hash: v.sign.hash, mode: v.sign.mode, ...(w ? { worker: w } : {}), ...(e ? { employer: e } : {}),
      ...(isObj(p) && typeof p.name === 'string' && typeof p.at === 'string' ? { paper: { name: p.name.slice(0, 120), size: Number(p.size) || 0, at: p.at } } : {}) } as SignState
  }
  if (isObj(v.fill)) {
    const f = v.fill, s = (x: unknown) => (typeof x === 'string' ? x.slice(0, FILL_MAX) : undefined)
    const fill: ContractFill = {}
    for (const k of ['madeAt', 'signDate', 'regNo', 'companyAddress', 'employerSigner', 'employerPosition', 'witness1', 'witness2'] as const) { const x = s(f[k]); if (x !== undefined) fill[k] = x }
    if (fill.signDate && !/^\d{4}-\d{2}-\d{2}$/.test(fill.signDate)) delete fill.signDate
    if (Array.isArray(f.extra)) fill.extra = f.extra.filter((x): x is string => typeof x === 'string').slice(0, EXTRA_MAX).map((x) => x.slice(0, EXTRA_LEN))
    out.fill = fill
  }
  if (isObj(v.ai) && typeof v.ai.hash === 'string' && ['ok', 'review', 'high_risk'].includes(v.ai.verdict as string) && typeof v.ai.at === 'string') out.ai = { hash: v.ai.hash, verdict: v.ai.verdict as 'ok', at: v.ai.at }
  if (isObj(v.id) && typeof v.id.name === 'string' && typeof v.id.nat === 'string' && typeof v.id.at === 'string')
    out.id = { name: v.id.name.slice(0, 80), nat: /^[A-Z]{3}$/.test(v.id.nat) ? v.id.nat : '', status: v.id.status === 'done' || v.id.status === 'warn' ? v.id.status : null, at: v.id.at.slice(0, 40) }
  if (SOURCES.includes(v.source as ContractSource)) out.source = v.source as ContractSource
  if (isObj(v.read)) {
    const r = v.read, s = (x: unknown, n: number) => (typeof x === 'string' ? x.slice(0, n) : '')
    const concerns = (Array.isArray(r.concerns) ? r.concerns : []).filter(isObj).slice(0, 5).map((c) => ({ quote: s(c.quote, 200), plain: s(c.plain, 240), askTh: s(c.askTh, 200), askZh: s(c.askZh, 200) })).filter((c) => c.plain)
    out.read = { summary: s(r.summary, 400), concerns, unknown: Array.isArray(r.unknown) && r.unknown.includes('daysOff') ? ['daysOff'] : [], ...(r.demo === true ? { demo: true } : {}) }
  }
  return out
}

/* the private blanks: on this device only (localStorage 'call.contract.private.v1'), per case */
const PKEY = 'call.contract.private.v1'
export type PrivateFill = Pick<ContractFill, 'passport' | 'birth' | 'workerAddress'>
export function loadPrivate(id: string): PrivateFill {
  try { const all: unknown = JSON.parse(localStorage.getItem(PKEY) ?? '{}'); const v = isObj(all) ? all[id] : null; if (!isObj(v)) return {}
    const s = (x: unknown) => (typeof x === 'string' ? x.slice(0, FILL_MAX) : undefined)
    return { passport: s(v.passport), birth: s(v.birth), workerAddress: s(v.workerAddress) } } catch { return {} }
}
export function savePrivate(id: string, p: PrivateFill): void {
  try { const raw: unknown = JSON.parse(localStorage.getItem(PKEY) ?? '{}'); const all = isObj(raw) ? raw : {}; all[id] = p; localStorage.setItem(PKEY, JSON.stringify(all)) } catch { /* storage blocked */ }
}
export function saveContract(id: string, patch: Partial<ContractSave>): void {
  try { const all = readAll(); all[id] = { ...(isObj(all[id]) ? all[id] : {}), ...patch }; localStorage.setItem(KEY, JSON.stringify(all)) } catch { /* storage full or blocked: the page still works for this visit */ }
}
export function clearContract(id: string): void {
  try { const all = readAll(); delete all[id]; localStorage.setItem(KEY, JSON.stringify(all)) } catch { /* ignore */ }
  savePrivate(id, {})
}
