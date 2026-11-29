// An account's standing (owner, 29 Nov 2026): my warnings and explanations, chat messages reported to the team, and the team's
// list of accounts to look at. Signed in: the tables and functions of SQL 0028 (each person reads only their own; the team reads
// all); in the local demo and the offline kit: this browser.
import { useCallback, useEffect, useState } from 'react'
import { getClient, useAuth } from './auth'
import { useMatch } from './matchData'
import { hasContact } from './domain/contact'
import { isUuid, type SyncProblem } from './shared'
import { localWarnings, warningFrom, type Appeal, type RiskKind, type Warning, type WarningKind } from './domain/match/standing'

const APPEALS = 'call.standing.appeals.v1'
const REPORTS = 'call.chatReports.v1'
const EVT = 'call-standing'
const read = <T,>(k: string, d: T): T => { try { const v = JSON.parse(localStorage.getItem(k) ?? 'null'); return v ?? d } catch { return d } }
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); window.dispatchEvent(new Event(EVT)) } catch { /* storage blocked */ } }
const problemOf = (e: unknown): SyncProblem => (/PGRST202|PGRST205|42883|42P01|does not exist|schema cache/i.test(`${(e as { code?: string })?.code ?? ''} ${(e as Error)?.message ?? ''}`) ? 'dbOld' : 'network')
const KINDS: WarningKind[] = ['chat_contact', 'post_cancelled', 'post_removed', 'chat_illegal', 'false_report']

export type AppealResult = 'ok' | 'short' | 'contact' | 'many' | 'network'
/** what a person may send: 10–500 characters, no phone, e-mail or link */
export function appealProblem(body: string): AppealResult | null {
  const s = body.trim()
  if (s.length < 10 || s.length > 500) return 'short'
  if (/[^\s@]+@[^\s@]+/.test(s) || hasContact(s)) return 'contact'
  return null
}

/** my warnings, my explanations and whether the account is suspended */
export function useStanding() {
  const { mode, st } = useMatch()
  const { user } = useAuth()
  const remote = mode === 'remote' && isUuid(user?.id)
  const [ws, setWs] = useState<Warning[]>([])
  const [appeals, setAppeals] = useState<Appeal[]>([])
  const [suspended, setSuspended] = useState(false)
  const [problem, setProblem] = useState<SyncProblem>(null)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!remote) {
      const load = () => { setWs(localWarnings(st)); setAppeals(read<Appeal[]>(APPEALS, [])) }
      load(); window.addEventListener(EVT, load); return () => window.removeEventListener(EVT, load)
    }
    let alive = true
    void getClient().then(async (sb) => {
      const [w, a, p] = await Promise.all([
        sb.from('account_warnings').select('kind, at').eq('user_id', user!.id).order('at', { ascending: false }).limit(50),
        sb.from('standing_appeals').select('body, status, at').eq('user_id', user!.id).order('at', { ascending: false }).limit(20),
        sb.from('profiles').select('suspended').eq('id', user!.id).maybeSingle(),
      ])
      if (!alive) return
      if (w.error || a.error) { setProblem(problemOf(w.error ?? a.error)); return }
      setWs(((w.data ?? []) as { kind: string; at: string }[]).filter((x) => KINDS.includes(x.kind as WarningKind)).map((x) => ({ kind: x.kind as WarningKind, at: new Date(x.at).toISOString() })))
      setAppeals(((a.data ?? []) as { body: string; status: string; at: string }[]).map((x) => ({ body: x.body, status: x.status === 'seen' ? 'seen' : 'open', at: new Date(x.at).toISOString() })))
      setSuspended(!!(p.data as { suspended?: boolean } | null)?.suspended); setProblem(null)
    }).catch(() => alive && setProblem('network'))
    return () => { alive = false }
  }, [remote, user, st, tick])
  const sendAppeal = useCallback(async (body: string): Promise<AppealResult> => {
    const bad = appealProblem(body); if (bad) return bad
    if (appeals.filter((a) => a.status === 'open').length >= 3) return 'many'
    if (!remote) { write(APPEALS, [{ body: body.trim(), status: 'open', at: new Date().toISOString() }, ...read<Appeal[]>(APPEALS, [])]); return 'ok' }
    try {
      const sb = await getClient(); const { error } = await sb.rpc('standing_appeal', { p_body: body.trim() })
      if (error) return /contact/.test(error.message) ? 'contact' : /too_many/.test(error.message) ? 'many' : 'network'
      setTick((n) => n + 1); return 'ok'
    } catch { return 'network' }
  }, [appeals, remote])
  return { warnings: ws, appeals, suspended, problem, sendAppeal, remote }
}

