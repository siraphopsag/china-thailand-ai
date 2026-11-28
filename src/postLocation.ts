// The exact pin of a post's workplace (owner, 28 Nov 2026). Signed in: SQL 0027 decides who may read it (the employer, matched
// job seekers, the team). Local demo and offline kit: kept in this browser; the post's employer and anyone matched see it.
import { useCallback, useEffect, useState } from 'react'
import { getClient } from './auth'
import { useMatch } from './matchData'
import { isUuid, type SyncProblem } from './shared'
import { isPoint, type Point } from './domain/mapLinks'
import { ME, MY_EMPLOYER } from './domain/match/types'

const LOCAL = 'call.postpin.v1'
const EVT = 'call-postpin'
const OPEN = ['accepted', 'confirmed', 'forwarded']
const readAll = (): Record<string, Point> => { try { return JSON.parse(localStorage.getItem(LOCAL) ?? '{}') ?? {} } catch { return {} } }
const writeAll = (v: Record<string, Point>) => { try { localStorage.setItem(LOCAL, JSON.stringify(v)); window.dispatchEvent(new Event(EVT)) } catch { /* storage blocked */ } }
const dbOld = (e: unknown) => /PGRST20[245]|42P01|42883|does not exist|schema cache/i.test(`${(e as { code?: string })?.code ?? ''} ${(e as Error)?.message ?? ''}`)
/** keep a sensible precision (about 1 m) */
const round = (p: Point): Point => ({ lat: Math.round(p.lat * 1e6) / 1e6, lng: Math.round(p.lng * 1e6) / 1e6 })

/** save (or remove, with null) the pin of one of my posts */
export async function savePostPin(remote: boolean, postId: string, p: Point | null): Promise<SyncProblem> {
  if (!remote) { const all = readAll(); if (p) all[postId] = round(p); else delete all[postId]; writeAll(all); return null }
  try {
    const sb = await getClient()
    const { error } = p ? await sb.from('post_locations').upsert({ post_id: postId, ...round(p), updated_at: new Date().toISOString() }) : await sb.from('post_locations').delete().eq('post_id', postId)
    if (error) throw error
    window.dispatchEvent(new Event(EVT)); return null
  } catch (e) { return dbOld(e) ? 'dbOld' : 'network' }
}

/** the pin of a post as this viewer may see it: { pin, may } — `may` is false before matching (only the area then) */
export function usePostPin(postId: string | null) {
  const { st, mode } = useMatch()
  const remote = mode === 'remote' && isUuid(postId)
  const post = postId ? st.posts.find((p) => p.id === postId) : undefined
  const mine = post?.employerId === MY_EMPLOYER
  const matched = !!postId && st.acceptances.some((a) => a.postId === postId && a.seekerId === ME && OPEN.includes(a.status))
  const [pin, setPin] = useState<Point | null>(null)
  const [problem, setProblem] = useState<SyncProblem>(null)
  const [tick, setTick] = useState(0)
  useEffect(() => { const on = () => setTick((x) => x + 1); window.addEventListener(EVT, on); return () => window.removeEventListener(EVT, on) }, [])
  useEffect(() => {
    if (!postId) { setPin(null); return }
    if (!remote) { const p = readAll()[postId]; setPin(mine || matched ? (isPoint(p) ? p : null) : null); return }
    if (!mine && !matched) { setPin(null); return }
    let alive = true
    void getClient().then(async (sb) => {
      const { data, error } = await sb.rpc('post_location', { p_post: postId })
      if (!alive) return
      if (error) { setProblem(dbOld(error) ? 'dbOld' : 'network'); return }
      setPin(isPoint(data) ? data : null); setProblem(null)
    }).catch(() => alive && setProblem('network'))
    return () => { alive = false }
  }, [postId, remote, mine, matched, tick])
  return { pin, may: mine || matched, mine, problem }
}
/** after posting: the pin goes with the post's new id */
export const usePinSaver = () => { const { mode } = useMatch(); return useCallback((postId: string, p: Point | null) => savePostPin(mode === 'remote' && isUuid(postId), postId, p), [mode]) }
