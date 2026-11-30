// The end system on the case page (v2 model, owner Nov 2026): check-ins on the arrival day, day 7 and day 30, a secret word that
// raises a silent alert, the employer review after day 30, and complaints that C.A.L.L. files for the worker after checking them.
// The employer sees none of the worker's answers. The team's box (alerts and complaint actions) shows to the C.A.L.L. team only;
// in the prototype it is also shown on the demo case so the whole flow can be presented.
import { useState } from 'react'
import { useI18n } from '../i18n'
import { localDay } from '../domain/match/logic'
import type { Case } from '../domain/match/cases'
import type { Country } from '../domain/match/types'
import { EVIDENCE, PROBLEMS, officeSearch, type ProblemKind } from '../domain/match/reportPack'
import {
  REVIEW_BAD, REVIEW_GOOD, WORKER_BAD, WORKER_GOOD, canCloseJob, dueDay, jobClosed, actComplaint, canReview, checkinFlags, checkinStates, credLevel, fileComplaint, mapLinkOf, hasSecret, reviewSummary, teamAlerts,
  type CheckDay, type CheckIn, type Complaint, type ComplaintAction, type EmployerReview, type WorkerReview,
} from '../domain/match/aftercare'
import { useAftercare, useReviews, type Aftercare } from '../aftercareStore'
import { useAuth } from '../auth'
import { aiTriage } from '../ai/client'
import type { AiResponse, AiTriage } from '../ai/spec'
import { useWorkerReview, useWorkerReviews } from '../workerReviewStore'
import { ME } from '../domain/match/types'
import { Icon } from '../components/icons'
import { City3DLauncher } from '../components/city3dLauncher'
import { Warn } from '../components/ui'
import { tr } from '../i18n/core'
import { AGENCY_CHANNEL, AGENCY_LINE, agencyLetter, letterAgencies, letterLang, letterRef } from '../domain/match/agencyLetter'
import { useNames } from './match'
import { useMatch } from '../matchData'
import { reportFalse } from '../standingStore'

/** the arrival day: the earlier of the two confirmations */
export function arrivalDay(c: Case): string | null {
  const xs = [c.seekerArrived, c.steps.arrived].filter((x): x is string => !!x).sort()
  return xs.length ? localDay(xs[0]) : null
}
const flagsOf = (a: Aftercare) => a.checkins.flatMap(checkinFlags)

/** the 3D city around the workplace of this case */
function CareNear({ postId, country }: { postId: string; country: Country }) {
  const { t } = useI18n()
  const { st } = useMatch()
  const post = st.posts.find((p) => p.id === postId)
  return post ? <City3DLauncher post={post} country={country} title={t('c3x.near')} desc={t('c3x.near.d')} /> : null
}

