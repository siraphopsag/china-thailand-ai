// The post form one step at a time (owner, 29 Nov 2026: "everything is piled up on one side, and people skip the job details —
// they fill in the company and the position, scroll down and post"). One topic per step with Back and Next (Next waits for the
// required fields of that step); beside it, what job seekers will see and how complete the post is, each part a link to its step.
import type { ReactNode } from 'react'
import { useI18n } from '../i18n'
import { Icon, type IconName } from '../components/icons'

export const POST_STEPS = ['job', 'skills', 'lang', 'pay', 'hours', 'contract', 'place', 'review'] as const
export type PostStep = (typeof POST_STEPS)[number]
export const STEP_META: Record<PostStep, { icon: IconName; title: string; cat?: 'pay' | 'time' | 'home' | 'doc' | 'place' | 'people' | 'lang'; req: boolean }> = {
  job: { icon: 'business', title: 'pf.g.job', cat: 'people', req: true },
  skills: { icon: 'employment', title: 'pf.g.skills', cat: 'lang', req: true },
  lang: { icon: 'language', title: 'pf.g.lang', cat: 'lang', req: true },
  pay: { icon: 'funding', title: 'pf.g.pay', cat: 'pay', req: true },
  hours: { icon: 'clock', title: 'pw.g.hours', cat: 'time', req: true },
  contract: { icon: 'calendar', title: 'pf.g.contract', cat: 'doc', req: true },
  place: { icon: 'pin', title: 'pw.g.place', cat: 'place', req: false },
  review: { icon: 'globe', title: 'pw.g.review', req: false },
}
/** which step holds a field (to open the right step when a check finds a problem) */
export const STEP_OF_FIELD: Record<string, PostStep> = {
  'emp-company': 'job', 'emp-position': 'job', 'emp-headcount': 'job', 'emp-employment': 'job', 'emp-years': 'job', 'emp-skills': 'skills',
  'emp-langs': 'lang', 'emp-edu': 'lang', 'emp-salary': 'pay', 'emp-hours': 'hours', 'emp-start': 'contract', 'emp-area': 'place', 'emp-details': 'place',
}
/** the required steps still missing something, in order */
export const missingSteps = (need: Partial<Record<PostStep, boolean>>) => POST_STEPS.filter((k) => need[k])

/** the row of steps: done ones ticked, the current one named; any can be opened */
export function StepRow({ at, need, visited, onGo }: { at: PostStep; need: Partial<Record<PostStep, boolean>>; visited: Set<PostStep>; onGo: (k: PostStep) => void }) {
  const { t } = useI18n()
  const i = POST_STEPS.indexOf(at)
  return (
    <nav aria-label={t('pw.steps')} className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
      <p className="text-sm text-muted">{t('pw.step', { n: i + 1, total: POST_STEPS.length })} · <b className="text-ink">{t(STEP_META[at].title as never)}</b></p>
      <ol className="flex flex-wrap gap-1 sm:gap-1.5">{POST_STEPS.map((k, j) => {
        const cur = k === at, ok = visited.has(k) && !need[k], bad = visited.has(k) && !!need[k] && !cur
        return (
          <li key={k}><button type="button" onClick={() => onGo(k)} aria-current={cur ? 'step' : undefined} title={t(STEP_META[k].title as never)} aria-label={`${j + 1}. ${t(STEP_META[k].title as never)}`}
            className={`h-8 min-w-8 px-1.5 text-xs sm:h-9 sm:min-w-9 sm:px-2 sm:text-sm rounded-full border font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${cur ? 'border-primary bg-primary/10 text-primary' : ok ? 'border-ok-line bg-ok-bg text-ok-fg' : bad ? 'border-warn-line bg-warn-bg text-warn-fg' : 'border-line text-muted hover:bg-surface3'}`}>
            {ok && !cur ? <Icon name="check" size={15} /> : bad ? <Icon name="warn" size={14} /> : j + 1}
            {cur && <span className="hidden sm:inline">{t(STEP_META[k].title as never)}</span>}
          </button></li>)
      })}</ol>
    </nav>
  )
}

