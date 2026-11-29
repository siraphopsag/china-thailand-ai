// Proof of progress on a case (owner, 29 Nov 2026: "training certificates or photos of the progress, so the employer can see, and
// the worker can follow too"). Signed in, files go to the private bucket case-evidence (SQL 0033) in the worker's folder and a row
// says what each one is; the employer opens only results, certificates, tickets and progress photos. The local demo and the offline
// kit keep them in this browser (photos as small pictures; a PDF by its name only).
import { useCallback, useEffect, useState } from 'react'
import { getClient, useAuth } from './auth'
import { useMatch } from './matchData'
import { isUuid, type SyncProblem } from './shared'
import { shrink } from './mediaStore'
import type { Case, CaseAction } from './domain/match/cases'
import { ME } from './domain/match/types'

export const EV_BUCKET = 'case-evidence'
export const EV_KINDS = ['passport', 'health', 'contract', 'language', 'skill', 'training', 'workPermit', 'visa', 'ticket', 'photo'] as const
export type EvKind = (typeof EV_KINDS)[number]
/** what the employer may open (the same list as SQL 0033's generated column) */
export const SHARED_KINDS: readonly EvKind[] = ['language', 'skill', 'training', 'ticket', 'photo']
/** the step of the case each kind belongs to ('any' = a progress photo, at any step) */
export const STEP_OF: Record<EvKind, 'documents' | 'tests' | 'training' | 'permit' | 'departure' | 'any'> = {
  passport: 'documents', health: 'documents', contract: 'documents', language: 'tests', skill: 'tests', training: 'training', workPermit: 'permit', visa: 'permit', ticket: 'departure', photo: 'any',
}
/** when the team checks one, the matching item of the case is ticked too (if it is not yet) */
export function tickFor(kind: EvKind, c: Pick<Case, 'docs' | 'tests' | 'permit'>): CaseAction | null {
  if ((kind === 'passport' || kind === 'health' || kind === 'contract') && !c.docs[kind]) return { kind: 'doc', key: kind }
  if ((kind === 'language' || kind === 'skill') && !c.tests[kind]) return { kind: 'test', key: kind }
  if ((kind === 'workPermit' || kind === 'visa') && !c.permit[kind]) return { kind: 'permit', key: kind }
  return null
}
export type EvStatus = 'pending' | 'ok' | 'rejected'
export interface Evidence { id: string; caseId: string; kind: EvKind; mime: string; note: string; shared: boolean; byWorker: boolean; at: string; status: EvStatus; reason: string; url: string | null; name?: string }
export const MAX_PDF = 5 * 1024 * 1024
export const MAX_NOTE = 200
export type AddProblem = 'type' | 'size' | 'many' | 'network' | 'dbOld' | 'signin'