export function AftercarePanel({ c, caseKey, seekerId, employerId, country, province, today, view, team, atNow }: {
  c: Case; caseKey: string; seekerId?: string; employerId: string; country: Country; province: string; today: string
  view: 'seeker' | 'employer'; team: boolean; atNow: string
}) {
  const { t } = useI18n()
  const N = useNames()
  const [a, save, problem] = useAftercare(caseKey, seekerId)
  const [sent, setSent] = useState(false)
  const arrival = arrivalDay(c)
  if (!arrival) return null
  const states = checkinStates(arrival, a.checkins, today)
  const open = states.find((s) => s.state === 'open')
  // no check-in left to come (the rest done or missed): say nothing rather than "next: today" (found testing, 29 Nov 2026)
  const nextCheck = states.find((s) => s.state === 'upcoming')
  const { mode } = useMatch()
  const [falseFail, setFalseFail] = useState(false)
  const act = async (id: string, x: ComplaintAction) => {
    const cm = a.complaints.find((y) => y.id === id); const n = cm && actComplaint(cm, x, atNow)
    if (!n) return
    // on the live site the warning is given first (SQL 0029); if that fails the complaint stays as it was
    if (x.kind === 'markFalse' && mode === 'remote') { const ok = !!seekerId && await reportFalse('complaint', id, seekerId); setFalseFail(!ok); if (!ok) return }
    save({ ...a, complaints: a.complaints.map((y) => (y.id === id ? n : y)) })
  }
  return (
    <section className="card !p-4 space-y-4 ac-panel" aria-labelledby="ac-h">
      <div><h2 id="ac-h" className="h2 flex items-center gap-2"><Icon name="shield" size={18} className="text-primary" />{t('ac.h')}</h2>
        <p className="text-xs text-muted mt-1">{t(view === 'seeker' ? 'ac.sub.seeker' : 'ac.sub.employer')}</p></div>
      {problem && <Warn>{t(problem === 'dbOld' ? 'sh.dbOld' : 'sh.network')}</Warn>}
      {/* help near the workplace in 3D, before anything goes wrong (owner, 30 Nov 2026) */}
      {view === 'seeker' && <CareNear postId={c.postId} country={country} />}
      {/* the three check-ins as a timeline (not for the employer: even a missed check-in is the worker's business) */}
      {view === 'seeker' && <ol className="grid grid-cols-5 gap-1 sm:gap-2" aria-label={t('ac.timeline')}>{states.map((s) => (
        <li key={s.day} className={`ac-node ac-${s.state}`}>
          <span className="ac-dot">{s.state === 'done' ? <Icon name="check" size={15} /> : s.state === 'missed' ? <Icon name="warn" size={14} /> : s.day}</span>
          <span className="block text-[0.6875rem] sm:text-sm font-semibold leading-tight">{t(`ac.day.${s.day}` as never)}</span>
          {/* phones (owner, 30 Nov 2026): five in a row; the date and state go to screen readers and the title */}
          <span className="sr-only sm:not-sr-only sm:block text-[0.6875rem] opacity-80">{N.day(s.due)} · {t(`ac.st.${s.state}` as never)}</span>
        </li>))}</ol>}

      {view === 'seeker' ? (<>
        {sent && !open && <p className="text-sm text-ok-fg flex items-center gap-1.5" role="status"><Icon name="ok" size={16} />{t('ac.thanks')}</p>}
        {open ? <CheckinForm key={open.day} day={open.day} onDone={(ci) => { save({ ...a, checkins: [...a.checkins, { ...ci, silent: hasSecret(ci.note, a.secret) }] }); setSent(true) }} atNow={atNow} />
          : states.every((s) => s.state === 'done') ? <p className="text-sm text-ok-fg flex items-center gap-1.5"><Icon name="ok" size={16} />{t('ac.allDone')}</p>
          : nextCheck ? <p className="text-sm text-muted">{t('ac.next', { d: N.day(nextCheck.due) })}</p> : null}
        <SecretWord secret={a.secret} onSet={(secret) => save({ ...a, secret })} />
        {jobClosed(a.checkins, a.complaints) && <p className="rounded-xl border border-ok-line bg-ok-bg text-ok-fg p-3 text-sm flex items-start gap-2" role="status"><Icon name="verified" size={16} className="mt-0.5 shrink-0" /><span><b>{t('wr.closed')}</b> {t('wr.closed.d')}</span></p>}
        {canReview(a.checkins) && <ReviewBox review={a.review} employerId={employerId} atNow={atNow} onSave={(review) => save({ ...a, review })} />}
        {canReview(a.checkins) && <div className="space-y-1"><p className="text-xs font-medium">{t('wr.received')}</p><WorkerRating seekerId={seekerId ?? ME} /></div>}
        <ComplaintBox a={a} caseKey={caseKey} country={country} province={province} atNow={atNow} onFile={(cm) => save({ ...a, complaints: [cm, ...a.complaints] })}
          onAct={act} hasCase arrived />
      </>) : (<>
        <Warn tone="info">{t('ac.employer.note')}</Warn>
        <EmployerRating employerId={employerId} />
        {canCloseJob(arrival, today) ? <WorkerReviewBox caseKey={caseKey} seekerId={seekerId ?? ME} atNow={atNow} />
          : <p className="text-sm text-muted">{t('wr.when', { d: N.day(dueDay(arrival, 30)) })}</p>}
      </>)}

      {team && falseFail && <Warn>{t('fr.fail')}</Warn>}
      {team && <TeamBox arrival={arrival} a={a} today={today} onAct={(id, x) => void act(id, x)} />}
    </section>
  )
}

/* ---------- one check-in ---------- */
function CheckinForm({ day, onDone, atNow }: { day: CheckDay; onDone: (c: CheckIn) => void; atNow: string }) {
  const { t } = useI18n()
  const [v, setV] = useState<Omit<CheckIn, 'day' | 'at'>>({ paid: day === 1 ? 'notYet' : 'yes', passport: 'me', hours: 'ok', safe: 'yes', note: '' })
  const [sent, setSent] = useState(false)
  const q = <K extends 'paid' | 'passport' | 'hours' | 'safe'>(k: K, opts: CheckIn[K][]) => (
    <fieldset className="space-y-1"><legend className="text-sm font-medium">{t(`ac.q.${k}` as never)}</legend>
      <div className="flex flex-wrap gap-1.5">{opts.map((o) => (
        <label key={o} className={`chip cursor-pointer min-h-[34px] px-3 ${v[k] === o ? 'seg-on' : 'bg-surface border-line'}`}>
          <input type="radio" className="sr-only" name={`ac-${k}`} checked={v[k] === o} onChange={() => setV((x) => ({ ...x, [k]: o }))} />{t(`ac.a.${k}.${o}` as never)}</label>))}</div></fieldset>)
  if (sent) return <p className="text-sm text-ok-fg flex items-center gap-1.5" role="status"><Icon name="ok" size={16} />{t('ac.thanks')}</p>
  return (
    <form className="rounded-xl border border-primary/50 bg-brand/40 p-3 space-y-3" onSubmit={(e) => { e.preventDefault(); onDone({ ...v, day, at: atNow }); setSent(true) }}>
      <p className="font-semibold text-sm flex items-center gap-2"><Icon name="bell" size={16} />{t('ac.form.h', { d: t(`ac.day.${day}` as never) })}</p>
      <div className="grid sm:grid-cols-2 gap-3">
        {q('paid', day === 1 ? ['yes', 'notYet', 'no'] : ['yes', 'no'])}
        {q('passport', ['me', 'employer', 'other'])}
        {q('hours', ['ok', 'over'])}
        {q('safe', ['yes', 'no'])}
      </div>
      <label className="block space-y-1 text-sm"><span className="font-medium">{t('ac.note')}</span>
        <input className="input w-full" maxLength={200} value={v.note} onChange={(e) => setV((x) => ({ ...x, note: e.target.value }))} placeholder={t('ac.note.ph')} /></label>
      <div className="flex justify-end"><button type="submit" className="btn-primary"><Icon name="send" size={16} />{t('ac.send')}</button></div>
    </form>
  )
}

