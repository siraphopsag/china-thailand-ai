// Proof of progress on the case page (owner, 29 Nov 2026): the worker or the team attaches a training certificate, a test result,
// a ticket, a progress photo or a personal paper to a step; the team accepts it or not; the employer follows along. What each side
// may open is decided by SQL 0033 on the live site; this card only shows it.
import { useState, type ChangeEvent } from 'react'
import { useI18n } from '../i18n'
import { Icon } from '../components/icons'
import { Warn } from '../components/ui'
import { useConfirm } from '../components/confirm'
import { checkPhotoFile } from '../domain/photoCheck'
import type { Case, CaseAction } from '../domain/match/cases'
import { EV_KINDS, MAX_NOTE, SHARED_KINDS, STEP_OF, tickFor, useEvidence, type AddProblem, type EvKind, type Evidence } from '../evidenceStore'
import { useNames } from './match'

const STEPS = ['documents', 'tests', 'training', 'permit', 'departure', 'any'] as const

export function ProgressProof({ c, isSeeker, team, tick }: { c: Case; isSeeker: boolean; team: boolean; tick?: (a: CaseAction) => Promise<unknown> }) {
  const { t } = useI18n()
  const ev = useEvidence(c, true)
  const [ask, askDialog] = useConfirm()
  const view: 'seeker' | 'employer' | 'team' = team ? 'team' : isSeeker ? 'seeker' : 'employer'
  const canAdd = view !== 'employer'
  const groups = STEPS.map((s) => ({ s, items: ev.list.filter((e) => STEP_OF[e.kind] === s) })).filter((g) => g.items.length)
  const decide = async (e: Evidence, ok: boolean, reason: string) => {
    const done = await ev.decide(e.id, ok, reason)
    // passing it ticks the matching item of the case (if the case is at that step and it is not ticked yet)
    const a = done && ok && tick ? tickFor(e.kind, c) : null
    if (a) await tick!(a)
  }
  const remove = async (e: Evidence) => { if (await ask(t('ev.del.confirm'), { yes: t('ev.del'), danger: true })) await ev.remove(e.id) }
  return (
    <section className="card !p-4 space-y-3" aria-labelledby="ev-h">
      {askDialog}
      <div><h2 id="ev-h" className="h2 flex items-center gap-2"><Icon name="camera" size={18} className="text-primary" />{t('ev.h')}</h2>
        <p className="text-xs text-muted mt-1">{t(`ev.d.${view}`)}</p></div>
      {!ev.remote && <p className="text-xs text-muted flex items-center gap-1.5"><Icon name="info" size={13} />{t('ev.demo')}</p>}
      {ev.problem && <Warn>{t(ev.problem === 'dbOld' ? 'ev.err.dbOld' : 'sh.network')}</Warn>}
      {canAdd && !ev.problem && <AddProof onAdd={(k, f, n) => ev.add(k, f, n, view === 'seeker')} />}
      {ev.loaded && ev.list.length === 0 && !ev.problem && <p className="text-sm text-muted">{t('ev.none')}</p>}
      {groups.map((g) => (
        <div key={g.s} className="space-y-1.5">
          <h3 className="text-xs font-semibold text-muted uppercase tracking-wide">{t(`ev.step.${g.s}`)}</h3>
          <ul className="space-y-2">{g.items.map((e) => <ProofRow key={e.id} e={e} view={view} onDecide={(ok, r) => void decide(e, ok, r)} onRemove={() => void remove(e)} />)}</ul>
        </div>))}
    </section>
  )
}

function AddProof({ onAdd }: { onAdd: (k: EvKind, f: File, note: string) => Promise<AddProblem | null> }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<EvKind>('training')
  const [file, setFile] = useState<File | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [res, setRes] = useState<AddProblem | 'pick' | 'ok' | null>(null)
  const [quality, setQuality] = useState<string[] | null>(null)
  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null; e.target.value = ''
    setFile(f); setRes(null); setQuality(null)
    // a first check of the photo, on this device (blurry, dark, too small)
    if (f) void checkPhotoFile(f).then((q) => setQuality(q ? q.issues : null))
  }
  const send = async () => {
    if (!file) { setRes('pick'); return }
    setBusy(true); const r = await onAdd(kind, file, note); setBusy(false)
    if (r) { setRes(r); return }
    setRes('ok'); setFile(null); setNote(''); setQuality(null)
  }
  if (!open) return <button type="button" className="btn-soft text-sm" onClick={() => setOpen(true)}><Icon name="plus" size={15} />{t('ev.add')}</button>
  return (
    <div className="rounded-xl border border-line p-3 space-y-2.5">
      <label className="block space-y-1 text-sm"><span className="font-medium">{t('ev.kind')}</span>
        <select className="input w-full" value={kind} onChange={(e) => setKind(e.target.value as EvKind)}>
          {STEPS.map((s) => <optgroup key={s} label={t(`ev.step.${s}`)}>{EV_KINDS.filter((k) => STEP_OF[k] === s).map((k) => <option key={k} value={k}>{t(`ev.k.${k}`)}{SHARED_KINDS.includes(k) ? '' : ` · ${t('ev.privateMark')}`}</option>)}</optgroup>)}
        </select></label>
      {!SHARED_KINDS.includes(kind) && <p className="text-xs text-muted flex items-center gap-1.5"><Icon name="lock" size={13} />{t('ev.private')}</p>}
      <label className="btn-ghost text-sm cursor-pointer"><Icon name="camera" size={15} />{file ? file.name.slice(0, 40) : t('ev.file')}
        <input type="file" className="sr-only" accept="image/*,application/pdf" onChange={pick} /></label>
      {quality && <p className={`text-xs flex items-center gap-1 ${quality.length ? 'text-warn-fg' : 'text-ok-fg'}`}><Icon name={quality.length ? 'warn' : 'ok'} size={13} />{quality.length ? quality.map((q) => t(`pc.${q}` as never)).join(' · ') : t('pc.ok')}</p>}
      <label className="block space-y-1 text-sm"><span className="font-medium">{t('ev.note')}</span>
        <input className="input w-full" maxLength={MAX_NOTE} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('ev.note.ph')} /></label>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-primary text-sm" disabled={busy} onClick={() => void send()}><Icon name="send" size={15} />{t(busy ? 'ev.sending' : 'ev.send')}</button>
        <button type="button" className="btn-ghost text-sm" onClick={() => setOpen(false)}>{t('cr.cancel')}</button>
      </div>
      {res && <p role="status" className={`text-sm ${res === 'ok' ? 'text-ok-fg' : 'text-danger-fg'}`}>{t(res === 'ok' ? 'ev.sent' : `ev.err.${res}`)}</p>}
    </div>
  )
}

