// Thai national ID card (owner, 29 Nov 2026, blueprint items "เลขบัตรประชาชน" and "ถ่ายด้านหน้าบัตรประชาชน"), optional, for Thai
// employers who are private persons and Thai job seekers. Privacy rule from the owner: the full 13-digit number and the card photo
// never leave the device (not to the database, not to the AI, not to this browser's storage). The number is checked in the page,
// the photo is read in memory by domain/photoCheck.ts and dropped; only the last 4 digits, "the photo passed the on-device check"
// and the time are kept. Signed in: the person's own profile row (SQL 0028: thai_id4, thai_id_photo_ok, thai_id_at, which the
// user may update on their own row). Local demo and offline kit: this browser, under LOCAL_KEY.
import { useCallback, useEffect, useState } from 'react'
import { getClient, useAuth } from './auth'
import { useMatch } from './matchData'
import { dbProblem } from './domain/match/remote'
import type { SyncProblem } from './shared'

export interface ThaiIdRecord { last4: string; photoOk: boolean; at: string }
export interface ThaiIdRow { thai_id4: string | null; thai_id_photo_ok: boolean | null; thai_id_at: string | null }
export const LOCAL_KEY = 'call.thaiId.v1'
const EVT = 'call-thai-id', REMOTE_EVT = 'call-thai-id-remote'

/** accepts only a well-formed record (4 digits), so nothing else can sneak in from an old or edited store */
export function cleanThaiIdRecord(v: unknown): ThaiIdRecord | null {
  if (!v || typeof v !== 'object') return null
  const r = v as Partial<ThaiIdRecord>
  return typeof r.last4 === 'string' && /^\d{4}$/.test(r.last4) ? { last4: r.last4, photoOk: r.photoOk === true, at: typeof r.at === 'string' ? r.at : '' } : null
}
/** the profile columns (database) ↔ what the page works with */
export const rowToThaiId = (r: ThaiIdRow | null): ThaiIdRecord | null => (r?.thai_id4 ? cleanThaiIdRecord({ last4: r.thai_id4, photoOk: !!r.thai_id_photo_ok, at: r.thai_id_at ?? '' }) : null)
export const thaiIdToRow = (v: ThaiIdRecord | null): ThaiIdRow => ({ thai_id4: v?.last4 ?? null, thai_id_photo_ok: v ? v.photoOk : false, thai_id_at: v?.at || null })

export function loadLocalThaiId(): ThaiIdRecord | null {
  try { return cleanThaiIdRecord(JSON.parse(localStorage.getItem(LOCAL_KEY) ?? 'null')) } catch { return null }
}
function saveLocalThaiId(v: ThaiIdRecord | null) {
  try { if (v) localStorage.setItem(LOCAL_KEY, JSON.stringify(cleanThaiIdRecord(v))); else localStorage.removeItem(LOCAL_KEY); window.dispatchEvent(new Event(EVT)) } catch { /* storage blocked */ }
}
function useLocalThaiId(): ThaiIdRecord | null {
  const [v, setV] = useState(loadLocalThaiId)
  useEffect(() => { const on = () => setV(loadLocalThaiId()); window.addEventListener(EVT, on); return () => window.removeEventListener(EVT, on) }, [])
  return v
}

const problemOf = (e: unknown): SyncProblem => (dbProblem(e as { message?: string; code?: string }) === 'dbOld' ? 'dbOld' : 'network')
/** the same pattern as useRemoteSeekerRow in shared.ts: read my own profile row, update the three columns, tell the other cards */
function useRemoteThaiIdRow(uid: string | null): { row: ThaiIdRow | null; save: (patch: ThaiIdRow) => Promise<SyncProblem>; problem: SyncProblem } {
  const [row, setRow] = useState<ThaiIdRow | null>(null)
  const [problem, setProblem] = useState<SyncProblem>(null)
  const load = useCallback(async () => {
    if (!uid) return
    try {
      const sb = await getClient()
      const { data, error } = await sb.from('profiles').select('thai_id4, thai_id_photo_ok, thai_id_at').eq('id', uid).maybeSingle()
      if (error) throw error
      setRow((data ?? { thai_id4: null, thai_id_photo_ok: false, thai_id_at: null }) as ThaiIdRow); setProblem(null)
    } catch (e) { setProblem(problemOf(e)) }
  }, [uid])
  useEffect(() => { void load(); const on = () => void load(); window.addEventListener(REMOTE_EVT, on); return () => window.removeEventListener(REMOTE_EVT, on) }, [load])
  const save = useCallback(async (patch: ThaiIdRow): Promise<SyncProblem> => {
    if (!uid) return 'network'
    try { const sb = await getClient(); const { error } = await sb.from('profiles').update(patch).eq('id', uid); if (error) throw error; setProblem(null); window.dispatchEvent(new Event(REMOTE_EVT)); return null }
    catch (e) { const p = problemOf(e); setProblem(p); return p }
  }, [uid])
  return { row, save, problem }
}

/** my Thai ID record and how to change it: my profile in the database when signed in, this device in the local demo */
export function useThaiIdStore(): { v: ThaiIdRecord | null; save: (v: ThaiIdRecord | null) => Promise<SyncProblem>; problem: SyncProblem; loading: boolean } {
  const { mode } = useMatch()
  const { user } = useAuth()
  const remote = mode === 'remote' && !!user
  const local = useLocalThaiId()
  const r = useRemoteThaiIdRow(remote ? user!.id : null)
  if (!remote) return { v: local, save: async (v) => { saveLocalThaiId(v); return null }, problem: null, loading: false }
  return { v: rowToThaiId(r.row), save: (v) => r.save(thaiIdToRow(v)), problem: r.problem, loading: r.row === null && !r.problem }
}
