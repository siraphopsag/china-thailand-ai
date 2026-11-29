// v2 model (owner, Nov 2026) parts of the case page: arrival confirmed by both sides (with the alert when one side is late) and
// (the worker's document scans moved to the proof of progress card, caseEvidence.tsx, 29 Nov 2026).
import { useI18n } from '../i18n'
import { NavLink } from '../store'
import { useMatch } from '../matchData'
import { localDay } from '../domain/match/logic'
import { arrivalAlert, arrivalPending, type Case, type CaseAction } from '../domain/match/cases'
import { Icon } from '../components/icons'
import { Warn } from '../components/ui'
import { useNames } from './match'

/** the two arrival confirmations, the worker's button and the alert */
export function ArrivalBox({ c, isSeeker, run, busy, ask }: { c: Case; isSeeker: boolean; run: (a: CaseAction, done?: string) => Promise<boolean>; busy: boolean; ask: (q: string, o: { yes: string }) => Promise<boolean> }) {
  const { t } = useI18n()
  const N = useNames()
  const { now } = useMatch()
  if (!c.steps.departure) return null
  const pending = arrivalPending(c)
  const alert = arrivalAlert(c, localDay(new Date(now).toISOString()))
  const confirm = async () => { if (await ask(t('ar.seeker.ask'), { yes: t('ar.seeker.yes') })) void run({ kind: 'seekerArrived' }, t('ar.seeker.done')) }
  return (
    <div className="space-y-2 border-t border-line pt-2" aria-labelledby="ar-h">
      <h3 id="ar-h" className="font-semibold text-sm">{t('ar.h')}</h3>
      <ul className="text-sm space-y-1">
        <li className={`flex items-center gap-2 ${c.seekerArrived ? 'text-ok-fg' : 'text-muted'}`}><Icon name={c.seekerArrived ? 'squareCheck' : 'square'} size={16} />{c.seekerArrived ? t('ar.seeker.on', { d: N.dayTime(Date.parse(c.seekerArrived)) }) : t('ar.seeker.wait')}</li>
        <li className={`flex items-center gap-2 ${c.steps.arrived ? 'text-ok-fg' : 'text-muted'}`}><Icon name={c.steps.arrived ? 'squareCheck' : 'square'} size={16} />{c.steps.arrived ? t('ar.employer.on', { d: N.dayTime(Date.parse(c.steps.arrived)) }) : t('ar.employer.wait')}</li>
      </ul>
      {!pending && <p className="text-sm font-medium text-ok-fg flex items-center gap-1.5"><Icon name="ok" size={16} />{t('ar.both')}</p>}
      {alert && <Warn tone="danger"><b>{t('ar.alert.h')}</b> {t(`ar.alert.${alert}` as never)} {isSeeker && <NavLink to="sos" className="underline underline-offset-4 font-medium">{t('hp.open')}</NavLink>}</Warn>}
      {isSeeker && !c.seekerArrived && <button type="button" className="btn-primary" disabled={busy} onClick={confirm}><Icon name="ok" size={16} />{busy ? t('m.ask.busy') : t('ar.seeker.yes')}</button>}
    </div>
  )
}
