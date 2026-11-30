// My account's standing and the team's list (owner, 29 Nov 2026: the purple stars of the blueprint; chosen: stars and warnings
// kept apart, the person can explain, a person on the team decides).
import { useState } from 'react'
import { useI18n } from '../i18n'
import { useMatch } from '../matchData'
import { useAuth } from '../auth'
import { Icon } from '../components/icons'
import { Warn } from '../components/ui'
import { aiChatReport } from '../ai/client'
import type { AiResponse, AiTriage } from '../ai/spec'
import { ME, MY_EMPLOYER } from '../domain/match/types'
import { WARN_LIMIT, recentWarnings, reviewReasons } from '../domain/match/standing'
import { useStanding, useTeamStanding, type AppealResult } from '../standingStore'
import { EmployerRating, FalseButton, WorkerRating } from './aftercare'
import { useNames } from './match'
import { useConfirm } from '../components/confirm'
import { useTeamIdReviews } from '../idReviewStore'

/** stars (from the people I worked with), warnings (x of 3 in 180 days) and a way to explain to the team */
export function StandingCard() {
  const { t } = useI18n()
  const N = useNames()
  const { st, limitNow } = useMatch()
  const { warnings, appeals, suspended, problem, sendAppeal } = useStanding()
  const [text, setText] = useState('')
  const [res, setRes] = useState<AppealResult | null>(null)
  const recent = recentWarnings(warnings, limitNow)
  const open = appeals.filter((a) => a.status === 'open').length
  const flagged = reviewReasons({ warnings: recent.length, stars: [], appeals: 0 }).length > 0
  const send = async () => { const r = await sendAppeal(text); setRes(r); if (r === 'ok') setText('') }
  return (
    <section className="card space-y-4 cat-safe" aria-labelledby="sd-h">
      <h2 id="sd-h" className="h2 flex items-center gap-2.5"><span className="cat-ic w-9 h-9" aria-hidden><Icon name="shield" size={18} /></span>{t('sd.h')}</h2>
      {problem && <Warn>{t(problem === 'dbOld' ? 'sh.dbOld' : 'sh.network')}</Warn>}
      {suspended ? <Warn tone="danger">{t('sd.suspended')}</Warn> : flagged ? <Warn>{t('sd.review')}</Warn> : null}
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="rounded-xl bg-surface3/60 p-3 space-y-1.5">
          <p className="text-sm font-semibold flex items-center gap-1.5"><Icon name="star" size={15} className="er-gold" />{t(st.role === 'employer' ? 'sd.stars.emp' : 'sd.stars.wrk')}</p>
          {st.role === 'employer' ? <EmployerRating employerId={MY_EMPLOYER} /> : <WorkerRating seekerId={ME} />}
          <p className="text-xs text-muted">{t('sd.blind')}</p>
        </div>
        <div className="rounded-xl bg-surface3/60 p-3 space-y-1.5">
          <p className="text-sm font-semibold flex items-center gap-1.5"><Icon name="alert" size={15} className={recent.length ? 'text-warn-fg' : 'text-muted'} />{t('sd.warn')}
            <span className={`ml-auto chip text-xs ${recent.length >= WARN_LIMIT ? 'bg-danger-bg text-danger-fg border-danger-line' : recent.length ? 'bg-warn-bg text-warn-fg border-warn-line' : 'bg-surface border-line'}`}>{t('sd.warnN', { n: recent.length })}</span></p>
          {recent.length === 0 ? <p className="text-sm text-muted">{t('sd.warn.none')}</p>
            : <ul className="space-y-1 text-sm">{recent.slice(0, 5).map((w, i) => <li key={i} className="flex items-start gap-1.5"><Icon name="warn" size={14} className="text-warn-fg mt-0.5 shrink-0" /><span>{t(`sd.k.${w.kind}` as never)} <span className="text-xs text-muted">· {N.day(w.at)}</span></span></li>)}</ul>}
          <p className="text-xs text-muted">{t('sd.warn.d')}</p>
        </div>
      </div>
      {/* the person explains before anyone decides (PDPA s.37(4) / PIPL art. 24: no decision by the system alone) */}
      <details className="hp-qa">
        <summary><span className="cat-ic" aria-hidden><Icon name="chat" size={15} /></span><span className="min-w-0">{t('sd.appeal')}</span><Icon name="down" size={18} className="hp-chev" /></summary>
        <div className="px-4 pb-4 space-y-2">
          <p className="text-sm text-muted">{t('sd.appeal.d')}</p>
          <label className="sr-only" htmlFor="sd-appeal">{t('sd.appeal')}</label>
          <textarea id="sd-appeal" className="input w-full min-h-[96px]" maxLength={500} value={text} onChange={(e) => { setText(e.target.value); setRes(null) }} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted">{open > 0 && t('sd.appeal.open', { n: open })}</span>
            <button type="button" className="btn-primary" disabled={text.trim().length === 0} onClick={() => void send()}><Icon name="send" size={15} />{t('sd.appeal.send')}</button>
          </div>
          <p role="status" className={`text-sm ${res === 'ok' ? 'text-ok-fg' : 'text-danger-fg'}`}>{res && t(res === 'ok' ? 'sd.appeal.sent' : res === 'short' ? 'sd.appeal.short' : res === 'contact' ? 'sd.appeal.contact' : res === 'many' ? 'sd.appeal.many' : 'sh.network')}</p>
        </div>
      </details>
    </section>
  )
}

