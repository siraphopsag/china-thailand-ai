// The back office's first tab (owner, 29 Nov 2026: "make the admin pages easier to use"): every item the team must decide in one
// list, urgent first, each card saying what happened, why it matters and what to press. Complaints are decided on the card itself
// (the same card as on the case page); check-in alerts can be marked seen (shared by the team with SQL 0032, else on this device); post reports and employer verification
// keep their buttons; accounts, reported chat messages and ID photos point to the Accounts tab, where the full reading is.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useI18n } from '../i18n'
import { NavLink } from '../store'
import { useMatch, type PendingVerify } from '../matchData'
import { getClient, useAuth } from '../auth'
import { Icon } from '../components/icons'
import { Warn } from '../components/ui'
import { localDay } from '../domain/match/logic'
import { actComplaint, type ComplaintAction, type TeamAlert } from '../domain/match/aftercare'
import { caseItems, rankItems, type InboxItem } from '../domain/match/inbox'
import { useTeamAftercare } from '../aftercareStore'
import { reportFalse, useTeamStanding } from '../standingStore'
import { useTeamIdReviews } from '../idReviewStore'
import { usePendingEvidence } from '../evidenceStore'
import { ComplaintCard, FalseButton, arrivalDay } from './aftercare'
import { useNames } from './match'

const SEEN = 'call.team.seen.v1'
const readSeen = (): Set<string> => { try { const v: unknown = JSON.parse(localStorage.getItem(SEEN) ?? '[]'); return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []) } catch { return new Set() } }

/** everything the to-do list needs; called once by the back office (the case list shows the same complaints and alerts) */
export function useInbox(enabled: boolean) {
  const { st, now, pendingVerifications, reports } = useMatch()
  const standing = useTeamStanding(enabled)
  const ids = useTeamIdReviews(enabled)
  const care = useTeamAftercare(enabled)
  const proofs = usePendingEvidence(enabled)
  const { mode } = useMatch()
  const [seen, setSeen] = useState(readSeen)
  // "Seen" is shared by the whole team once SQL 0032 has been run (team_seen); before that, or offline, it stays on this device
  const [shared, setShared] = useState(false)
  useEffect(() => {
    if (!enabled || mode !== 'remote') return
    let alive = true
    void getClient().then(async (sb) => {
      const { data, error } = await sb.from('team_seen').select('key').order('at', { ascending: false }).limit(2000)
      if (!alive || error) return
      setShared(true)
      setSeen((s) => new Set([...s, ...((data ?? []) as { key: string }[]).map((r) => r.key)]))
    }).catch(() => undefined)
    return () => { alive = false }
  }, [enabled, mode])
  const today = localDay(new Date(now).toISOString())
  const items = useMemo(() => rankItems([
    ...caseItems(st.cases, (c) => care.get(c.id, c.seekerId), arrivalDay, today, seen),
    ...reports.map((g): InboxItem => ({ kind: 'postReport', key: `pr:${g.postId}`, urgent: false, postId: g.postId, held: !!g.held, at: '' })),
    ...pendingVerifications.map((v): InboxItem => ({ kind: 'verify', key: `vf:${v.id ?? 'me'}`, urgent: false, id: v.id, at: v.at ?? '' })),
    // a suspended account with nothing new to read was already decided
    ...standing.rows.filter((r) => r.appeals > 0 || !r.suspended).map((r): InboxItem => ({ kind: 'account', key: `ac:${r.userId}`, urgent: false, userId: r.userId, at: r.appealTexts?.[0]?.at ?? '' })),
    ...standing.reports.map((r): InboxItem => ({ kind: 'chatReport', key: `ch:${r.id}`, urgent: false, id: r.id, at: r.at })),
    ...ids.rows.map((r): InboxItem => ({ kind: 'idPhoto', key: `id:${r.userId}`, urgent: false, userId: r.userId, at: r.at })),
    // proof of progress waiting for the team (SQL 0033), on cases the team can open
    ...proofs.filter((p) => st.cases.some((c) => c.id === p.caseId)).map((p): InboxItem => ({ kind: 'evidence', key: `ev:${p.id}`, urgent: false, caseId: p.caseId, id: p.id, evKind: p.kind, at: p.at })),
  ]), [st.cases, care, today, seen, reports, pendingVerifications, standing.rows, standing.reports, ids.rows, proofs])
  const markSeen = useCallback((key: string) => {
    setSeen((s) => { const n = new Set(s); n.add(key); try { localStorage.setItem(SEEN, JSON.stringify([...n].slice(-500))) } catch { /* this visit only */ } return n })
    if (shared) void getClient().then((sb) => sb.from('team_seen').upsert({ key }, { onConflict: 'key', ignoreDuplicates: true })).catch(() => undefined)
  }, [shared])
  return { items, standing, ids, care, markSeen, shared }
}
export type Inbox = ReturnType<typeof useInbox>

