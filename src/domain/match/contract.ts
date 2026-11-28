// Contract check (v2 model, owner Nov 2026: "middle system"). Before anyone signs, the draft employment contract is compared with
// the job post and with fixed legal rules: the pay must match what was advertised and must not be below the legal minimum, the
// employer may not keep the worker's passport or take a deposit, there must be a weekly day off, and deductions are limited.
// Each finding names the law of the country of work. RULES ONLY — the AI check (api/ai.ts, kind 'contract') adds wording issues on
// top when it is available; without it (offline demo, signed out) these rules still run. Not legal advice: a lawyer reviews real
// contracts. Pure: no React, no storage.
import type { Country, Currency, Post } from './types'
import { minMonthlyWage } from './minwage'
import { BASIC_CLAUSES } from './basicContract'

/** the clauses a basic contract fixes; every number is per month unless stated */
export interface ContractTerms {
  /** monthly pay written in the contract */
  pay: number
  currency: Currency
  /** working days off per week (the law requires at least one) */
  daysOff: number
  /** the employer keeps the worker's passport or identity card "for safe keeping" */
  keepsPassport: boolean
  /** a deposit or guarantee money the worker must pay (0 = none) */
  deposit: number
  /** share of the monthly pay the employer may deduct for housing, food, fines or "debts" (percent) */
  deductPct: number
}
export type ContractFlag = 'payMissing' | 'payBelowPost' | 'belowMinWage' | 'passportKept' | 'deposit' | 'noWeeklyDayOff' | 'heavyDeductions'
  // in the employer's own extra clauses (owner, 29 Nov 2026): the usual ways a bad contract hides a trap
  | 'extraPassport' | 'extraDeposit' | 'extraFines' | 'extraNoQuit' | 'extraDebt' | 'extraConfine' | 'extraContact'
export interface ContractFinding {
  flag: ContractFlag
  severity: 'high' | 'medium'
  /** which clause of the draft it is about (1-based, see CLAUSES) */
  clause: number
  /** message keys of the laws of the country of work (locales: c2.law.*) */
  laws: string[]
  vars?: Record<string, string | number>
}
/** the clause order of the draft contract (shown numbered on the page) */
// the basic employment contract's clauses (owner, 29 Nov 2026: a full contract of the country of work, basicContract.ts)
export const CLAUSES = BASIC_CLAUSES
const clauseNo = (k: (typeof CLAUSES)[number]) => CLAUSES.indexOf(k) + 1

/** the most a contract may deduct in a month before it is flagged (Thai Labour Protection Act s.76 caps deductions; one fifth) */
export const MAX_DEDUCT_PCT = 20

/** the laws behind each flag, by country of work. Only provisions checked on 21 Nov 2026 are named (see the plan's legal list). */
const LAWS: Record<ContractFlag, Record<Country, string[]>> = {
  payMissing: { CN: ['c2.law.cnMinWage'], TH: ['c2.law.thMinWage'] },
  payBelowPost: { CN: ['c2.law.cnLcl8'], TH: ['c2.law.postTerms'] },
  belowMinWage: { CN: ['c2.law.cnMinWage'], TH: ['c2.law.thMinWage'] },
  passportKept: { CN: ['c2.law.cnLcl9'], TH: ['c2.law.thTip'] },
  deposit: { CN: ['c2.law.cnLcl9'], TH: ['c2.law.thLpa10'] },
  noWeeklyDayOff: { CN: ['c2.law.cnLabour38'], TH: ['c2.law.thLpa28'] },
  heavyDeductions: { CN: ['c2.law.cnWagePay'], TH: ['c2.law.thLpa76'] },
  extraPassport: { CN: ['c2.law.cnLcl9'], TH: ['c2.law.thTip'] },
  extraDeposit: { CN: ['c2.law.cnLcl9'], TH: ['c2.law.thLpa10'] },
  extraFines: { CN: ['c2.law.cnWagePay'], TH: ['c2.law.thLpa76'] },
  extraNoQuit: { CN: [], TH: ['c2.law.thTip'] },
  extraDebt: { CN: [], TH: ['c2.law.thTip'] },
  extraConfine: { CN: [], TH: ['c2.law.thTip'] },
  extraContact: { CN: [], TH: [] },
}
/**
 * Words that mark a trap in a clause the employer wrote, in Thai, Chinese and English: keeping the passport, a deposit, fines,
 * no right to leave the job, a debt to pay back, not being allowed out, contact details. A plain rule, so it works without the AI.
 */
