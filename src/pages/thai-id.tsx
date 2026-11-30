// The Thai national ID card card (owner, 29 Nov 2026: blueprint items "เลขบัตรประชาชน" and "ถ่ายด้านหน้าบัตรประชาชน"), shown inside
// the job seeker's and the private-person employer's verification cards. It is optional and for Thai citizens only, and it does
// not change the verification levels (full / partial / none). The typed number lives only in this component's state and is
// cleared on save; the photo is read in memory by checkPhotoFile and never kept. Only the last 4 digits and "the photo passed the
// on-device check" are saved (thaiIdStore.ts). The strings (locales/thaiid29.ts) are cast with `as never` until they are registered.
import { useId, useState, type ChangeEvent, type FormEvent } from 'react'
import { useI18n } from '../i18n'
import { useMatch } from '../matchData'
import { cleanThaiId, isThaiId, thaiIdLast4 } from '../domain/match/verify'
import { checkPhotoFile, type PhotoIssue } from '../domain/photoCheck'
import { useIdReview } from '../idReviewStore'
import { useThaiIdStore } from '../thaiIdStore'
import { Icon } from '../components/icons'

/** what is wrong with a typed number, or null when it is a valid Thai ID number */
export function thaiIdProblem(v: string): 'len' | 'check' | null {
  const s = cleanThaiId(v)
  return !/^\d{13}$/.test(s) ? 'len' : isThaiId(s) ? null : 'check'
}

/** @param when show the form (e.g. only for a private-person employer); an already saved record is shown regardless, so it can be removed */
export function ThaiIdCard({ when = true }: { when?: boolean }) {
  const { t } = useI18n()
  const { now } = useMatch()
  const id = useId() // the card can appear twice on one page (seeker and employer), so its ids must not clash
  const { v, save, problem } = useThaiIdStore()
  const [no, setNo] = useState(''), [err, setErr] = useState<'len' | 'check' | null>(null)
  // the result of the photo check only (never the picture itself): null = no photo yet, 'none' = the browser could not read it
  const [photo, setPhoto] = useState<PhotoIssue[] | 'none' | null>(null), [checking, setChecking] = useState(false), [busy, setBusy] = useState(false)
  if (!when && !v) return null
  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = '' // the file input lets go of the picture at once
    if (!f) return
    setChecking(true)
    void checkPhotoFile(f).then((q) => { setPhoto(q ? q.issues : 'none'); setChecking(false) })
  }
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const p = thaiIdProblem(no); setErr(p)
    if (p) return
    setBusy(true)
    const r = await save({ last4: thaiIdLast4(no), photoOk: Array.isArray(photo) && photo.length === 0, at: new Date(now).toISOString() })
    setBusy(false)
    // the full number is dropped from memory once it is saved (or kept for a retry only if saving failed)
    if (!r) { setNo(''); setPhoto(null); setErr(null) }
  }
  const remove = () => { void save(null) }
  return (
    <section className="card-i space-y-2 text-sm" aria-labelledby={`${id}-h`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={`${id}-h`} className="font-semibold flex items-center gap-1.5"><Icon name="user" size={15} className="text-primary" />{t('tid.h' as never)}</h3>
        <span className="chip bg-surface3 text-muted border-line text-xs">{t('tid.opt' as never)}</span>
      </div>
      {v ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className={`chip ${v.photoOk ? 'bg-ok-bg text-ok-fg border-ok-line' : 'bg-surface3 text-muted border-line'}`}>
            <Icon name={v.photoOk ? 'personCheck' : 'user'} size={12} />{t('tid.chip' as never, { d: v.last4 })} · {t((v.photoOk ? 'tid.photoOk' : 'tid.photoNo') as never)}</span>
          <span className="text-xs text-muted">{t('tid.kept' as never)}</span>
          <button type="button" className="btn-ghost text-sm" disabled={busy} onClick={remove}><Icon name="trash" size={14} />{t('tid.remove' as never)}</button>
          <IdReviewBox />
        </div>
      ) : (
        <form className="space-y-2" onSubmit={submit} noValidate>
          <p className="text-muted">{t('tid.lead' as never)}</p>
          <div><label className="block"><span className="label">{t('tid.no' as never)}</span>
            <input id={`${id}-no`} className="input font-mono tracking-wider w-full sm:max-w-[16rem]" inputMode="numeric" autoComplete="off" spellCheck={false} maxLength={17}
              value={no} aria-invalid={!!err} aria-describedby={`${id}-hint${err ? ` ${id}-err` : ''}`} onChange={(e) => { setNo(e.target.value.replace(/[^\d\s-]/g, '')); setErr(null) }} /></label>
            <span id={`${id}-hint`} className="block text-xs text-muted mt-1">{t('tid.hint' as never)}</span>
            {err && <span id={`${id}-err`} role="alert" className="block text-sm text-danger-fg mt-1">{t(`tid.err.${err}` as never)}</span>}</div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="btn-ghost text-sm cursor-pointer"><Icon name="camera" size={15} />{t((photo ? 'tid.photo.again' : 'tid.photo') as never)}
              <input type="file" className="sr-only" accept="image/*" capture="environment" onChange={pick} /></label>
            {checking ? <span className="text-xs text-muted" role="status">{t('tid.photo.busy' as never)}</span>
              : photo === 'none' ? <span className="text-xs text-warn-fg inline-flex items-center gap-1"><Icon name="warn" size={13} />{t('tid.photo.none' as never)}</span>
                : photo && <span role="status" className={`text-xs inline-flex items-center gap-1 ${photo.length ? 'text-warn-fg' : 'text-ok-fg'}`}><Icon name={photo.length ? 'warn' : 'ok'} size={13} />{photo.length ? photo.map((x) => t(`pc.${x}`)).join(' · ') : t('pc.ok')}</span>}
          </div>
          <p className="text-xs text-muted">{t('tid.photo.note' as never)}</p>
          <button type="submit" className="btn-primary text-sm" disabled={busy || checking || !no.trim()}><Icon name="lock" size={15} />{t((busy ? 'tid.busy' : 'tid.save') as never)}</button>
        </form>
      )}
      {problem && <p className="text-sm text-danger-fg" role="alert">{t(problem === 'dbOld' ? 'sh.dbOld' : 'sh.network')}</p>}
    </section>
  )
}