/** the word that, written in a check-in note, quietly tells the team the worker is not safe */
function SecretWord({ secret, onSet }: { secret?: string; onSet: (s: string) => void }) {
  const { t } = useI18n()
  const [v, setV] = useState('')
  return (
    <details className="rounded-xl border border-line p-3 text-sm">
      <summary className="cursor-pointer font-medium flex items-center gap-2"><Icon name="lock" size={15} />{t('ac.secret.h')}{secret && <span className="chip bg-ok-bg text-ok-fg border-ok-line text-xs ml-1">{t('ac.secret.set')}</span>}</summary>
      <p className="text-xs text-muted mt-2">{t('ac.secret.d')}</p>
      <form className="flex flex-wrap gap-2 mt-2" onSubmit={(e) => { e.preventDefault(); if (v.trim().length >= 3) { onSet(v.trim()); setV('') } }}>
        <input className="input flex-1 min-w-[10rem]" type="password" autoComplete="off" value={v} onChange={(e) => setV(e.target.value)} placeholder={t('ac.secret.ph')} aria-label={t('ac.secret.h')} />
        <button type="submit" className="btn-ghost" disabled={v.trim().length < 3}>{t(secret ? 'ac.secret.change' : 'ac.secret.save')}</button>
      </form>
    </details>
  )
}

/* ---------- employer review ---------- */
function ReviewBox({ review, employerId, atNow, onSave }: { review?: EmployerReview; employerId: string; atNow: string; onSave: (r: EmployerReview) => void }) {
  const { t } = useI18n()
  const [stars, setStars] = useState(0), [good, setGood] = useState<string[]>([]), [bad, setBad] = useState<string[]>([])
  if (review) return (
    <div className="rounded-xl border border-ok-line bg-ok-bg/50 p-3 space-y-2 text-sm">
      <p className="font-semibold text-ok-fg flex items-center gap-1.5"><Icon name="ok" size={16} />{t('er.done')}</p>
      <p className="text-xs text-muted">{t('er.onPosts')}</p><EmployerRating employerId={employerId} />
    </div>)
  const toggle = (xs: string[], set: (v: string[]) => void, k: string) => set(xs.includes(k) ? xs.filter((x) => x !== k) : [...xs, k])
  return (
    <div className="rounded-xl border border-line p-3 space-y-3 text-sm">
      <p className="font-semibold flex items-center gap-2"><Icon name="star" size={16} />{t('er.h')}</p>
      <p className="text-xs text-muted">{t('er.d')}</p>
      <p className="text-xs text-muted">{t('sd.blind')}</p>
      <div className="flex gap-1" role="radiogroup" aria-label={t('er.stars')}>{[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={t('er.starN', { n })} onClick={() => setStars(n)} className={`er-star ${n <= stars ? 'on' : ''}`}><Icon name="star" size={26} /></button>))}</div>
      {(['good', 'bad'] as const).map((g) => (
        <div key={g} className="space-y-1"><p className="text-xs font-medium">{t(`er.${g}` as never)}</p>
          <div className="flex flex-wrap gap-1.5">{(g === 'good' ? REVIEW_GOOD : REVIEW_BAD).map((k) => { const on = (g === 'good' ? good : bad).includes(k); return (
            <button key={k} type="button" aria-pressed={on} onClick={() => (g === 'good' ? toggle(good, setGood, k) : toggle(bad, setBad, k))}
              className={`chip min-h-[32px] px-3 ${on ? (g === 'good' ? 'bg-ok-bg text-ok-fg border-ok-line' : 'bg-warn-bg text-warn-fg border-warn-line') : 'bg-surface border-line'}`}>{t(`er.p.${k}` as never)}</button>) })}</div></div>))}
      <div className="flex justify-end"><button type="button" className="btn-primary" disabled={!stars} onClick={() => onSave({ employerId, at: atNow, stars, good, bad })}>{t('er.send')}</button></div>
    </div>
  )
}
/** the anonymous total shown on the employer's posts */
export const MIN_REVIEWS = 3
export function EmployerRating({ employerId, compact = false }: { employerId: string; compact?: boolean }) {
  const { t } = useI18n()
  const NONE = 'er.none'
  const s = reviewSummary(useReviews(employerId))
  if (!s) return compact ? null : <p className="text-xs text-muted">{t(NONE)}</p>
  // under 3 reviews there is no average yet, only "new" and how many (owner, 29 Nov 2026: one review should not decide a name)
  if (s.n < MIN_REVIEWS) return <span className={`chip bg-surface3 border-line text-xs ${compact ? '' : 'self-start'}`} title={t('sd.newHint')}><Icon name="star" size={12} className="er-gold" />{t('sd.newN', { n: s.n })}</span>
  return (
    <div className={`er-sum ${compact ? 'inline-flex' : 'flex'} flex-wrap items-center gap-1.5 text-sm`} aria-label={t('er.sum', { avg: s.avg, n: s.n })}>
      <span className="inline-flex items-center gap-1 font-bold"><Icon name="star" size={16} className="er-gold" />{s.avg.toFixed(1)}</span>
      <span className="text-xs text-muted">{t('er.count', { n: s.n })}</span>
      {!compact && s.good.map((k) => <span key={k} className="chip bg-ok-bg text-ok-fg border-ok-line text-xs">{t(`er.p.${k}` as never)}</span>)}
      {!compact && s.bad.map((k) => <span key={k} className="chip bg-warn-bg text-warn-fg border-warn-line text-xs">{t(`er.p.${k}` as never)}</span>)}
    </div>
  )
}