/** one step's card */
export function StepPart({ k, children, onSample }: { k: PostStep; children: ReactNode; /** fills this step only with sample answers (owner, 1 Dec 2026) */ onSample?: () => void }) {
  const { t } = useI18n()
  const m = STEP_META[k]
  return (
    <section className={`fold fold-open ${k === 'review' ? 'fold-final' : ''} ${m.cat ? `cat-${m.cat}` : ''}`} aria-labelledby={`pw-${k}`}>
      <div className="fold-bar !min-h-0 !cursor-default hover:!bg-transparent">
        <span className="fold-ic" aria-hidden><Icon name={m.icon} size={18} /></span>
        <span className="min-w-0 flex-1">
          <h3 id={`pw-${k}`} className="m-0 flex flex-wrap items-center gap-x-2 font-semibold">{t(m.title as never)}{m.req ? <span className="fold-req">{t('m.req')}</span> : k !== 'review' && <span className="fold-req">{t('pw.optional')}</span>}</h3>
          <span className="block text-xs text-muted">{t(`pw.lead.${k}` as never)}</span>
        </span>
        {onSample && <button type="button" className="pw-sample" onClick={onSample} title={t('sf.d')}><Icon name="wand" size={15} /><span>{t('sf.go')}</span></button>}
      </div>
      <div className="fold-body">{children}</div>
    </section>
  )
}

export interface PreviewData { position: string; company: string; place: string; pay: string | null; hours: string | null; days: string | null; start: string | null; langs: string[]; chips: string[]; people: string }
/** what job seekers will see on the board, as it is filled in */
export function PostPreview({ d }: { d: PreviewData }) {
  const { t } = useI18n()
  const notSaid = <span className="text-warn-fg">{t('pw.notSaid')}</span>
  const row = (icon: IconName, label: string, v: ReactNode) => <li className="flex items-start gap-2"><Icon name={icon} size={15} className="text-muted mt-0.5 shrink-0" /><span className="min-w-0"><span className="text-muted">{label}: </span>{v}</span></li>
  return (
    <section className="card !p-4 space-y-2" aria-labelledby="pw-prev">
      <h3 id="pw-prev" className="text-xs font-semibold text-muted uppercase tracking-wide">{t('pw.preview.h')}</h3>
      <div><p className="font-bold text-lg leading-snug break-words">{d.position || <span className="text-muted">{t('pw.preview.position')}</span>}</p>
        <p className="text-sm text-muted break-words">{d.company || '—'} · {d.place}</p></div>
      <ul className="text-sm space-y-1">
        {row('funding', t('pw.preview.pay'), d.pay ?? notSaid)}
        {row('clock', t('pw.preview.hours'), d.hours || d.days ? [d.hours, d.days].filter(Boolean).join(' · ') : notSaid)}
        {row('calendar', t('pw.preview.start'), d.start ?? notSaid)}
        {row('language', t('pw.preview.lang'), d.langs.length ? d.langs.join(' · ') : notSaid)}
        {row('users', t('pw.preview.people'), d.people)}
      </ul>
      {d.chips.length > 0 && <p className="flex flex-wrap gap-1.5">{d.chips.map((c) => <span key={c} className="chip bg-surface3 border-line text-xs">{c}</span>)}</p>}
    </section>
  )
}

/** how complete the post is: the required parts, each a link to its step */
export function Completeness({ need, onGo }: { need: Partial<Record<PostStep, boolean>>; onGo: (k: PostStep) => void }) {
  const { t } = useI18n()
  const req = POST_STEPS.filter((k) => STEP_META[k].req), done = req.filter((k) => !need[k]).length
  return (
    <section className="card !p-4 space-y-2" aria-labelledby="pw-full">
      <div className="flex items-baseline justify-between gap-2"><h3 id="pw-full" className="font-semibold">{t('pw.full.h')}</h3><span className="text-sm text-muted">{t('pw.full.n', { n: done, total: req.length })}</span></div>
      <div className="h-2 rounded-full bg-surface3 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={req.length} aria-valuenow={done} aria-label={t('pw.full.h')}>
        <div className="h-full rounded-full bg-ok-fg transition-all" style={{ width: `${Math.round((done / req.length) * 100)}%` }} /></div>
      {/* short computer screens (a 1440×820 laptop): the list goes in two columns and the note hides, so the step still fits without scrolling */}
      {/* owner, 30 Nov 2026: the two-column list broke "go fill in" over two lines — now one pill per part; a part still to fill is
          outlined in the brand colour and opens its step */}
      <ul className="flex flex-wrap gap-1.5">{req.map((k) => (
        <li key={k}><button type="button" onClick={() => onGo(k)} className={`pw-part ${need[k] ? 'is-todo' : 'is-done'}`} aria-label={need[k] ? `${t(STEP_META[k].title as never)} · ${t('pw.full.go')}` : undefined}>
          <Icon name={need[k] ? 'square' : 'squareCheck'} size={13} />
          <span>{t(STEP_META[k].title as never)}</span>
        </button></li>))}</ul>
      <p className="text-xs text-muted [@media(max-height:900px)]:hidden">{done === req.length ? t('pw.full.ok') : t('pw.full.why')}</p>
    </section>
  )
}