export function AdminInbox({ inbox, onAccounts, onModerate, onVerify, onReportFalse, onMsg }: {
  inbox: Inbox; onAccounts: () => void
  onModerate: (postId: string, action: 'dismiss' | 'remove' | 'suspend') => void; onVerify: (id: string | null, ok: boolean) => void
  onReportFalse: (id: string) => void; onMsg: (m: { tone: 'info' | 'danger'; text: string }) => void
}) {
  const { t } = useI18n()
  const { items, care } = inbox
  const urgent = items.filter((x) => x.urgent), rest = items.filter((x) => !x.urgent)
  const card = (x: InboxItem) => <InboxCard key={x.key} item={x} inbox={inbox} onAccounts={onAccounts} onModerate={onModerate} onVerify={onVerify} onReportFalse={onReportFalse} onMsg={onMsg} />
  return (
    <div className="space-y-4 fit:overflow-y-auto fit:pr-1">
      {(care.problem || inbox.standing.problem) && <Warn>{t((care.problem ?? inbox.standing.problem) === 'dbOld' ? 'sh.dbOld' : 'sh.network')}</Warn>}
      {!care.loaded ? <p className="text-sm text-muted" role="status">{t('ad.loading')}</p>
        : items.length === 0 ? <p className="rounded-xl border border-ok-line bg-ok-bg text-ok-fg px-4 py-6 text-center font-medium flex items-center justify-center gap-2" role="status"><Icon name="ok" size={20} />{t('ad.none')}</p>
        : (<>
          {urgent.length > 0 && <section className="space-y-2" aria-labelledby="ad-urgent"><h2 id="ad-urgent" className="text-sm font-bold text-danger-fg flex items-center gap-1.5"><Icon name="alert" size={16} />{t('ad.urgent')} · {urgent.length}</h2><ul className="space-y-2">{urgent.map(card)}</ul></section>}
          {rest.length > 0 && <section className="space-y-2" aria-labelledby="ad-decide"><h2 id="ad-decide" className="text-sm font-bold text-warn-fg flex items-center gap-1.5"><Icon name="clock" size={16} />{t('ad.decide')} · {rest.length}</h2><ul className="space-y-2">{rest.map(card)}</ul></section>}
        </>)}
      {items.some((x) => x.kind === 'alert') && !inbox.shared && <p className="text-xs text-muted">{t('ad.seenNote')}</p>}
    </div>
  )
}