/* ---------- chat messages reported to the team ---------- */
export interface LocalReport { id: string; accId: string; messageId: string; body: string; kinds: RiskKind[] | ['other']; at: string; status: 'open' | 'dismissed' | 'upheld' | 'false' }
/** the messages I reported in one chat, and a way to report one */
export function useChatReports(accId: string, remote: boolean) {
  const [done, setDone] = useState<Set<string>>(() => new Set(read<LocalReport[]>(REPORTS, []).filter((r) => r.accId === accId).map((r) => r.messageId)))
  const report = useCallback(async (messageId: string, body: string, kinds: string[]): Promise<boolean> => {
    if (remote && isUuid(messageId)) {
      try { const sb = await getClient(); const { error } = await sb.rpc('chat_report', { p_msg: messageId, p_kinds: kinds.length ? kinds : ['other'] }); if (error) return false } catch { return false }
    } else {
      const all = read<LocalReport[]>(REPORTS, [])
      if (!all.some((r) => r.messageId === messageId)) write(REPORTS, [{ id: `r-${Date.now()}`, accId, messageId, body, kinds: (kinds.length ? kinds : ['other']) as LocalReport['kinds'], at: new Date().toISOString(), status: 'open' }, ...all].slice(0, 200))
    }
    setDone((s) => new Set([...s, messageId])); return true
  }, [accId, remote])
  return { done, report }
}

/* ---------- the team ---------- */
/** the team marks one report as made on purpose to harm: one warning for the reporter (SQL 0029). Never for a report that is only
 *  unproven: real victims must not be afraid to report. */
export type FalseKind = 'post' | 'chat' | 'complaint'
export async function reportFalse(kind: FalseKind, id: string, user?: string): Promise<boolean> {
  try { const sb = await getClient(); const { error } = await sb.rpc('report_false', { p_kind: kind, p_id: id, p_user: user ?? null }); return !error } catch { return false }
}
export interface CheckRow { userId: string; name: string; role: string | null; warnings: number; eAvg: number | null; eN: number; wAvg: number | null; wN: number; appeals: number; suspended: boolean
  /** what the person wrote to the team (open explanations) and why the warnings were given: the team reads them before deciding */
  appealTexts?: { body: string; at: string }[]; warningList?: Warning[] }
