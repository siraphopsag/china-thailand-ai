// The contract check for people who know nothing about law (owner, 29 Nov 2026). What the AI read from a contract the worker
// received becomes the terms the fixed rules check (contract.ts); what it could not find is asked about; the answer is one of three
// traffic lights; every problem gets a short message to the employer in the worker's language and the employer's.
import type { AiContractRead, ReadConcern } from '../../ai/spec'
import { draftFromPost, type ContractFinding, type ContractTerms } from './contract'
import type { Country, Post } from './types'

/** where the contract on screen came from */
export type ContractSource = 'photo' | 'text' | 'draft' | 'manual' | 'sample'
export const SOURCES: ContractSource[] = ['photo', 'text', 'draft', 'manual', 'sample']
/** what the contract did not say and should be asked about */
export type Unknown = 'daysOff'
/** what is kept with the contract about the reading (no photo, no personal data: the AI is told to hide them and numbers are masked) */
export interface ReadNote { summary: string; concerns: ReadConcern[]; unknown: Unknown[]; demo?: boolean }

export function termsFromRead(r: AiContractRead, post: Pick<Post, 'salary'> & { country: Country }): { terms: ContractTerms; unknown: Unknown[] } {
  const d = draftFromPost(post)
  return {
    terms: { pay: r.pay ?? 0, currency: r.currency ?? d.currency, daysOff: r.daysOff ?? 1, keepsPassport: r.keepsPassport, deposit: r.deposit ?? 0, deductPct: r.deductPct ?? 0 },
    unknown: r.daysOff === null ? ['daysOff'] : [],
  }
}

export type Light = 'stop' | 'ask' | 'ok'
/** red: something must be fixed first (a high finding); amber: things to ask; green: sign */
export function lightOf(findings: ContractFinding[], note: ReadNote | null | undefined): { light: Light; n: number } {
  const high = findings.filter((f) => f.severity === 'high').length
  if (high) return { light: 'stop', n: high }
  const asks = findings.length + (note?.concerns.length ?? 0) + (note?.unknown.length ?? 0)
  return asks ? { light: 'ask', n: asks } : { light: 'ok', n: 0 }
}

/** the employer writes in the language of the country of work; the worker comes from the other country */
export const employerLang = (country: Country) => (country === 'CN' ? 'zh' : 'th') as 'th' | 'zh'
/** a message to the employer: the reader's own language first, then the employer's (once if they are the same) */
export const messageLangs = (lang: 'th' | 'zh' | 'en', country: Country): Array<'th' | 'zh' | 'en'> => [...new Set([lang, employerLang(country)])]

/** which line of the comparison a finding is about */
export const ROW_OF: Partial<Record<ContractFinding['flag'], Row>> = { payMissing: 'pay', payBelowPost: 'pay', belowMinWage: 'pay', noWeeklyDayOff: 'daysOff', deposit: 'deposit', heavyDeductions: 'deduct', passportKept: 'passport' }
export type Row = 'pay' | 'daysOff' | 'deposit' | 'deduct' | 'passport'
export const ROWS: Row[] = ['pay', 'daysOff', 'deposit', 'deduct', 'passport']

/** the sample reading of the local demo and the offline kit (nothing is sent anywhere) */
export function demoRead(post: Pick<Post, 'salary'> & { country: Country }, t: (k: string, l: 'th' | 'zh') => string, own: string): AiContractRead {
  const d = draftFromPost(post)
  return { isContract: true, pay: Math.round((d.pay || 6000) * 5 / 6), currency: d.currency, daysOff: null, deposit: 3000, deductPct: 10, keepsPassport: true,
    concerns: [{ quote: t('c3.demo.quote', 'th'), plain: own, askTh: t('c3.demo.ask', 'th'), askZh: t('c3.demo.ask', 'zh') }], summary: '' }
}
