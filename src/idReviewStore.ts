// A person on the team checks the Thai ID card photo (owner, 29 Nov 2026; SQL 0031). Optional, after the on-device check: the
// person sends the front of the card to a private folder only they and the team can open. The team decides; the photo is deleted
// at once after the decision, or by the team page after 30 days if nobody decided. Only the result is kept.
import { useCallback, useEffect, useState } from 'react'
import { getClient, useAuth } from './auth'
import { useMatch } from './matchData'
import { shrink } from './mediaStore'
import type { SyncProblem } from './shared'

export const ID_BUCKET = 'id-review'
export const ID_KEEP_DAYS = 30
export type IdReview = 'pending' | 'approved' | 'rejected' | null
export const idPath = (uid: string) => `${uid}/card.webp`
const problemOf = (e: { message?: string; code?: string } | null): SyncProblem => (e && /does not exist|42703|42883|bucket not found|PGRST202/i.test(`${e.code ?? ''} ${e.message ?? ''}`) ? 'dbOld' : 'network')

/** my own review: its state, and sending a (new) photo */
export function useIdReview() {
  const { mode } = useMatch()
  const { user } = useAuth()
  const remote = mode === 'remote' && !!user
  const [status, setStatus] = useState<IdReview>(null)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!remote) return
    let alive = true
    void getClient().then(async (sb) => {
      const { data } = await sb.from('profiles').select('thai_id_review').eq('id', user!.id).maybeSingle()
      if (alive) setStatus(((data as { thai_id_review?: string } | null)?.thai_id_review as IdReview) ?? null)
    }).catch(() => {})
    return () => { alive = false }
  }, [remote, user, tick])
  const send = useCallback(async (file: File): Promise<'ok' | 'type' | SyncProblem> => {
    if (!remote || !user) return 'network'
    if (!/^image\//.test(file.type)) return 'type'
    try {
      const blob = await shrink(file, 'gallery') // re-drawn: no location or other hidden data in the file
      const sb = await getClient()
      const up = await sb.storage.from(ID_BUCKET).upload(idPath(user.id), blob, { upsert: true, contentType: blob.type, cacheControl: '0' })
      if (up.error) return problemOf(up.error)
      const { error } = await sb.rpc('thai_id_review_request')
      if (error) { await sb.storage.from(ID_BUCKET).remove([idPath(user.id)]); return problemOf(error) }
      setTick((n) => n + 1)
      return 'ok'
    } catch { return 'network' }
  }, [remote, user])
  return { status, send, remote }
}

export interface IdReviewRow { userId: string; name: string; last4: string; at: string; url: string | null }
/** the team: card photos waiting (with a short-lived link each); deciding deletes the photo */
export function useTeamIdReviews(enabled: boolean) {
  const { mode } = useMatch()
  const remote = mode === 'remote'
  const [rows, setRows] = useState<IdReviewRow[]>([])
  const [problem, setProblem] = useState<SyncProblem>(null)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!enabled || !remote) return
    let alive = true
    void getClient().then(async (sb) => {
      const { data, error } = await sb.from('profiles').select('id, full_name, thai_id4, thai_id_review_at').eq('thai_id_review', 'pending').order('thai_id_review_at').limit(50)
      if (!alive) return
      if (error) { setProblem(problemOf(error)); return }
      const list = (data ?? []) as { id: string; full_name: string | null; thai_id4: string | null; thai_id_review_at: string | null }[]
      // a photo nobody decided on within 30 days is deleted (the promise made to the person), and the request is closed
      const old = list.filter((r) => r.thai_id_review_at && Date.now() - Date.parse(r.thai_id_review_at) > ID_KEEP_DAYS * 86_400_000)
      for (const r of old) { await sb.storage.from(ID_BUCKET).remove([idPath(r.id)]); await sb.rpc('thai_id_review_decide', { p_user: r.id, p_ok: false }) }
      const keep = list.filter((r) => !old.includes(r))
      const signed = keep.length ? await sb.storage.from(ID_BUCKET).createSignedUrls(keep.map((r) => idPath(r.id)), 600) : { data: [] }
      if (!alive) return
      setRows(keep.map((r, i) => ({ userId: r.id, name: r.full_name ?? '', last4: r.thai_id4 ?? '', at: r.thai_id_review_at ?? '', url: signed.data?.[i]?.signedUrl ?? null })))
      setProblem(null)
    }).catch(() => alive && setProblem('network'))
    return () => { alive = false }
  }, [enabled, remote, tick])
  const decide = useCallback(async (userId: string, ok: boolean) => {
    try {
      const sb = await getClient()
      const { error } = await sb.rpc('thai_id_review_decide', { p_user: userId, p_ok: ok })
      if (error) return false
      await sb.storage.from(ID_BUCKET).remove([idPath(userId)]) // the photo goes as soon as the team has decided
      setTick((n) => n + 1)
      return true
    } catch { return false }
  }, [])
  return { rows, problem, decide, remote }
}
