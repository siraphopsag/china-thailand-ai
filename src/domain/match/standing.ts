// An account's standing (owner, 29 Nov 2026: the purple stars of the blueprint; "credit like the stars of a food-delivery app,
// given only by people who worked together"; chosen: stars and warnings kept apart). Pure: no React, no storage.
//  • Stars: the reviews of each case (aftercare.ts), shown as an average only from MIN_REVIEWS on.
//  • Warnings: a match ended by the 3-strike rule, a post cancelled for that, a post removed by the team, a chat message the team
//    confirmed as illegal. WARN_LIMIT of them in WARN_DAYS, an average under LOW_STARS (from MIN_REVIEWS reviews on) or an
//    explanation waiting put the account on the team's list. Nothing is decided by the system: a person decides (PDPA s.37(4)).
//  • Chat messages that may be illegal (passport kept, fees or debt, not letting someone leave, scam work, threats) are marked for
//    the person who receives them, who can report them to the team. The marks are a warning, not a verdict (a worker may ask
//    "will you keep my passport?"): only the team's decision on a report leaves a warning.
import type { MatchState } from './types'
import { ME, MY_EMPLOYER } from './types'

export const MIN_REVIEWS = 3
export const WARN_LIMIT = 3
export const WARN_DAYS = 180
export const LOW_STARS = 2.5
export type WarningKind = 'chat_contact' | 'post_cancelled' | 'post_removed' | 'chat_illegal' | 'false_report'
/** `from`: for a false report, which report it was (SQL 0029 ref_key 'post:' / 'chat:' / 'complaint:'), shown to the team */
export interface Warning { kind: WarningKind; at: string; from?: 'post' | 'chat' | 'complaint' }
export const warningFrom = (refKey: unknown): Warning['from'] => { const k = typeof refKey === 'string' ? refKey.split(':')[0] : ''; return k === 'post' || k === 'chat' || k === 'complaint' ? k : undefined }
export interface Appeal { at: string; body: string; status: 'open' | 'seen' }

/** warnings of the last WARN_DAYS days, newest first */
export const recentWarnings = (ws: Warning[], now: number) =>
  ws.filter((w) => now - Date.parse(w.at) <= WARN_DAYS * 86_400_000).sort((a, b) => b.at.localeCompare(a.at))

/** should the team look at this account? (the reasons, empty = no) */
export function reviewReasons(o: { warnings: number; stars: { n: number; avg: number }[]; appeals: number }): ('warnings' | 'stars' | 'appeal')[] {
  const out: ('warnings' | 'stars' | 'appeal')[] = []
  if (o.warnings >= WARN_LIMIT) out.push('warnings')
  if (o.stars.some((s) => s.n >= MIN_REVIEWS && s.avg < LOW_STARS)) out.push('stars')
  if (o.appeals > 0) out.push('appeal')
  return out
}

/** the local demo: my warnings come from my own state (the database keeps them in account_warnings, SQL 0028) */
export function localWarnings(st: MatchState): Warning[] {
  const mine: Warning[] = []
  for (const a of st.acceptances) {
    if (a.endedFor !== 'contact' || !a.decidedAt) continue
    const post = st.posts.find((p) => p.id === a.postId)
    if ((a.endedBy === 'seeker' && a.seekerId === ME) || (a.endedBy === 'employer' && post?.employerId === MY_EMPLOYER)) mine.push({ kind: 'chat_contact', at: a.decidedAt })
  }
  for (const p of st.posts) if (p.employerId === MY_EMPLOYER && p.cancelledAt) mine.push({ kind: 'post_cancelled', at: p.cancelledAt })
  return mine
}