const LOCAL = 'call.evidence.v1'
const EVT = 'call-evidence'
const LOCAL_MAX = 8 // per case in the browser (pictures take room)
const readLocal = (): Record<string, Evidence[]> => { try { const v: unknown = JSON.parse(localStorage.getItem(LOCAL) ?? '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, Evidence[]>) : {} } catch { return {} } }
const writeLocal = (all: Record<string, Evidence[]>) => { localStorage.setItem(LOCAL, JSON.stringify(all)); window.dispatchEvent(new Event(EVT)) }
const problemOf = (e: unknown): SyncProblem => (/PGRST20[25]|42P01|42883|does not exist|schema cache|bucket not found/i.test(`${(e as { code?: string })?.code ?? ''} ${(e as Error)?.message ?? ''}`) ? 'dbOld' : 'network')
const toDataUrl = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(r.error); r.readAsDataURL(b) })
const isKind = (k: unknown): k is EvKind => EV_KINDS.includes(k as EvKind)

/** every piece of evidence still waiting for the team, for its to-do list (administrators; the local demo: this browser) */
export function usePendingEvidence(enabled: boolean): { caseId: string; id: string; kind: EvKind; at: string }[] {
  const { mode } = useMatch()
  const remote = mode === 'remote'
  const [rows, setRows] = useState<{ caseId: string; id: string; kind: EvKind; at: string }[]>(() => (remote ? [] : localPending()))
  useEffect(() => {
    if (!enabled) return
    if (!remote) { const load = () => setRows(localPending()); load(); window.addEventListener(EVT, load); return () => window.removeEventListener(EVT, load) }
    let alive = true
    void getClient().then(async (sb) => {
      const { data, error } = await sb.from('case_evidence').select('id, case_id, kind, at').eq('status', 'pending').order('at').limit(200)
      if (alive && !error) setRows(((data ?? []) as { id: string; case_id: string; kind: string; at: string }[]).filter((r) => isKind(r.kind)).map((r) => ({ caseId: r.case_id, id: r.id, kind: r.kind as EvKind, at: new Date(r.at).toISOString() })))
    }).catch(() => undefined)
    return () => { alive = false }
  }, [enabled, remote])
  return rows
}
const localPending = () => Object.values(readLocal()).flat().filter((e) => e.status === 'pending').map((e) => ({ caseId: e.caseId, id: e.id, kind: e.kind, at: e.at }))

/** one case's evidence: the list, and how to add, check and delete (who may do what is enforced by SQL 0033 on the live site) */
export function useEvidence(c: Pick<Case, 'id' | 'seekerId'>, enabled: boolean) {
  const { mode, now } = useMatch()
  const { user, isAdmin } = useAuth()
  // on my own case the worker is "me" in the page's data: the folder and the checks need my account id (found testing, 29 Nov 2026)
  const seeker = c.seekerId === ME ? user?.id ?? '' : c.seekerId
  const remote = mode === 'remote' && isUuid(c.id) && isUuid(seeker)
  const [list, setList] = useState<Evidence[]>(() => (remote ? [] : readLocal()[c.id] ?? []))
  const [problem, setProblem] = useState<SyncProblem>(null)
  const [loaded, setLoaded] = useState(!remote)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!enabled) return
    if (!remote) { const load = () => setList(readLocal()[c.id] ?? []); load(); window.addEventListener(EVT, load); return () => window.removeEventListener(EVT, load) }
    let alive = true
    void getClient().then(async (sb) => {
      const { data, error } = await sb.from('case_evidence').select('id, case_id, kind, path, mime, note, shared, by, at, status, reason').eq('case_id', c.id).order('at', { ascending: false }).limit(40)
      if (!alive) return
      if (error) { setProblem(problemOf(error)); setLoaded(true); return }
      const rows = ((data ?? []) as { id: string; case_id: string; kind: string; path: string; mime: string; note: string; shared: boolean; by: string | null; at: string; status: EvStatus; reason: string }[]).filter((r) => isKind(r.kind))
      // links only for the files this person may open (the worker and the team: all; the employer: shared ones)
      const mayOpen = (r: { shared: boolean }) => user?.id === seeker || isAdmin || r.shared
      const open = rows.filter(mayOpen)
      const signed = open.length ? await sb.storage.from(EV_BUCKET).createSignedUrls(open.map((r) => r.path), 600) : { data: [] }
      if (!alive) return
      const urlOf = new Map(open.map((r, i) => [r.id, signed.data?.[i]?.signedUrl ?? null]))
      setList(rows.map((r) => ({ id: r.id, caseId: r.case_id, kind: r.kind as EvKind, mime: r.mime, note: r.note, shared: r.shared, byWorker: r.by === seeker, at: new Date(r.at).toISOString(), status: r.status, reason: r.reason, url: urlOf.get(r.id) ?? null })))
      setProblem(null); setLoaded(true)
    }).catch(() => { if (alive) { setProblem('network'); setLoaded(true) } })
    return () => { alive = false }
  }, [enabled, remote, c.id, seeker, user?.id, isAdmin, tick])

  const add = useCallback(async (kind: EvKind, file: File, note: string, byWorker: boolean): Promise<AddProblem | null> => {
    const pdf = file.type === 'application/pdf'
    if (!pdf && !/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type)) return 'type'
    if (pdf && file.size > MAX_PDF) return 'size'
    if (file.size > 15 * 1024 * 1024) return 'size'
    const at = new Date(now).toISOString()
    let blob: Blob = file
    if (!pdf) { try { blob = await shrink(file, 'gallery') } catch { return 'type' } } // smaller, and without where and when it was taken
    const clean = note.trim().slice(0, MAX_NOTE)
    if (!remote) {
      const all = readLocal(), mine = all[c.id] ?? []
      if (mine.length >= LOCAL_MAX) return 'many'
      const url = pdf ? null : await toDataUrl(blob)
      all[c.id] = [{ id: `ev-${Date.now()}`, caseId: c.id, kind, mime: blob.type, note: clean, shared: SHARED_KINDS.includes(kind), byWorker, at, status: 'pending', reason: '', url, name: file.name.slice(0, 80) }, ...mine]
      try { writeLocal(all) } catch { return 'size' }
      return null
    }
    try {
      const sb = await getClient()
      const ext = pdf ? 'pdf' : blob.type === 'image/webp' ? 'webp' : 'jpg'
      const path = `${seeker}/${c.id}/${crypto.randomUUID()}.${ext}`
      const up = await sb.storage.from(EV_BUCKET).upload(path, blob, { contentType: blob.type, upsert: false })
      if (up.error) return problemOf(up.error) === 'dbOld' ? 'dbOld' : 'network'
      const { error } = await sb.rpc('case_evidence_add', { p_case: c.id, p_kind: kind, p_path: path, p_mime: blob.type, p_note: clean })
      if (error) { await sb.storage.from(EV_BUCKET).remove([path]); return /too_many/.test(error.message) ? 'many' : problemOf(error) === 'dbOld' ? 'dbOld' : 'network' }
      setTick((n) => n + 1); return null
    } catch { return 'network' }
  }, [remote, c.id, seeker, now])

  const decide = useCallback(async (id: string, ok: boolean, reason: string) => {
    if (!remote) {
      const all = readLocal(); all[c.id] = (all[c.id] ?? []).map((e) => (e.id === id ? { ...e, status: ok ? 'ok' : 'rejected', reason: ok ? '' : reason.slice(0, 200) } : e)); writeLocal(all); return true
    }
    try { const sb = await getClient(); const { error } = await sb.rpc('case_evidence_decide', { p_id: id, p_ok: ok, p_reason: reason.slice(0, 200) }); setTick((n) => n + 1); return !error } catch { return false }
  }, [remote, c.id])

  const remove = useCallback(async (id: string) => {
    if (!remote) { const all = readLocal(); all[c.id] = (all[c.id] ?? []).filter((e) => e.id !== id); writeLocal(all); return true }
    try {
      const sb = await getClient()
      const { data, error } = await sb.rpc('case_evidence_delete', { p_id: id })
      if (error) return false
      if (typeof data === 'string') await sb.storage.from(EV_BUCKET).remove([data])
      setTick((n) => n + 1); return true
    } catch { return false }
  }, [remote, c.id])
  return { list, problem, loaded, remote, add, decide, remove }
}
