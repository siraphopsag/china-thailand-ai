// The browser side of the real AI: sends the signed-in person's token to /api/ai (never an AI key — that stays on the server).
// No server (local dev, demo mode) or anything unexpected → { ok: false }, and the page falls back or explains.
import { getClient } from '../auth'
import type { PostInput } from '../domain/match/logic'
import type { AiAnswer, AiCheck, AiLang, AiReason, AiResponse, AiTranslation, AiTriage, AskTurn, ContractForAi, TriageInput, AiContractRead } from './spec'

const REASONS: AiReason[] = ['off', 'signin', 'limit', 'site', 'busy', 'refused', 'bad', 'error']

/** gives up after ms, also while the sign-in is still being read (a stalled token refresh never ended, so the chat translation
 *  could say "translating…" for ever — owner, 6 Dec 2026) */
const within = <T,>(p: Promise<T>, ms: number) => new Promise<T>((ok, no) => { const id = setTimeout(() => no(new Error('timeout')), ms); p.then((v) => { clearTimeout(id); ok(v) }, (e) => { clearTimeout(id); no(e) }) })
async function call<T>(body: Record<string, unknown>, ms = 60_000): Promise<AiResponse<T>> {
  try {
    const { data } = await within((await getClient()).auth.getSession(), 10_000)
    const token = data.session?.access_token
    if (!token) return { ok: false, reason: 'signin' }
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), ms)
    const r = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(body), signal: ctl.signal })
      .finally(() => clearTimeout(timer))
    if (!(r.headers.get('content-type') ?? '').includes('application/json')) return { ok: false, reason: 'off' } // no function here (e.g. local dev)
    const v = (await r.json()) as { ok?: boolean; result?: T; left?: number | null; reason?: string; detail?: unknown }
    const detail = typeof v.detail === 'string' ? v.detail.slice(0, 600) : undefined
    if (v.ok === true && v.result) return { ok: true, result: v.result, left: typeof v.left === 'number' ? v.left : null, detail }
    return { ok: false, reason: REASONS.includes(v.reason as AiReason) ? (v.reason as AiReason) : 'error', detail }
  } catch {
    return { ok: false, reason: 'busy' }
  }
}
export const aiCheck = (post: PostInput, lang: AiLang) => call<AiCheck>({ kind: 'check', lang, post })
export const aiAsk = (question: string, lang: AiLang, history: AskTurn[] = []) => call<AiAnswer>({ kind: 'ask', lang, question, history })
export const aiContract = (contract: ContractForAi, lang: AiLang) => call<AiCheck>({ kind: 'contract', lang, contract })
/** the C.A.L.L. team: the AI's reading of a complaint (fixed fields only, never the worker's words) */
export const aiTriage = (complaint: Omit<TriageInput, 'missing'>, lang: AiLang) => call<AiTriage>({ kind: 'triage', lang, complaint })
/** a chat message: the server gives up after 25 s, so the page stops waiting at 30 s */
export const aiTranslate = (text: string, lang: AiLang) => call<AiTranslation>({ kind: 'translate', lang, text }, 30_000)
/** the C.A.L.L. team: the AI's reading of a reported chat message (same answer as a complaint; the team only) */
/** the reader of a chat message with risk signals the rules did not catch: a plain caution (counted with their questions) */
export const aiChatCheck = (message: string, lang: AiLang) => call<AiTriage>({ kind: 'chatcheck', lang, message })
export const aiChatReport = (message: string, lang: AiLang) => call<AiTriage>({ kind: 'triage', lang, message })
/** read a contract the worker received: photographed pages (data URLs, shrunk first) or its pasted text; counted with post checks */
export const aiContractRead = (contract: { country: 'TH' | 'CN'; pages: string[]; text: string }, lang: AiLang) => call<AiContractRead>({ kind: 'contractread', lang, contract })
