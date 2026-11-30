// Saved posts, like saving a post on Instagram (owner, 1 Dec 2026: "save a post so you need not scroll for it again; kept in the
// account's profile; nobody else can see it — private"). Signed in with the database: the table of SQL 0035 (each person reads and
// writes only their own rows). Until that SQL has been run, in the local demo, and offline: this browser, per account.
import { useCallback, useEffect, useState } from 'react'
import { getClient, useAuth } from './auth'
import { useMatch } from './matchData'
import { isUuid, type SyncProblem } from './shared'

const EVT = 'call-saved'
const keyOf = (uid: string | undefined) => `call.saved.v1.${uid ?? 'local'}`
export interface Saved { postId: string; at: string }
const readLocal = (k: string): Saved[] => { try { const v = JSON.parse(localStorage.getItem(k) ?? '[]'); return Array.isArray(v) ? v.filter((x) => typeof x?.postId === 'string') : [] } catch { return [] } }
const writeLocal = (k: string, v: Saved[]) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* storage blocked */ } window.dispatchEvent(new Event(EVT)) }
const problemOf = (e: unknown): SyncProblem => (/PGRST202|PGRST205|42883|42P01|does not exist|schema cache/i.test(`${(e as { code?: string })?.code ?? ''} ${(e as Error)?.message ?? ''}`) ? 'dbOld' : 'network')

/** newest first; at most 500 kept */
export function toggleSaved(list: Saved[], postId: string, at: string): Saved[] {
  return list.some((x) => x.postId === postId) ? list.filter((x) => x.postId !== postId) : [{ postId, at }, ...list].slice(0, 500)
}

/** my saved posts and a switch for one post */
export function useSaved() {
  const { mode } = useMatch()
  const { user } = useAuth()
  const remote = mode === 'remote' && isUuid(user?.id)
  const k = keyOf(user?.id)
  const [list, setList] = useState<Saved[]>(() => readLocal(k))
  const [problem, setProblem] = useState<SyncProblem>(null)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const again = () => setTick((x) => x + 1)
    window.addEventListener(EVT, again); return () => window.removeEventListener(EVT, again)
  }, [])
  useEffect(() => {
    if (!remote || problem === 'dbOld') { setList(readLocal(k)); return }
    let alive = true
    void getClient().then(async (sb) => {
      const { data, error } = await sb.from('saved_posts').select('post_id, created_at').eq('user_id', user!.id).order('created_at', { ascending: false }).limit(500)
      if (!alive) return
      if (error) { setProblem(problemOf(error)); setList(readLocal(k)); return }
      setList(((data ?? []) as { post_id: string; created_at: string }[]).map((x) => ({ postId: x.post_id, at: new Date(x.created_at).toISOString() }))); setProblem(null)
    }).catch(() => { if (alive) { setProblem('network'); setList(readLocal(k)) } })
    return () => { alive = false }
  }, [remote, user, k, tick, problem])
  const isSaved = useCallback((id: string) => list.some((x) => x.postId === id), [list])
  const toggle = useCallback(async (postId: string) => {
    const on = !list.some((x) => x.postId === postId)
    const next = toggleSaved(list, postId, new Date().toISOString())
    setList(next)
    if (!remote || problem === 'dbOld') { writeLocal(k, next); return on }
    try {
      const sb = await getClient()
      const { error } = on ? await sb.from('saved_posts').insert({ user_id: user!.id, post_id: postId }) : await sb.from('saved_posts').delete().eq('user_id', user!.id).eq('post_id', postId)
      if (error) throw error
      window.dispatchEvent(new Event(EVT))
    } catch (e) {
      const p = problemOf(e); setProblem(p)
      if (p === 'dbOld') writeLocal(k, next) // the table is not there yet: keep it on this device
      else setList(list)
    }
    return on
  }, [list, remote, problem, k, user])
  return { list, isSaved, toggle, problem }
}