export interface ReportRow { id: string; body: string; kinds: string[]; at: string }
/** the team's list (signed in as an administrator) — the local demo: my own account and the reports made in this browser */
export function useTeamStanding(enabled: boolean) {
  const { mode } = useMatch()
  const remote = mode === 'remote'
  const [rows, setRows] = useState<CheckRow[]>([])
  const [reports, setReports] = useState<ReportRow[]>([])
  const [problem, setProblem] = useState<SyncProblem>(null)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!enabled) return
    if (!remote) {
      const load = () => setReports(read<LocalReport[]>(REPORTS, []).filter((r) => r.status === 'open').map((r) => ({ id: r.id, body: r.body, kinds: r.kinds, at: r.at })))
      load(); window.addEventListener(EVT, load); return () => window.removeEventListener(EVT, load)
    }
    let alive = true
    void getClient().then(async (sb) => {
      const [a, r] = await Promise.all([sb.rpc('accounts_to_check'), sb.from('chat_reports').select('id, body, kinds, at').eq('status', 'open').order('at', { ascending: false }).limit(100)])
      if (!alive) return
      if (a.error || r.error) { setProblem(problemOf(a.error ?? r.error)); return }
      const list = (a.data ?? []) as Record<string, unknown>[]
      const ids = list.map((x) => String(x.user_id)).filter(isUuid)
      // the team reads the explanations and the reasons for the warnings (both readable by administrators, 0028)
      const [ap, wr] = ids.length ? await Promise.all([
        sb.from('standing_appeals').select('user_id, body, at').in('user_id', ids).eq('status', 'open').order('at', { ascending: false }).limit(200),
        sb.from('account_warnings').select('user_id, kind, at, ref_key').in('user_id', ids).order('at', { ascending: false }).limit(500),
      ]) : [{ data: [] }, { data: [] }]
      if (!alive) return
      const apBy = new Map<string, { body: string; at: string }[]>(), wBy = new Map<string, Warning[]>()
      for (const x of (ap.data ?? []) as { user_id: string; body: string; at: string }[]) apBy.set(x.user_id, [...(apBy.get(x.user_id) ?? []), { body: x.body, at: new Date(x.at).toISOString() }])
      for (const x of (wr.data ?? []) as { user_id: string; kind: string; at: string; ref_key?: string | null }[]) if (KINDS.includes(x.kind as WarningKind)) wBy.set(x.user_id, [...(wBy.get(x.user_id) ?? []), { kind: x.kind as WarningKind, at: new Date(x.at).toISOString(), from: warningFrom(x.ref_key) }])
      setRows(list.map((x) => ({ userId: String(x.user_id), name: String(x.name ?? ''), role: (x.user_type as string | null) ?? null, warnings: Number(x.warnings ?? 0),
        eAvg: x.e_avg == null ? null : Number(x.e_avg), eN: Number(x.e_n ?? 0), wAvg: x.w_avg == null ? null : Number(x.w_avg), wN: Number(x.w_n ?? 0), appeals: Number(x.appeals ?? 0), suspended: x.suspended === true,
        appealTexts: apBy.get(String(x.user_id)) ?? [], warningList: wBy.get(String(x.user_id)) ?? [] })))
      setReports(((r.data ?? []) as { id: string; body: string; kinds: string[]; at: string }[]).map((x) => ({ id: x.id, body: x.body, kinds: x.kinds ?? [], at: new Date(x.at).toISOString() })))
      setProblem(null)
    }).catch(() => alive && setProblem('network'))
    return () => { alive = false }
  }, [enabled, remote, tick])
  const decideReport = useCallback(async (id: string, upheld: boolean) => {
    if (!remote) { write(REPORTS, read<LocalReport[]>(REPORTS, []).map((r) => (r.id === id ? { ...r, status: upheld ? 'upheld' : 'dismissed' } : r))); return true }
    try { const sb = await getClient(); const { error } = await sb.rpc('chat_report_decide', { p_id: id, p_upheld: upheld }); setTick((n) => n + 1); return !error } catch { return false }
  }, [remote])
  const decideAccount = useCallback(async (userId: string, suspend: boolean | null) => {
    if (!remote) return false
    try { const sb = await getClient(); const { error } = await sb.rpc('standing_decide', { p_user: userId, p_suspend: suspend }); setTick((n) => n + 1); return !error } catch { return false }
  }, [remote])
  const markFalse = useCallback(async (id: string) => {
    if (!remote) { write(REPORTS, read<LocalReport[]>(REPORTS, []).map((r) => (r.id === id ? { ...r, status: 'false' as const } : r))); return true }
    const ok = await reportFalse('chat', id); setTick((n) => n + 1); return ok
  }, [remote])
  return { rows, reports, problem, decideReport, decideAccount, markFalse, remote }
}