/* ---------- the employer reviews the worker (owner's blueprint, 27 Nov 2026) ---------- */
function WorkerReviewBox({ caseKey, seekerId, atNow }: { caseKey: string; seekerId: string; atNow: string }) {
  const { t } = useI18n()
  const [review, save, problem] = useWorkerReview(caseKey)
  const [stars, setStars] = useState(0), [good, setGood] = useState<string[]>([]), [bad, setBad] = useState<string[]>([])
  if (review) return (
    <div className="rounded-xl border border-ok-line bg-ok-bg/50 p-3 space-y-1 text-sm">
      <p className="font-semibold text-ok-fg flex items-center gap-1.5"><Icon name="ok" size={16} />{t('wr.done')}</p>
      <p className="text-xs text-muted">{t('wr.anon')}</p>
    </div>)
  const toggle = (xs: string[], set: (v: string[]) => void, k: string) => set(xs.includes(k) ? xs.filter((x) => x !== k) : [...xs, k])
  return (
    <div className="rounded-xl border border-line p-3 space-y-3 text-sm">
      <p className="font-semibold flex items-center gap-2"><Icon name="star" size={16} />{t('wr.h')}</p>
      <p className="text-xs text-muted">{t('wr.d')}</p>
      <p className="text-xs text-muted">{t('sd.blind')}</p>
      {problem && <Warn>{t(problem === 'dbOld' ? 'sh.dbOld' : (problem as string) === 'notYet' ? 'wr.notYet' : 'sh.network')}</Warn>}
      <div className="flex gap-1" role="radiogroup" aria-label={t('er.stars')}>{[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={t('er.starN', { n })} onClick={() => setStars(n)} className={`er-star ${n <= stars ? 'on' : ''}`}><Icon name="star" size={26} /></button>))}</div>
      {(['good', 'bad'] as const).map((g) => (
        <div key={g} className="space-y-1"><p className="text-xs font-medium">{t(`er.${g}` as never)}</p>
          <div className="flex flex-wrap gap-1.5">{(g === 'good' ? WORKER_GOOD : WORKER_BAD).map((k) => { const on = (g === 'good' ? good : bad).includes(k); return (
            <button key={k} type="button" aria-pressed={on} onClick={() => (g === 'good' ? toggle(good, setGood, k) : toggle(bad, setBad, k))}
              className={`chip min-h-[32px] px-3 ${on ? (g === 'good' ? 'bg-ok-bg text-ok-fg border-ok-line' : 'bg-warn-bg text-warn-fg border-warn-line') : 'bg-surface border-line'}`}>{t(`wr.p.${k}` as never)}</button>) })}</div></div>))}
      <div className="flex justify-end"><button type="button" className="btn-primary" disabled={!stars} onClick={() => save({ seekerId, at: atNow, stars, good, bad } satisfies WorkerReview)}>{t('er.send')}</button></div>
    </div>
  )
}
/** a worker's reviews from employers: an anonymous total (stars, the points most often given) */
export function WorkerRating({ seekerId, compact = false }: { seekerId: string; compact?: boolean }) {
  const { t } = useI18n()
  const NONE = 'wr.none'
  const s = reviewSummary(useWorkerReviews(seekerId))
  if (!s) return compact ? null : <p className="text-xs text-muted">{t(NONE)}</p>
  // under 3 reviews there is no average yet, only "new" and how many (owner, 29 Nov 2026: one review should not decide a name)
  if (s.n < MIN_REVIEWS) return <span className={`chip bg-surface3 border-line text-xs ${compact ? '' : 'self-start'}`} title={t('sd.newHint')}><Icon name="star" size={12} className="er-gold" />{t('sd.newN', { n: s.n })}</span>
  return (
    <div className={`er-sum ${compact ? 'inline-flex' : 'flex'} flex-wrap items-center gap-1.5 text-sm`} aria-label={t('er.sum', { avg: s.avg, n: s.n })}>
      <span className="inline-flex items-center gap-1 font-bold"><Icon name="star" size={16} className="er-gold" />{s.avg.toFixed(1)}</span>
      <span className="text-xs text-muted">{t('er.count', { n: s.n })}</span>
      {!compact && s.good.map((k) => <span key={k} className="chip bg-ok-bg text-ok-fg border-ok-line text-xs">{t(`wr.p.${k}` as never)}</span>)}
      {!compact && s.bad.map((k) => <span key={k} className="chip bg-warn-bg text-warn-fg border-warn-line text-xs">{t(`wr.p.${k}` as never)}</span>)}
    </div>
  )
}

