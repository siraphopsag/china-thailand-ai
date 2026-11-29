// A message prepared on another page (29 Nov 2026: "ask the employer to fix it" on the contract check) waits in the chat's typing
// box; the person reads it and presses send. Kept for this tab only (sessionStorage), one at a time.
import { MAX_TEXT } from './domain/match/chat'

const KEY = 'call.chat.draft'
export function setChatDraft(acc: string, text: string): void {
  try { sessionStorage.setItem(KEY, JSON.stringify({ acc, text: text.slice(0, MAX_TEXT) })) } catch { /* storage blocked: the person copies it instead */ }
}
export function peekChatDraft(acc: string): string {
  try { const v: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? 'null'); const r = v as { acc?: unknown; text?: unknown } | null
    return r && r.acc === acc && typeof r.text === 'string' ? r.text.slice(0, MAX_TEXT) : '' } catch { return '' }
}
export function clearChatDraft(): void { try { sessionStorage.removeItem(KEY) } catch { /* ignore */ } }