const EXTRA_RULES: [ContractFlag, RegExp][] = [
  ['extraPassport', /(ยึด|เก็บ|ฝาก|扣押|扣留|保管|代管|keep|hold|retain).{0,20}(พาสปอร์ต|หนังสือเดินทาง|บัตรประชาชน|护照|身份证|passport|id card)|(พาสปอร์ต|หนังสือเดินทาง|护照|passport).{0,20}(ไว้ที่นายจ้าง|นายจ้างเก็บ|由甲方|by the employer)/i],
  ['extraDeposit', /เงินประกัน|มัดจำ|ค้ำประกัน|押金|保证金|担保金|deposit|\bbond\b/i],
  ['extraFines', /ค่าปรับ|ปรับเงิน|ถูกปรับ|罚款|罚金|扣钱|\bfine[sd]?\b|penalt/i],
  ['extraNoQuit', /ห้ามลาออก|ลาออกไม่ได้|ไม่อนุญาตให้ลาออก|ไม่สามารถลาออก|不得辞职|不能辞职|禁止辞职|不得离职|(cannot|can't|may not|must not)\s+(resign|quit|leave the job)/i],
  ['extraDebt', /หนี้|ค่านายหน้า|ค่าหัว|ใช้คืน|ชดใช้|债|中介费|偿还|赔偿培训|\bdebt\b|recruitment fee|pay back|repay/i],
  ['extraConfine', /ห้ามออกจาก|ห้ามออกนอก|ออกนอก.{0,10}ไม่ได้|不得离开|禁止外出|不准外出|不得外出|(not|never)\s+(be\s+)?(allowed\s+)?to\s+leave\s+the\s+(premises|dormitory|factory|site)/i],
]
/** the problems of the employer's extra clauses, pointing at their clause (just before the end of the contract) */
export function checkExtra(extra: string[], country: Country, contact: (s: string) => boolean): ContractFinding[] {
  const at = BASIC_CLAUSES.indexOf('end') + 1
  const out: ContractFinding[] = []
  const seen = new Set<ContractFlag>()
  extra.forEach((x, n) => {
    for (const [flag, re] of EXTRA_RULES) if (re.test(x) && !seen.has(flag)) { seen.add(flag); out.push({ flag, severity: 'high', clause: at, laws: LAWS[flag][country], vars: { n: n + 1 } }) }
    if ((contact(x) || /[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(x)) && !seen.has('extraContact')) { seen.add('extraContact'); out.push({ flag: 'extraContact', severity: 'high', clause: at, laws: [], vars: { n: n + 1 } }) }
  })
  return out
}

/** the contract exactly as the post promised it (the starting point of every draft) */
export function draftFromPost(post: Pick<Post, 'salary'> & { country: Country }): ContractTerms {
  const currency = post.salary?.currency ?? (post.country === 'CN' ? 'CNY' : 'THB')
  return { pay: post.salary?.min ?? 0, currency, daysOff: 1, keepsPassport: false, deposit: 0, deductPct: 0 }
}
/** the training sample shown on the slides: the same post, but the contract pays less, keeps the passport, takes a deposit, gives
 *  no day off and deducts heavily — every rule fires once */
export function riskyDraft(post: Pick<Post, 'salary'> & { country: Country }): ContractTerms {
  const d = draftFromPost(post)
  return { ...d, pay: Math.round((d.pay || 6000) * 2 / 3), keepsPassport: true, deposit: 2000, daysOff: 0, deductPct: 35 }
}

/**
 * Compare a draft with its post and the law of the country of work. `province` picks the minimum wage; a salary in another
 * currency than the country's is not compared with the minimum (the post says what it means, the page shows a note).
 */
export function checkContract(terms: ContractTerms, post: Pick<Post, 'salary' | 'country' | 'province'>): ContractFinding[] {
  const out: ContractFinding[] = []
  const add = (flag: ContractFlag, severity: ContractFinding['severity'], clause: number, vars?: ContractFinding['vars']) =>
    out.push({ flag, severity, clause, laws: LAWS[flag][post.country], vars })
  const promised = post.salary && post.salary.currency === terms.currency ? post.salary.min : null
  // no pay written in (the post did not state one): a contract cannot be signed at 0 (found with the AI check, 29 Nov 2026)
  if (terms.pay <= 0) add('payMissing', 'high', clauseNo('pay'), { cur: terms.currency })
  if (promised !== null && terms.pay < promised) add('payBelowPost', 'high', clauseNo('pay'), { pay: terms.pay, promised, cur: terms.currency })
  const min = minMonthlyWage(post.country, post.province)
  const local = (post.country === 'CN' ? 'CNY' : 'THB') === terms.currency
  if (min && local && terms.pay > 0 && terms.pay < min.monthly) add('belowMinWage', 'high', clauseNo('pay'), { pay: terms.pay, min: min.monthly, cur: terms.currency })
  if (terms.keepsPassport) add('passportKept', 'high', clauseNo('documents'))
  if (terms.deposit > 0) add('deposit', 'high', clauseNo('deposit'), { amount: terms.deposit, cur: terms.currency })
  if (terms.daysOff < 1) add('noWeeklyDayOff', 'high', clauseNo('hours'))
  if (terms.deductPct > MAX_DEDUCT_PCT) add('heavyDeductions', 'medium', clauseNo('deductions'), { pct: terms.deductPct, max: MAX_DEDUCT_PCT })
  return out
}

/** sanity limits for the page's inputs (a draft outside them is not checked) */
export function termsProblem(t: ContractTerms): 'pay' | 'daysOff' | 'deposit' | 'deduct' | null {
  if (!Number.isInteger(t.pay) || t.pay < 0 || t.pay > 10_000_000) return 'pay'
  if (!Number.isInteger(t.daysOff) || t.daysOff < 0 || t.daysOff > 7) return 'daysOff'
  if (!Number.isInteger(t.deposit) || t.deposit < 0 || t.deposit > 10_000_000) return 'deposit'
  if (!Number.isInteger(t.deductPct) || t.deductPct < 0 || t.deductPct > 100) return 'deduct'
  return null
}