/* ---------- the AI's reading of a complaint, for the team (owner's blueprint, 27 Nov 2026) ---------- */
function TriageBox({ cm }: { cm: Complaint }) {
  const { t, lang } = useI18n()
  const { isAdmin, online } = useAuth()
  const [res, setRes] = useState<AiResponse<AiTriage> | 'busy' | null>(null)
  if (!isAdmin) return <p className="text-xs text-muted flex items-center gap-1.5"><Icon name="ai" size={13} />{t('tg.teamOnly')}</p>
  const run = async () => { setRes('busy'); setRes(await aiTriage({ problem: cm.problem, evidence: cm.evidence, flags: [], hasCase: cm.reasons.includes('case'), arrived: cm.reasons.includes('arrived'), score: cm.score }, lang)) }
  return (
    <div className="rounded-lg border border-line p-2.5 space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-semibold flex items-center gap-1.5"><Icon name="ai" size={13} />{t('tg.h')}</p>
        {res !== 'busy' && <button type="button" className="btn-ghost text-xs" disabled={online === false} onClick={() => void run()}>{t(res ? 'tg.again' : 'tg.run')}</button>}</div>
      <p className="text-[0.6875rem] text-muted">{t('tg.note')}</p>
      {res === 'busy' && <p className="text-xs text-muted" role="status">{t('tg.busy')}</p>}
      {res && res !== 'busy' && (res.ok ? (
        <div className="text-xs space-y-1" role="status">
          <p><span className={`chip text-[0.6875rem] ${res.result.level === 'strong' ? 'bg-ok-bg text-ok-fg border-ok-line' : res.result.level === 'weak' ? 'bg-warn-bg text-warn-fg border-warn-line' : 'bg-surface3 border-line'}`}>{t(`tg.l.${res.result.level}` as never)}</span></p>
          {res.result.reasons.length > 0 && <ul className="list-disc pl-4">{res.result.reasons.map((x, i) => <li key={i}>{x}</li>)}</ul>}
          {res.result.ask.length > 0 && <><p className="font-medium">{t('tg.ask')}</p><ul className="list-disc pl-4">{res.result.ask.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
        </div>) : <p className="text-xs text-warn-fg">{t(`ai.why.${res.reason}` as never)}</p>)}
    </div>
  )
}

/* ---------- complaints through C.A.L.L. ---------- */
function ComplaintBox({ a, caseKey, country, province, atNow, onFile, onAct, hasCase, arrived }: {
  a: Aftercare; caseKey: string; country: Country; province: string; atNow: string; hasCase: boolean; arrived: boolean
  onFile: (c: Complaint) => void; onAct: (id: string, x: ComplaintAction) => void
}) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [problem, setProblem] = useState<ProblemKind | null>(null), [have, setHave] = useState<string[]>([]), [note, setNote] = useState('')
  const file = () => {
    if (!problem) return
    onFile(fileComplaint({ id: `cm-${Date.parse(atNow)}-${a.complaints.length}`, caseId: caseKey, problem, country, province, note, evidence: have, at: atNow, hasCase, arrived, flags: flagsOf(a) }))
    setOpen(false); setProblem(null); setHave([]); setNote('')
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold text-sm">{t('cr.h')}</h3>
        {!open && <button type="button" className="btn-soft text-sm" onClick={() => setOpen(true)}><Icon name="send" size={15} />{t('cr.new')}</button>}</div>
      {open && (
        <div className="rounded-xl border border-line p-3 space-y-3 text-sm">
          <p className="text-xs text-muted">{t('cr.d')}</p>
          <div className="flex flex-wrap gap-1.5">{PROBLEMS.map((p) => (
            <label key={p} className={`chip cursor-pointer min-h-[34px] px-3 ${problem === p ? 'seg-on' : 'bg-surface border-line'}`}>
              <input type="radio" className="sr-only" name="cr-problem" checked={problem === p} onChange={() => { setProblem(p); setHave([]) }} />{t(`rp.p.${p}` as never)}</label>))}</div>
          {problem && <EvidenceList problem={problem} have={have} setHave={setHave} />}
          <label className="block space-y-1"><span className="font-medium">{t('rp.pack.note')}</span><textarea className="input w-full min-h-[70px]" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setOpen(false)}>{t('cr.cancel')}</button>
            <button type="button" className="btn-primary" disabled={!problem} onClick={file}><Icon name="send" size={16} />{t('cr.send')}</button></div>
        </div>)}
      {a.complaints.map((cm) => <ComplaintCard key={cm.id} cm={cm} viewer="worker" onAct={(x) => onAct(cm.id, { ...x, flags: flagsOf(a), hasCase, arrived } as ComplaintAction)} />)}
    </div>
  )
}
function EvidenceList({ problem, have, setHave }: { problem: ProblemKind; have: string[]; setHave: (f: (h: string[]) => string[]) => void }) {
  const { t } = useI18n()
  return (
    <fieldset className="space-y-1"><legend className="text-xs font-medium">{t('rp.pack.evidence')}</legend>
      {EVIDENCE[problem].map((e) => (
        <label key={e} className="flex items-start gap-2 min-h-[26px]"><input type="checkbox" className="mt-1" checked={have.includes(e)} onChange={(x) => setHave((h) => (x.target.checked ? [...h, e] : h.filter((y) => y !== e)))} /><span>{t(`rp.ev.${e}` as never)}</span></label>))}
    </fieldset>
  )
}