function InboxCard({ item: x, inbox, onAccounts, onModerate, onVerify, onReportFalse, onMsg }: Parameters<typeof AdminInbox>[0] & { item: InboxItem }) {
  const { t } = useI18n()
  const N = useNames()
  const { st, mode, now, reports, pendingVerifications } = useMatch()
  const { isAdmin } = useAuth()
  const job = (postId: string | undefined) => { const p = st.posts.find((y) => y.id === postId); return p ? `${p.position} · ${p.company}` : '—' }
  const caseJob = (caseId: string) => job(st.cases.find((c) => c.id === caseId)?.postId)
  const when = x.at && !Number.isNaN(Date.parse(x.at)) ? N.dayTime(Date.parse(x.at)) : ''
  const shell = (tag: string, title: ReactNode, why: string, body: ReactNode, actions: ReactNode) => (
    <li className={`rounded-xl border px-4 py-3 text-sm space-y-2 ${x.urgent ? 'border-danger-line bg-danger-bg/40' : 'border-line bg-surface'}`}>
      <p className="flex flex-wrap items-center justify-between gap-2"><span className={`chip text-xs ${x.urgent ? 'bg-danger-bg text-danger-fg border-danger-line' : 'bg-warn-bg text-warn-fg border-warn-line'}`}>{tag}</span>{when && <span className="text-xs text-muted">{when}</span>}</p>
      <p className="font-semibold break-words">{title}</p>
      <p className="text-xs text-muted">{why}</p>
      {body}
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </li>)
  const openCase = (caseId: string) => <NavLink to={`case?id=${caseId}`} className="btn-ghost text-sm"><Icon name="plane" size={15} />{t('ad.openCase')}</NavLink>
  const toAccounts = <button type="button" className="btn-soft text-sm" onClick={onAccounts}><Icon name="users" size={15} />{t('ad.goAccounts')}</button>

  if (x.kind === 'complaint') {
    const act = async (a: ComplaintAction) => {
      const rec = inbox.care.get(x.caseId, x.seekerId); const cm = rec?.complaints.find((y) => y.id === x.complaint.id)
      const n = cm && actComplaint(cm, a, new Date(now).toISOString())
      if (!rec || !n) return
      // on the live site the warning is given first (SQL 0029); if that fails the complaint stays as it was
      if (a.kind === 'markFalse' && mode === 'remote' && !(await reportFalse('complaint', cm.id, x.seekerId))) { onMsg({ tone: 'danger', text: t('fr.fail') }); return }
      const ok = await inbox.care.save(x.caseId, x.seekerId, { ...rec, complaints: rec.complaints.map((y) => (y.id === cm.id ? n : y)) })
      onMsg(ok ? { tone: 'info', text: t('m.adm.moderated') } : { tone: 'danger', text: t('ad.saveFail') })
    }
    return shell(t(x.urgent ? 'ad.k.complaintUrgent' : 'ad.k.complaint'), t(`rp.p.${x.complaint.problem}` as never), t('ad.why.complaint'),
      <><p className="text-xs">{t('ad.inCase', { job: caseJob(x.caseId) })}</p>
        <details className="rounded-lg border border-line bg-surface p-2"><summary className="cursor-pointer text-sm font-medium text-primary min-h-[2rem] flex items-center">{t('ad.decideHere')}</summary>
          <div className="pt-2"><ComplaintCard cm={x.complaint} viewer="team" onAct={(a) => void act(a as ComplaintAction)} /></div></details></>,
      openCase(x.caseId))
  }
  if (x.kind === 'alert') {
    const a: TeamAlert = x.alert
    const title = a.kind === 'missed' ? t('ac.alert.missed', { d: t(`ac.day.${a.day}` as never) }) : t(`ac.alert.${a.flag}` as never, { d: t(`ac.day.${a.day}` as never) })
    return shell(t('ad.k.alert'), title, t(a.kind === 'missed' ? 'ad.why.missed' : a.flag === 'silent' ? 'ad.why.silent' : 'ad.why.flag'),
      <p className="text-xs">{t('ad.inCase', { job: caseJob(x.caseId) })}</p>,
      <>{openCase(x.caseId)}<button type="button" className="btn-ghost text-sm" onClick={() => inbox.markSeen(x.key.slice(3))}><Icon name="check" size={15} />{t('ad.seen')}</button></>)
  }
  if (x.kind === 'evidence') return shell(t('ad.k.evidence'), t(`ev.k.${x.evKind}` as never), t('ad.why.evidence'), <p className="text-xs">{t('ad.inCase', { job: caseJob(x.caseId) })}</p>, openCase(x.caseId))
  if (x.kind === 'postReport') {
    const g = reports.find((y) => y.postId === x.postId); const p = st.posts.find((y) => y.id === x.postId)
    if (!g) return null
    return shell(x.held ? t('ad.k.held') : `${t('ad.k.postReport')} · ${t('m.adm.reportsBy', { n: g.count })}`,
      p ? <NavLink to={`post?id=${p.id}`} className="hover:underline underline-offset-4">{p.position} · {p.company}</NavLink> : t('m.adm.reportsGone'), t(x.held ? 'ad.why.held' : 'ad.why.postReport'),
      <>{Object.keys(g.reasons).length > 0 && <p className="flex flex-wrap gap-1.5">{Object.entries(g.reasons).map(([k, n]) => <span key={k} className="chip bg-surface3 border-line text-xs">{t(`m.rpt.r.${k}` as never)} × {n}</span>)}</p>}
        {g.notes.length > 0 && <p className="text-xs text-muted line-clamp-2">{g.notes.map((n) => `“${n}”`).join(' · ')}</p>}
        {!!g.items?.length && <details className="text-xs"><summary className="cursor-pointer text-muted min-h-[2rem] flex items-center">{t('fr.each')} ({g.items.length})</summary>
          <ul className="mt-1.5 space-y-1.5">{g.items.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-line px-2 py-1.5">
              <span className="chip bg-surface3 border-line">{t(`m.rpt.r.${r.reason}` as never)}</span>
              <span className="min-w-0 flex-1 break-words">{r.note ? `“${r.note}”` : '—'}</span>
              <FalseButton small onConfirm={() => onReportFalse(r.id)} />
            </li>))}</ul></details>}</>,
      p && <>
        <button type="button" className="btn-primary text-sm" onClick={() => onModerate(x.postId, 'dismiss')}><Icon name="ok" size={15} />{t(x.held ? 'm.adm.release' : 'm.adm.dismiss')}</button>
        <button type="button" className="btn-ghost text-sm text-danger-fg" onClick={() => onModerate(x.postId, 'remove')}><Icon name="trash" size={15} />{t('m.adm.remove')}</button>
        {!p.employerId.startsWith('sample:') && mode !== 'local' && <button type="button" className="btn-ghost text-sm text-danger-fg" onClick={() => onModerate(x.postId, 'suspend')}><Icon name="lock" size={15} />{t('m.adm.suspend')}</button>}
      </>)
  }
  if (x.kind === 'verify') {
    const v: PendingVerify | undefined = pendingVerifications.find((y) => y.id === x.id)
    if (!v) return null
    return shell(t('ad.k.verify'), <>{v.company || '—'} <span className="font-normal text-muted">· {v.name}</span></>, t('ad.why.verify'),
      <p className="text-xs text-muted">{t(`geo.c.${v.country}` as never)} · {v.kind === 'person' ? t('m.vf.asPerson', { d: v.phone4 ?? '' }) : <span className="font-mono">{v.regNo}</span>}</p>,
      <><button type="button" className="btn-primary text-sm" onClick={() => onVerify(v.id, true)}><Icon name="ok" size={15} />{t('m.adm.approve')}</button>
        <button type="button" className="btn-ghost text-sm text-danger-fg" onClick={() => onVerify(v.id, false)}>{t('m.adm.reject')}</button></>)
  }
  if (x.kind === 'account') {
    const r = inbox.standing.rows.find((y) => y.userId === x.userId)
    if (!r) return null
    return shell(t('ad.k.account'), r.name || '—', t('ad.why.account'),
      <><p className="flex flex-wrap gap-1.5 text-xs"><span className="chip bg-warn-bg text-warn-fg border-warn-line">{t('ad.warnings', { n: r.warnings })}</span>
        {r.appeals > 0 && <span className="chip bg-info-bg text-info-fg border-info-line">{t('ad.appeals', { n: r.appeals })}</span>}
        {r.suspended && <span className="chip bg-danger-bg text-danger-fg border-danger-line">{t('sd.adm.suspended')}</span>}</p>
        {r.appealTexts?.[0] && <blockquote className="rounded-lg border-l-4 border-info-line bg-info-bg/40 px-3 py-1.5 text-sm line-clamp-3 break-words">{r.appealTexts[0].body}</blockquote>}</>,
      isAdmin ? toAccounts : null)
  }
  if (x.kind === 'chatReport') {
    const r = inbox.standing.reports.find((y) => y.id === x.id)
    if (!r) return null
    const decide = async (upheld: boolean) => onMsg((await inbox.standing.decideReport(r.id, upheld)) ? { tone: 'info', text: t('m.adm.moderated') } : { tone: 'danger', text: t('ad.saveFail') })
    return shell(t('ad.k.chatReport'), `“${r.body}”`, t('ad.why.chatReport'),
      r.kinds.length > 0 ? <p className="flex flex-wrap gap-1.5 text-xs">{r.kinds.map((k) => <span key={k} className="chip bg-warn-bg text-warn-fg border-warn-line">{t(`sd.risk.${k}` as never)}</span>)}</p> : null,
      <><button type="button" className="btn btn-danger text-sm" onClick={() => void decide(true)}>{t('sd.adm.uphold')}</button>
        <button type="button" className="btn-ghost text-sm" onClick={() => void decide(false)}>{t('sd.adm.dismiss')}</button>{toAccounts}</>)
  }
  // a Thai ID card photo: the photo itself is shown in the Accounts tab (a short-lived link)
  const r = inbox.ids.rows.find((y) => y.userId === x.userId)
  if (!r) return null
  return shell(t('ad.k.idPhoto'), r.name || '—', t('ad.why.idPhoto'), <p className="text-xs">{t('tidr.adm.last4', { n: r.last4 })}</p>, isAdmin ? toAccounts : null)
}