/** the team's tab in the back office: accounts to look at, and reported chat messages (with the AI's reading on request) */
export function TeamStanding() {
  const { t, lang } = useI18n()
  const N = useNames()
  const { isAdmin } = useAuth()
  const { rows, reports, problem, decideReport, decideAccount, markFalse, remote } = useTeamStanding(true)
  const { limitNow } = useMatch()
  const [falseFail, setFalseFail] = useState(false)
  // suspending is a heavy step: the team confirms it first, and is told how to undo it (found testing, 29 Nov 2026)
  const [ask, askDialog] = useConfirm()
  const suspendOrRestore = async (userId: string, suspend: boolean) => {
    if (!(await ask(t(suspend ? 'sd.adm.suspend.confirm' : 'sd.adm.restore.confirm'), { yes: t(suspend ? 'sd.adm.suspend' : 'sd.adm.restore'), danger: suspend }))) return
    await decideAccount(userId, suspend)
  }
  const [ai, setAi] = useState<Record<string, AiResponse<AiTriage> | 'busy'>>({})
  const read = async (id: string, body: string) => { setAi((m) => ({ ...m, [id]: 'busy' })); const r = await aiChatReport(body, lang); setAi((m) => ({ ...m, [id]: r })) }
  return (
    <div className="space-y-4">
      {askDialog}
      {!remote && <Warn tone="info">{t('sd.adm.demo')}</Warn>}
      {problem && <Warn>{t(problem === 'dbOld' ? 'sh.dbOld' : 'sh.network')}</Warn>}
      <section className="space-y-2" aria-labelledby="sd-adm-h">
        <h2 id="sd-adm-h" className="h2">{t('sd.adm.tab')}</h2>
        <p className="text-sm text-muted">{t('sd.adm.d')}</p>
        {rows.length === 0 ? <p className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-muted">{t('sd.adm.none')}</p> : (
          <ul className="space-y-2">{rows.map((r) => (
            <li key={r.userId} className="rounded-xl border border-line bg-surface px-4 py-3 text-sm space-y-2">
              <p className="font-semibold">{t('sd.adm.who', { name: r.name || '—', role: r.role ? t(r.role === 'employer' ? 'm.role.employer' : 'm.role.seeker') : '—' })}</p>
              <p className="flex flex-wrap gap-1.5 text-xs">
                <span className="chip bg-warn-bg text-warn-fg border-warn-line">{t('sd.warn')} {r.warnings}/{WARN_LIMIT}</span>
                {r.eN > 0 && <span className="chip bg-surface3 border-line"><Icon name="star" size={11} className="er-gold" />{r.eAvg?.toFixed(1)} · {r.eN}</span>}
                {r.wN > 0 && <span className="chip bg-surface3 border-line"><Icon name="star" size={11} className="er-gold" />{r.wAvg?.toFixed(1)} · {r.wN}</span>}
                {r.appeals > 0 && <span className="chip bg-info-bg text-info-fg border-info-line">{t('sd.appeal.open', { n: r.appeals })}</span>}
                {r.suspended && <span className="chip bg-danger-bg text-danger-fg border-danger-line">{t('sd.adm.suspended')}</span>}
              </p>
              {!!r.warningList?.length && <ul className="space-y-0.5 text-xs">{recentWarnings(r.warningList, limitNow).slice(0, 5).map((w, i) => <li key={i} className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5"><Icon name="warn" size={12} className="text-warn-fg shrink-0" /><span className="min-w-0">{t(`sd.k.${w.kind}` as never)}</span>{w.from && <span className="chip bg-surface3 border-line whitespace-nowrap shrink-0">{t(`fr.from.${w.from}` as never)}</span>}<span className="text-muted whitespace-nowrap">· {N.day(w.at)}</span></li>)}</ul>}
              {!!r.appealTexts?.length && <div className="space-y-1">{r.appealTexts.map((a, i) => <blockquote key={i} className="rounded-lg border-l-4 border-info-line bg-info-bg/40 px-3 py-1.5 text-sm whitespace-pre-wrap break-words">{a.body}<span className="block text-xs text-muted">{N.dayTime(Date.parse(a.at))}</span></blockquote>)}</div>}
              {isAdmin && <div className="flex flex-wrap gap-2">
                {r.appeals > 0 && <button type="button" className="btn-ghost text-sm" onClick={() => void decideAccount(r.userId, null)}>{t('sd.adm.seen')}</button>}
                <button type="button" className={`${r.suspended ? 'btn-ghost' : 'btn btn-danger'} text-sm`} onClick={() => void suspendOrRestore(r.userId, !r.suspended)}>{t(r.suspended ? 'sd.adm.restore' : 'sd.adm.suspend')}</button>
              </div>}
            </li>))}</ul>)}
      </section>
      <TeamIdReviews />
      <section className="space-y-2" aria-labelledby="sd-rep-h">
        <h2 id="sd-rep-h" className="h2">{t('sd.adm.reports')}</h2>
        {falseFail && <Warn>{t('fr.fail')}</Warn>}
        {reports.length === 0 ? <p className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-muted">{t('sd.adm.reports.none')}</p> : (
          <ul className="space-y-2">{reports.map((r) => { const a = ai[r.id]; return (
            <li key={r.id} className="rounded-xl border border-line bg-surface px-4 py-3 text-sm space-y-2">
              <p className="whitespace-pre-wrap break-words">“{r.body}”</p>
              <p className="flex flex-wrap gap-1.5 text-xs">{r.kinds.map((k) => <span key={k} className="chip bg-warn-bg text-warn-fg border-warn-line">{t(`sd.risk.${k}` as never)}</span>)}<span className="text-muted">{N.dayTime(Date.parse(r.at))}</span></p>
              {a && a !== 'busy' && a.ok && <div className="rounded-lg bg-surface3/60 p-2 text-xs space-y-1"><p className="font-semibold flex items-center gap-1"><Icon name="ai" size={12} />{t(`sd.ai.${a.result.level}` as never)}</p><ul className="list-disc pl-4">{a.result.reasons.map((x) => <li key={x}>{x}</li>)}</ul></div>}
              {a && a !== 'busy' && !a.ok && <p className="text-xs text-danger-fg">{t('sh.network')}</p>}
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-ghost text-sm" disabled={a === 'busy'} onClick={() => void read(r.id, r.body)}><Icon name="ai" size={14} />{t('sd.adm.ai')}</button>
                <button type="button" className="btn btn-danger text-sm" onClick={() => void decideReport(r.id, true)}>{t('sd.adm.uphold')}</button>
                <button type="button" className="btn-ghost text-sm" onClick={() => void decideReport(r.id, false)}>{t('sd.adm.dismiss')}</button>
                <FalseButton onConfirm={async () => setFalseFail(!(await markFalse(r.id)))} />
              </div>
            </li>) })}</ul>)}
      </section>
    </div>
  )
}

/** the team: Thai ID card photos waiting for a person to check; the photo is deleted as soon as one decides (SQL 0031) */
function TeamIdReviews() {
  const { t } = useI18n()
  const N = useNames()
  const { isAdmin } = useAuth()
  const { rows, problem, decide, remote } = useTeamIdReviews(true)
  if (!remote) return null
  return (
    <section className="space-y-2" aria-labelledby="tidr-h">
      <h2 id="tidr-h" className="h2">{t('tidr.adm.h')}</h2>
      <p className="text-sm text-muted">{t('tidr.adm.d')}</p>
      {problem && <Warn>{t(problem === 'dbOld' ? 'sh.dbOld' : 'sh.network')}</Warn>}
      {rows.length === 0 ? <p className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-muted">{t('tidr.adm.none')}</p> : (
        <ul className="space-y-2">{rows.map((r) => (
          <li key={r.userId} className="rounded-xl border border-line bg-surface px-4 py-3 text-sm space-y-2">
            <p className="font-semibold">{r.name || '—'} <span className="text-xs text-muted font-normal">· {N.dayTime(Date.parse(r.at))}</span></p>
            <p className="text-xs">{t('tidr.adm.last4', { n: r.last4 })}</p>
            {r.url && <img src={r.url} alt="" className="max-h-64 rounded-lg border border-line" referrerPolicy="no-referrer" />}
            {isAdmin && <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-primary text-sm" onClick={() => void decide(r.userId, true)}><Icon name="ok" size={14} />{t('tidr.adm.ok')}</button>
              <button type="button" className="btn btn-danger text-sm" onClick={() => void decide(r.userId, false)}>{t('tidr.adm.no')}</button>
            </div>}
          </li>))}</ul>)}
    </section>
  )
}