/** the team's letter to the agency, in the agency's language; the team sends it itself (nothing is sent by the system) */
function LetterBox({ cm }: { cm: Complaint }) {
  const { t } = useI18n()
  const list = letterAgencies(cm)
  const [ag, setAg] = useState(list[0])
  const [copied, setCopied] = useState(false)
  const L = letterLang(cm)
  const day = (iso: string) => new Intl.DateTimeFormat(L === 'zh' ? 'zh-CN' : 'th-TH', { dateStyle: 'long' }).format(new Date(iso))
  const text = agencyLetter(cm, (k, v, l) => tr(k as never, v, l), day, ag)
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied(true) } catch { setCopied(false) } }
  const save = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
    const a = document.createElement('a'); a.href = url; a.download = `${letterRef(cm)}.txt`; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <details className="rounded-lg border border-line bg-surface3/40" onToggle={() => setCopied(false)}>
      <summary className="cursor-pointer px-3 py-2 text-sm font-medium flex items-center gap-2"><Icon name="documents" size={14} />{t('lt.btn')}</summary>
      <div className="px-3 pb-3 space-y-2">
        <p className="text-xs text-muted">{t('lt.d')}</p>
        {list.length > 1 && <label className="flex flex-wrap items-center gap-2 text-xs"><span>{t('lt.for')}</span>
          <select className="input !py-1 text-xs" value={ag} onChange={(e) => { setAg(e.target.value); setCopied(false) }}>{list.map((a) => <option key={a} value={a}>{t(`rp.ag.${a}` as never)}</option>)}</select></label>}
        <p className="text-xs text-muted">{t('lt.inLang', { l: t(L === 'zh' ? 'bc.lang.zh' : 'bc.lang.th') })}</p>
        <textarea readOnly className="input w-full min-h-[220px] text-xs font-mono" value={text} aria-label={t('lt.btn')} />
        {/* the agency's own official channel: the team sends the letter there itself */}
        <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs space-y-1.5">
          <p className="font-semibold">{t('ag.channel')}</p>
          <div className="flex flex-wrap gap-2">
            {AGENCY_LINE[ag] && <a className="btn-ghost !min-h-[32px] !px-3 text-xs" href={`tel:${AGENCY_LINE[ag]}`}><Icon name="phone" size={13} />{t('ag.call', { n: AGENCY_LINE[ag] })}</a>}
            {AGENCY_CHANNEL[ag]?.web && <a className="btn-ghost !min-h-[32px] !px-3 text-xs" href={AGENCY_CHANNEL[ag].web} target="_blank" rel="noopener noreferrer"><Icon name="external" size={13} />{t('ag.web')}</a>}
            {AGENCY_CHANNEL[ag]?.web && <button type="button" className="btn-primary !min-h-[32px] !px-3 text-xs" onClick={() => { void copy(); window.open(AGENCY_CHANNEL[ag].web, '_blank', 'noopener,noreferrer') }}><Icon name="send" size={13} />{t('ag.copyOpen')}</button>}
          </div>
          {AGENCY_CHANNEL[ag]?.webNote === 'onlineOnly' && <p className="text-muted">{t('ag.onlineOnly')}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-soft text-sm" onClick={() => void copy()}><Icon name="posts" size={14} />{copied ? t('lt.copied') : t('lt.copy')}</button>
          <button type="button" className="btn-ghost text-sm" onClick={save}><Icon name="download" size={14} />{t('lt.save')}</button>
        </div>
      </div>
    </details>
  )
}