/* ---------- chat messages that may be illegal ---------- */
export type RiskKind = 'passport' | 'fee' | 'confine' | 'scam' | 'threat'
export const RISK_KINDS: RiskKind[] = ['passport', 'fee', 'confine', 'scam', 'threat']
/** Thai, Chinese and English wordings; each looks for the act, not a single word, to keep false alarms down */
const RISK: Record<RiskKind, RegExp[]> = {
  passport: [
    /(ยึด|เก็บ|ฝาก|ขอ|ส่ง|ให้)\s*(ไว้)?\s*(พาสปอร์ต|หนังสือเดินทาง|บัตรประชาชน|พาส)/i,
    /(扣|收|押|保管|交)\S{0,4}(护照|身份证|证件)/,
    /(护照|身份证|证件)\S{0,6}(交给|上交|保管|扣押|押在|给我)/,
    /(keep|hold|hand over|give me|collect)\s+(your|the|their)?\s*(passport|id card)/i,
  ],
  fee: [
    /(ค่าหัวคิว|ค่านายหน้า|ค่าดำเนินการ|เงินประกัน|ค่ามัดจำ|ค่าวีซ่า|โอนเงิน|จ่ายก่อน|หักเงินเดือน\S{0,8}(หนี้|ใช้คืน))/,
    /(中介费|押金|保证金|手续费|先付|先交钱|转账|欠款|扣工资\S{0,4}还)/,
    /(recruitment fee|placement fee|deposit|pay (first|upfront|in advance)|transfer (the )?money|work off (the|your) debt)/i,
  ],
  confine: [
    /(ห้าม|ไม่ให้|ออกไม่ได้)\S{0,6}(ออกจาก|ออกนอก|กลับบ้าน|ลาออก)/,
    /(不准|不能|不许)\S{0,4}(出门|离开|回国|辞职)/,
    /(not allowed|can'?t|cannot|forbidden) to (leave|go out|quit|go home)/i,
  ],
  scam: [
    /(แก๊งคอล|คอลเซ็นเตอร์หลอก|สแกม|พนันออนไลน์|คาสิโนออนไลน์|หลอกลงทุน|โรแมนซ์สแกม)/,
    /(电诈|诈骗|杀猪盘|网络赌博|博彩|赌场客服)/,
    /(scam|online casino|online gambling|pig.?butchering|crypto investment chat)/i,
  ],
  threat: [
    /(ข่มขู่|ขู่ว่า|ทำร้าย|จะแจ้งตำรวจจับ|ไม่จ่ายเงินเดือน\S{0,6}ถ้า)/,
    /(威胁|打你|不发工资就|让你走不了)/,
    /(threaten|we will hurt|you will be arrested|no salary if you)/i,
  ],
}
/** softer signals (money, documents, staying, debt) the fixed rules may miss in other wordings: such a message the RECEIVER gets is
 *  also read by the AI (owner, 29 Nov 2026: "AI checks the chat"). Ordinary chat without them is never sent to the AI. */
const SIGNALS: RegExp[] = [
  /(เงิน|บาท|โอน|จ่าย|ค่า[ก-๙]+|หนี้|มัดจำ|ประกัน|พาสปอร์ต|หนังสือเดินทาง|บัตร|เอกสาร|ยึด|เก็บไว้|ห้าม|ออกไป|กลับบ้าน|ลาออก|ขู่|บังคับ|ลงทุน|พนัน|คาสิโน)/,
  /(钱|元|转账|付款|费|押|债|护照|证件|身份证|不准|不能离开|回国|辞职|威胁|强迫|投资|赌|博彩)/,
  /(money|pay|fee|deposit|debt|transfer|passport|\bid\b|documents?|not allowed|leave|quit|threat|force|invest|casino|gambl)/i,
]
export const chatSignals = (text: string) => { const t = text.normalize('NFC'); return t.trim().length >= 8 && SIGNALS.some((re) => re.test(t)) }

/** the kinds of risk a message seems to contain (empty = nothing found) */
export function chatRisk(text: string): RiskKind[] {
  const t = text.normalize('NFC')
  return RISK_KINDS.filter((k) => RISK[k].some((re) => re.test(t)))
}
