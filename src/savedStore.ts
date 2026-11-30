// Saved posts, like saving a post on Instagram (owner, 1 Dec 2026: "save a post so you need not scroll for it again; kept in the
// account's profile; nobody else can see it — private"). Signed in with the database: the table of SQL 0035 (each person reads and
// writes only their own rows). Until that SQL has been run, in the local demo, and offline: this browser, per account.
// One list is shared by every bookmark on the screen (a board of 24 cards asks the database once, not 24 times).
import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { getClient, useAuth } from './auth'
import { useMatch } from './matchData'
import { isUuid, type SyncProblem } from './shared'

const keyOf = (uid: string | undefined) => `call.saved.v1.${uid ?? 'local'}`
export interface Saved { postId: string; at: string }
const readLocal = (k: string): Saved[] => { try { const v = JSON.parse(localStorage.getItem(k) ?? '[]'); return Array.isArray(v) ? v.filter((x) => typeof x?.postId === 'string') : [] } catch { return [] } }
const writeLocal = (k: string, v: Saved[]) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* storage blocked */ } }
const problemOf = (e: unknown): SyncProblem => (/PGRST202|PGRST205|42883|42P01|does not exist|schema cache/i.test(`${(e as { code?: string })?.code ?? ''} ${(e as Error)?.message ?? ''}`) ? 'dbOld' : 'network')

/** newest first; at most 500 kept */
export function toggleSaved(list: Saved[], postId: string, at: string): Saved[] {
  return list.some((x) => x.postId === postId) ? list.filter((x) => x.postId !== postId) : [{ postId, at }, ...list].slice(0, 500)
}

// the shared state: one per account key
type Snap = { key: string; remote: boolean; list: Saved[]; problem: SyncProblem; loading: boolean }
let snap: Snap = { key: '', remote: false, list: [], problem: null, loading: false }
const subs = new Set<() => void>()
const set = (p: Partial<Snap>) => { snap = { ...snap, ...p }; subs.forEach((f) => f()) }
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }

function load(key: string, remote: boolean, uid: string | undefined) {
  if (snap.key === key && snap.remote === remote && (snap.loading || snap.list.length || snap.problem !== null || !remote)) return
  if (!remote) { set({ key, remote, list: readLocal(key), problem: null, loading: false }); return }
  set({ key, remote, list: readLocal(key), problem: null, loading: true })
  void getClient().then(async (sb) => {
    const { data, error } = await sb.from('saved_posts').select('post_id, created_at').eq('user_id', uid!).order('created_at', { ascending: false }).limit(500)
    if (snap.key !== key) return
    if (error) { set({ problem: problemOf(error), loading: false }); return }
    set({ list: ((data ?? []) as { post_id: string; created_at: string }[]).map((x) => ({ postId: x.post_id, at: new Date(x.created_at).toISOString() })), problem: null, loading: false })
  }).catch(() => { if (snap.key === key) set({ problem: 'network', loading: false }) })
}

/** my saved posts and a switch for one post */
export function useSaved() {
  const { mode } = useMatch()
  const { user } = useAuth()
  const remote = mode === 'remote' && isUuid(user?.id)
  const key = keyOf(user?.id)
  useEffect(() => { load(key, remote, user?.id) }, [key, remote, user?.id])
  const s = useSyncExternalStore(subscribe, () => snap, () => snap)
  const list = s.key === key ? s.list : readLocal(key)
  const isSaved = useCallback((id: string) => list.some((x) => x.postId === id), [list])
  const toggle = useCallback(async (postId: string) => {
    const before = snap.list, on = !before.some((x) => x.postId === postId)
    const next = toggleSaved(before, postId, new Date().toISOString())
    set({ list: next })
    if (!remote || snap.problem === 'dbOld') { writeLocal(key, next); return on }
    try {
      const sb = await getClient()
      const { error } = on ? await sb.from('saved_posts').insert({ user_id: user!.id, post_id: postId }) : await sb.from('saved_posts').delete().eq('user_id', user!.id).eq('post_id', postId)
      if (error) throw error
    } catch (e) {
      const p = problemOf(e); set({ problem: p })
      if (p === 'dbOld') writeLocal(key, next) // the table is not there yet: keep it on this device
      else set({ list: before })
    }
    return on
  }, [remote, key, user])
  return { list, isSaved, toggle, problem: s.key === key ? s.problem : null }
}