/** the worker could not send evidence: pass it on anyway, asking the agency to inspect (asks first, says when to use it) */
function NoEvidenceButton({ onConfirm }: { onConfirm: () => void }) {
  const { t } = useI18n()
  const [ask, setAsk] = useState(false)
  if (!ask) return <button type="button" className="btn-ghost text-sm" onClick={() => setAsk(true)}><Icon name="send" size={14} />{t('cr.team.noEvidence')}</button>
  return (
    <div role="group" aria-label={t('cr.team.noEvidence')} className="basis-full rounded-lg border border-warn-line bg-warn-bg/40 p-2.5 space-y-2 text-xs">
      <p>{t('cr.team.noEvidence.d')}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary !min-h-[32px] !px-3 text-xs" onClick={() => { setAsk(false); onConfirm() }}><Icon name="send" size={13} />{t('cr.team.noEvidence')}</button>
        <button type="button" className="btn-ghost text-xs" onClick={() => setAsk(false)}>{t('fr.no')}</button>
      </div>
    </div>
  )
}

/** "made on purpose to harm": one warning for the reporter (SQL 0029). Asks first, and says when not to use it. */
export function FalseButton({ onConfirm, small }: { onConfirm: () => void | Promise<unknown>; small?: boolean }) {
  const { t } = useI18n()
  const [ask, setAsk] = useState(false)
  if (!ask) return <button type="button" className={`btn-ghost ${small ? 'text-xs' : 'text-sm'} text-danger-fg`} onClick={() => setAsk(true)}><Icon name="warn" size={small ? 13 : 14} />{t('fr.btn')}</button>
  return (
    <div role="group" aria-label={t('fr.btn')} className="basis-full rounded-lg border border-danger-line bg-danger-bg/40 p-2.5 space-y-2 text-xs">
      <p>{t('fr.d')}</p>
      <p className="font-semibold">{t('fr.confirm')}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-danger !min-h-[32px] !px-3 text-xs" onClick={() => { setAsk(false); void onConfirm() }}>{t('fr.yes')}</button>
        <button type="button" className="btn-ghost text-xs" onClick={() => setAsk(false)}>{t('fr.no')}</button>
      </div>
    </div>
  )
}