/** optional: send the front of the card for a person on the team to check (SQL 0031); deleted once they decide */
function IdReviewBox() {
  const { t } = useI18n()
  const { status, send, remote } = useIdReview()
  const [res, setRes] = useState<string | null>(null), [busy, setBusy] = useState(false)
  if (!remote) return <p className="basis-full text-xs text-muted">{t('tidr.demo')}</p>
  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    setBusy(true); const r = await send(f); setBusy(false); setRes(r)
  }
  return (
    <div className="basis-full rounded-lg border border-line bg-surface px-3 py-2 space-y-1.5">
      {status === 'pending' ? <p className="text-xs font-semibold text-info-fg">{t('tidr.pending')}</p>
        : status === 'approved' ? <p className="text-xs font-semibold text-ok-fg">{t('tidr.approved')}</p>
        : <>{status === 'rejected' && <p className="text-xs font-semibold text-warn-fg">{t('tidr.rejected')}</p>}
          <p className="text-xs text-muted">{t('tidr.send.d')}</p>
          <label className={`btn-ghost text-sm cursor-pointer ${busy ? 'opacity-60 pointer-events-none' : ''}`}><Icon name="camera" size={15} />{t('tidr.send')}
            <input type="file" className="sr-only" accept="image/*" capture="environment" onChange={(e) => void pick(e)} /></label></>}
      {res && res !== 'ok' && <p role="status" className="text-xs text-danger-fg">{t('tidr.fail')}</p>}
    </div>
  )
}