function ProofRow({ e, view, onDecide, onRemove }: { e: Evidence; view: 'seeker' | 'employer' | 'team'; onDecide: (ok: boolean, reason: string) => void; onRemove: () => void }) {
  const { t } = useI18n()
  const N = useNames()
  const [no, setNo] = useState(false)
  const [reason, setReason] = useState('')
  const hidden = view === 'employer' && !e.shared
  const img = e.url && e.mime.startsWith('image/')
  const chip = e.status === 'ok' ? 'bg-ok-bg text-ok-fg border-ok-line' : e.status === 'rejected' ? 'bg-danger-bg text-danger-fg border-danger-line' : 'bg-warn-bg text-warn-fg border-warn-line'
  return (
    <li className="rounded-xl border border-line bg-surface p-2.5 text-sm flex gap-3">
      <div className="w-16 h-16 shrink-0 rounded-lg border border-line bg-surface3 grid place-items-center overflow-hidden">
        {hidden ? <Icon name="lock" size={20} className="text-muted" /> : img ? <a href={e.url!} target="_blank" rel="noopener noreferrer"><img src={e.url!} alt={t(`ev.k.${e.kind}`)} className="w-16 h-16 object-cover" referrerPolicy="no-referrer" /></a>
          : <Icon name="documents" size={20} className="text-muted" />}
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-semibold">{t(`ev.k.${e.kind}`)}</p>
        <p className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className={`chip ${chip}`}>{e.status === 'rejected' ? (e.reason ? t('ev.st.rejected', { r: e.reason }) : t('ev.st.rejectedNo')) : t(`ev.st.${e.status}`)}</span>
          <span className="text-muted">{t(e.byWorker ? 'ev.by.worker' : 'ev.by.team')} · {N.dayTime(Date.parse(e.at))}</span></p>
        {e.note && <p className="text-xs break-words">{e.note}</p>}
        {hidden ? <p className="text-xs text-muted">{t('ev.private')}</p>
          : e.url && !img ? <a href={e.url} target="_blank" rel="noopener noreferrer" className="text-xs text-primary underline underline-offset-4">{t('ev.open')} ({t('ev.pdf')})</a>
          : !e.url && e.mime === 'application/pdf' ? <p className="text-xs text-muted">{t('ev.pdf')}{e.name ? ` · ${e.name}` : ''}</p> : null}
        <div className="flex flex-wrap gap-2 pt-0.5">
          {view === 'team' && e.status === 'pending' && !no && <>
            <button type="button" className="btn-primary !min-h-[32px] !px-3 text-xs" onClick={() => onDecide(true, '')}><Icon name="ok" size={13} />{t('ev.ok')}</button>
            <button type="button" className="btn-ghost !min-h-[32px] !px-3 text-xs text-danger-fg" onClick={() => setNo(true)}>{t('ev.no')}</button></>}
          {view !== 'employer' && <button type="button" className="btn-ghost !min-h-[32px] !px-3 text-xs" onClick={onRemove}><Icon name="trash" size={13} />{t('ev.del')}</button>}
        </div>
        {no && <div className="space-y-1.5 pt-1">
          <label className="block text-xs space-y-1"><span className="font-medium">{t('ev.reason')}</span>
            <input className="input w-full" maxLength={200} value={reason} onChange={(x) => setReason(x.target.value)} placeholder={t('ev.reason.ph')} /></label>
          <div className="flex gap-2"><button type="button" className="btn btn-danger !min-h-[32px] !px-3 text-xs" onClick={() => { setNo(false); onDecide(false, reason) }}>{t('ev.noGo')}</button>
            <button type="button" className="btn-ghost !min-h-[32px] !px-3 text-xs" onClick={() => setNo(false)}>{t('cr.cancel')}</button></div>
        </div>}
      </div>
    </li>
  )
}