const FLOW = ['sent', 'checking', 'forwarded', 'acknowledged'] as const
/** a complaint's progress; the team sees the credibility score and acts, the worker adds evidence when asked */
export function ComplaintCard({ cm, viewer, onAct }: { cm: Complaint; viewer: 'worker' | 'team'; onAct: (x: Omit<ComplaintAction, 'flags' | 'hasCase' | 'arrived'> | ComplaintAction) => void }) {
  const { t } = useI18n()
  const N = useNames()
  const [more, setMore] = useState<string[]>([]), [note, setNote] = useState('')
  const at = cm.status === 'acknowledged' ? 3 : cm.status === 'forwarded' ? 2 : 1
  const lvl = credLevel(cm.score)
  return (
    <div className={`rounded-xl border p-3 space-y-2.5 text-sm ${cm.urgent ? 'border-danger-line' : 'border-line'}`}>
      <div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{t(`rp.p.${cm.problem}` as never)}</span>
        <span className="text-xs text-muted">{N.dayTime(Date.parse(cm.at))}</span>
        {cm.urgent && <span className="chip bg-danger-bg text-danger-fg border-danger-line text-xs">{t('cr.urgent')}</span>}
        {cm.noEvidence && <span className="chip bg-warn-bg text-warn-fg border-warn-line text-xs">{t('cr.st.noEvidence')}</span>}</div>
      <ol className="grid grid-cols-4 gap-1">{FLOW.map((s, i) => (
        <li key={s} className={`rounded-lg px-1.5 py-1.5 text-center text-[0.6875rem] leading-tight border ${i < at || (i === at && cm.status !== 'needMore') || i === 0 ? 'border-primary bg-brand text-brandfg font-semibold' : 'border-line text-muted'} ${i === 1 && cm.status === 'needMore' ? '!border-warn-line !bg-warn-bg !text-warn-fg' : ''}`}>
          {t(i === 1 && cm.status === 'needMore' ? 'cr.st.needMore' : i === 1 && cm.status === 'false' ? 'cr.st.false' : `cr.st.${s}` as never)}</li>))}</ol>
      {cm.loc && <p className="text-xs flex flex-wrap items-center gap-1.5"><Icon name="target" size={13} /><span className="text-muted">{t('cr.loc')}</span><span className="tabular-nums">{cm.loc.lat}, {cm.loc.lng}</span><a className="text-primary underline" href={mapLinkOf(cm.loc, cm.country)} target="_blank" rel="noopener noreferrer">{t('hp.loc.map')}</a></p>}
      <p className="text-xs flex flex-wrap items-center gap-1.5"><span className="text-muted">{t('cr.agency')}</span><span className="font-medium">{t(`rp.ag.${cm.agency}` as never)}</span>
        <a className="text-primary underline inline-flex items-center gap-1" href={officeSearch(cm.country, N.prov(cm.province), t(`rp.ag.${cm.agency}` as never))} target="_blank" rel="noopener noreferrer"><Icon name="pin" size={12} />{t('cr.office')}</a></p>
      {viewer === 'team' && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-2"><span className="text-xs text-muted">{t('cr.score')}</span>
            <span className={`cr-meter cr-${lvl}`}><span style={{ width: `${cm.score}%` }} /></span><span className="text-xs font-semibold tabular-nums">{cm.score}/100 · {t(`cr.lvl.${lvl}` as never)}</span></div>
          <p className="flex flex-wrap gap-1">{cm.reasons.map((r) => <span key={r} className="chip bg-surface3 border-line text-[0.6875rem]">{t(`cr.why.${r}` as never)}</span>)}</p>
          {cm.urgent && <p className="text-xs text-danger-fg">{t('cr.urgent.d')}</p>}
          <TriageBox cm={cm} />
          {cm.status !== 'acknowledged' && cm.status !== 'false' && <LetterBox cm={cm} />}
          <div className="flex flex-wrap gap-2">
            {cm.status === 'checking' && <><button type="button" className="btn-primary text-sm" onClick={() => onAct({ kind: 'forward' })}><Icon name="send" size={14} />{t('cr.team.forward')}</button>
              <button type="button" className="btn-ghost text-sm" onClick={() => onAct({ kind: 'askMore' })}>{t('cr.team.askMore')}</button></>}
            {(cm.status === 'needMore' || cm.status === 'checking') && <NoEvidenceButton onConfirm={() => onAct({ kind: 'forwardNoEvidence' })} />}
            {(cm.status === 'checking' || cm.status === 'needMore') && !cm.urgent && <FalseButton onConfirm={() => onAct({ kind: 'markFalse' })} />}
            {cm.status === 'forwarded' && <button type="button" className="btn-soft text-sm" onClick={() => onAct({ kind: 'acknowledge' })}><Icon name="sim" size={14} />{t('cr.agency.ack')}</button>}
          </div>
        </div>)}
      {viewer === 'worker' && cm.status === 'needMore' && (
        <div className="rounded-lg border border-warn-line bg-warn-bg/60 p-2.5 space-y-2">
          <p className="text-warn-fg font-medium">{t('cr.needMore.d')}</p>
          <EvidenceList problem={cm.problem} have={[...cm.evidence, ...more]} setHave={(f) => setMore(f([...cm.evidence, ...more]).filter((x) => !cm.evidence.includes(x)))} />
          <input className="input w-full" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('cr.more.ph')} />
          <div className="flex justify-end"><button type="button" className="btn-primary text-sm" onClick={() => onAct({ kind: 'addEvidence', evidence: more, note: note.trim() ? `${cm.note}\n${note.trim()}` : '' } as never)}>{t('cr.resend')}</button></div>
        </div>)}
      {viewer === 'worker' && cm.status !== 'needMore' && <p className="text-xs text-muted">{t(`cr.say.${cm.status}` as never)}</p>}
    </div>
  )
}

/** what only the C.A.L.L. team sees: alerts from check-ins and the complaints to act on */
function TeamBox({ arrival, a, today, onAct }: { arrival: string; a: Aftercare; today: string; onAct: (id: string, x: ComplaintAction) => void }) {
  const { t } = useI18n()
  const alerts = teamAlerts(arrival, a.checkins, today)
  return (
    <div className="rounded-2xl border-2 border-dashed border-primary/60 p-3 space-y-2.5">
      <p className="font-semibold text-sm flex items-center gap-2"><Icon name="shield" size={16} className="text-primary" />{t('ac.team.h')}</p>
      <p className="text-xs text-muted">{t('ac.team.d')}</p>
      {alerts.length === 0 ? <p className="text-sm text-ok-fg">{t('ac.team.none')}</p> : (
        <ul className="space-y-1.5">{alerts.map((x, i) => (
          <li key={i} className={`rounded-lg border px-2.5 py-2 text-sm flex items-start gap-2 ${x.kind === 'flag' && (x.flag === 'silent' || x.flag === 'unsafe') ? 'border-danger-line bg-danger-bg text-danger-fg' : 'border-warn-line bg-warn-bg text-warn-fg'}`}>
            <Icon name="alert" size={15} className="mt-0.5 shrink-0" /><span>{x.kind === 'missed' ? t('ac.alert.missed', { d: t(`ac.day.${x.day}` as never) }) : t(`ac.alert.${x.flag}` as never, { d: t(`ac.day.${x.day}` as never) })}</span></li>))}</ul>)}
      {a.complaints.length > 0 && <p className="text-xs font-medium pt-1">{t('ac.team.complaints')}</p>}
      {a.complaints.map((cm) => <ComplaintCard key={cm.id} cm={cm} viewer="team" onAct={(x) => onAct(cm.id, x as ComplaintAction)} />)}
    </div>
  )
}
