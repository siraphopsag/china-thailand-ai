// The parts of a post's page (owner, 28 Nov 2026: "the page looks plain, as if there were nothing — show the information in an
// interesting, easy way for every kind of user"). Laid out like a job site: a header with the shop's picture, the title, the pay
// and the main badges; tiles with the key facts; the job, what is needed, pay and conditions, the place on a small map and the
// company in their own sections; a safety box; the release rings as one small bar (in full for the post's own employer).
import { useState, type ReactNode } from 'react'
import { useI18n } from '../i18n'
import { NavLink } from '../store'
import { LANG_LEVELS, LEVELS, type Benefit, type Level, type Post } from '../domain/match/types'
import { hoursADay } from '../domain/match/postExtras'
import { minMonthlyWage, wageWarning } from '../domain/match/minwage'
import { reviewSummary } from '../domain/match/aftercare'
import type { Schedule } from '../domain/match/release'
import { useReviews } from '../aftercareStore'
import { useEmployerAbout, useMyBusiness } from '../profileStore'
import { useMedia } from '../mediaStore'
import { GeoMap } from '../components/geomap'
import { WorkplaceMap } from '../components/workplaceMap'
import { City3DLauncher } from '../components/city3dLauncher'
import { Icon, type IconName } from '../components/icons'
import { SaveButton } from '../components/saveButton'
import { ReachRings, VerifyTick, useNames } from './match'
import { ReportButton } from './safety'
import { MIN_REVIEWS } from '../domain/match/standing'

const BEN_ICON: Record<Benefit, IconName> = { housing: 'home', meals: 'meals', insurance: 'shield', workDocs: 'documents' }
/** the topic colour of a line by its icon (owner, 29 Nov 2026) */
const ICON_CAT: Partial<Record<IconName, string>> = { clock: 'cat-time', calendar: 'cat-time', funding: 'cat-pay', home: 'cat-home', meals: 'cat-home', documents: 'cat-doc', pin: 'cat-place' }
const BEN_CAT: Record<Benefit, string> = { housing: 'cat-home', meals: 'cat-home', insurance: 'cat-safe', workDocs: 'cat-doc' }
const tone = (s: string) => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % 6 }
/** whose photos: mine, another employer's account, or none (sample employers have no account) */
const ownerOf = (p: Post, mine: boolean) => (mine ? 'me' : p.employerId)

/** a section card with an icon heading */
export type Cat = 'pay' | 'time' | 'home' | 'safe' | 'doc' | 'place' | 'people' | 'lang'
export function Sec({ id, icon, title, children, aside, cat = 'doc' }: { id: string; icon: IconName; title: string; children: ReactNode; aside?: ReactNode; cat?: Cat }) {
  return (
    <section className={`card space-y-4 cat-${cat}`} aria-labelledby={id}>
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 id={id} className="h2 flex items-center gap-2.5"><span className="cat-ic w-9 h-9" aria-hidden><Icon name={icon} size={18} /></span>{title}</h2>{aside}</div>
      {children}
    </section>
  )
}

/** the top of the page: cover strip, the shop's picture, the title, the company, the pay and the badges */
export function PostHero({ p, mine, badges, notice, below, applyTo }: { p: Post; mine: boolean; badges: ReactNode; notice?: ReactNode; below?: ReactNode; applyTo?: string }) {
  const { t } = useI18n()
  const N = useNames()
  const { media } = useMedia(ownerOf(p, mine))
  const s = reviewSummary(useReviews(p.employerId))
  const k = tone(p.company)
  void applyTo // phones: applying is in the bar fixed at the bottom of the screen (post.tsx)
  return (
    // the job first, not the employer (owner, 1 Dec 2026: "it looks like the poster's profile, not like applying"): no cover and no
    // large logo; the company is one small line under the title
    <section className="card pp-head space-y-3" aria-labelledby="pp-h1">
      <div className="flex items-start justify-between gap-3">
        <h1 id="pp-h1" className="text-2xl sm:text-3xl font-bold leading-tight break-words min-w-0">{p.position}</h1>
        <SaveButton postId={p.id} title={p.position} pill className="shrink-0 mt-0.5" />
      </div>
      <p className="text-sm text-muted flex flex-wrap items-center gap-x-1.5 gap-y-1">
        <span className={`pp-mini pv-tone-${k}`} aria-hidden>{media.avatar ? <img src={media.avatar} alt="" className="w-full h-full object-cover" /> : (p.company.trim()[0] ?? '?').toUpperCase()}</span>
        <span>{t('pa.by')}</span>
        <NavLink to={mine ? 'profile?id=me' : `profile?id=${encodeURIComponent(p.employerId)}&k=e`} className="font-semibold text-ink hover:text-primary underline-offset-4 hover:underline">{p.company}</NavLink><VerifyTick post={p} />
        {s && <span className="inline-flex items-center gap-1"><Icon name="star" size={13} className="er-gold" />{s.n < MIN_REVIEWS ? t('sd.new') : s.avg.toFixed(1)} <span className="text-xs">{t('er.count', { n: s.n })}</span></span>}
      </p>
        <p className="text-sm text-muted flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1"><Icon name="pin" size={14} />{N.place(p.country, p.province)}{p.extras?.area ? ` · ${p.extras.area}` : ''}</span>
          <span className="inline-flex items-center gap-1"><Icon name="store" size={14} />{N.industry(p.industry)}</span>
          {p.employment && <span className="inline-flex items-center gap-1"><Icon name="employment" size={14} />{N.employment(p.employment)}</span>}
        </p>
        <p className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${p.salary ? 'text-ok-fg' : 'text-muted !text-xl'}`}>{p.salary ? N.money(p.salary) : t('bd.noPay')}</p>
        <div className="flex flex-wrap items-center gap-2">{badges}</div>
        {below}
        {notice}
    </section>
  )
}

/** one key fact as a tile */
const Tile = ({ icon, label, value, strong, cat }: { icon: IconName; label: string; value: string; strong?: boolean; cat: Cat }) => (
  <li className={`pp-tile cat-${cat}`}><span className="pp-tile-ic" aria-hidden><Icon name={icon} size={18} /></span>
    <span className="min-w-0"><span className="block text-xs text-muted">{label}</span><span className={`block break-words ${strong ? 'font-bold' : 'font-semibold'}`}>{value}</span></span></li>
)
/** the key facts at a glance: pay, start, people, hours, housing, contract (only what is known) */
export function Highlights({ p }: { p: Post }) {
  const { t } = useI18n()
  const N = useNames()
  const x = p.extras ?? {}
  return (
    <ul className="pp-tiles grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3" aria-label={t('pp2.glance')}>
      <Tile cat="pay" icon="funding" label={t('m.f.salary')} value={p.salary ? N.money(p.salary) : t('bd.noPay')} strong />
      <Tile cat="time" icon="calendar" label={t('m.f.start')} value={p.startDate ? N.day(p.startDate) : t('m.notStated')} />
      <Tile cat="people" icon="users" label={t('m.f.headcount')} value={p.headcount ? t('m.people', { n: p.headcount }) : t('m.notStated')} />
      {x.hours ? <Tile cat="time" icon="clock" label={t('pf.g.hours')} value={`${x.hours.from}–${x.hours.to}${x.days ? ` · ${t('pf.days.n', { n: x.days })}` : ''}`} />
        : x.days ? <Tile cat="time" icon="clock" label={t('pf.g.hours')} value={t('pf.days.n', { n: x.days })} /> : null}
      {p.benefits.includes('housing') && <Tile cat="home" icon="home" label={t('pf.housing')} value={x.housing ? t(`pf.housing.${x.housing}` as never) : t('pp2.yes')} />}
      {x.contract !== undefined && <Tile cat="doc" icon="documents" label={t('pf.contract')} value={x.contract === 0 ? t('pf.contract.open') : t('pf.contract.m', { n: x.contract })} />}
      <Tile cat="people" icon="employment" label={t('pp2.experience')} value={p.minYears ? t('jb.minYearsShort', { n: p.minYears }) : t('pp2.noExperience')} />
    </ul>
  )
}

/** what is needed: experience, skills, languages (with a level bar), education */
export function Requirements({ p }: { p: Post }) {
  const { t } = useI18n()
  const N = useNames()
  return (
    <Sec id="pp-req" cat="people" icon="plan" title={t('pp2.req')}>
      <div className="space-y-1.5"><p className="text-xs text-muted">{t('pp2.skills')}</p>
        <div className="flex flex-wrap gap-1.5">{p.skills.map((s) => <span key={s} className="chip bg-brand text-brandfg border-primary">{N.skill(s)}</span>)}</div></div>
      {p.languages.length > 0 && <div className="space-y-2"><p className="text-xs text-muted">{t('m.f.languages')}</p>
        <ul className="space-y-2">{p.languages.map((l) => { const n = LANG_LEVELS.indexOf(l.level) + 1; return (
          <li key={l.lang} className="grid grid-cols-[6.5rem_1fr] sm:grid-cols-[8rem_1fr] items-center gap-3 text-sm">
            <span className="font-semibold">{N.lang(l.lang)}</span>
            <span className="flex items-center gap-2 min-w-0"><span className="pp-bar" role="img" aria-label={`${N.level(l.level)} (${n}/4)`}>{[1, 2, 3, 4].map((i) => <span key={i} className={i <= n ? 'on' : ''} />)}</span><span className="text-xs text-muted truncate">{N.level(l.level)}</span></span>
          </li>) })}</ul></div>}
      <ul className="grid sm:grid-cols-2 gap-2 text-sm">
        <li className="flex items-center gap-2"><Icon name="employment" size={16} className="text-primary" />{p.minYears ? t('jb.minYearsShort', { n: p.minYears }) : t('pp2.noExperience')}</li>
        <li className="flex items-center gap-2"><Icon name="culture" size={16} className="text-primary" />{t('m.f.education')}: {N.edu(p.education)}</li>
      </ul>
    </Sec>
  )
}

/** pay and conditions: benefits as icons, then the working terms the employer gave */
export function Conditions({ p }: { p: Post }) {
  const { t } = useI18n()
  const N = useNames()
  const x = p.extras ?? {}
  const rows: [IconName, string, string][] = []
  if (x.hours) rows.push(['clock', t('pf.g.hours'), `${x.hours.from}–${x.hours.to} (${t('pf.h.perDay', { h: hoursADay(x.hours) })})`])
  if (x.days) rows.push(['calendar', t('pf.days'), t('pf.days.n', { n: x.days })])
  if (x.ot) rows.push(['clock', t('pf.ot'), t(`pf.ot.${x.ot}` as never)])
  if (x.pay) rows.push(['funding', t('pf.pay'), t(`pf.pay.${x.pay}` as never)])
  if (p.benefits.includes('housing') && x.room) rows.push(['home', t('pf.room'), t('pf.room.n', { n: x.room })])
  if (p.benefits.includes('meals') && x.meals) rows.push(['meals', t('pf.meals'), t('pf.meals.n', { n: x.meals })])
  if (x.contract !== undefined) rows.push(['documents', t('pf.contract'), x.contract === 0 ? t('pf.contract.open') : t('pf.contract.m', { n: x.contract })])
  if (x.probation !== undefined) rows.push(['documents', t('pf.probation'), x.probation === 0 ? t('pf.probation.none') : t('pf.contract.m', { n: x.probation })])
  return (
    <Sec id="pp-cond" cat="pay" icon="funding" title={t('pp2.cond')}>
      <ul className="grid grid-cols-2 sm:grid-cols-4 gap-2">{(['housing', 'meals', 'insurance', 'workDocs'] as const).map((b) => { const on = p.benefits.includes(b); return (
        <li key={b} className={`pp-ben ${on ? 'on' : ''} ${BEN_CAT[b]}`}><Icon name={on ? BEN_ICON[b] : 'minus'} size={20} /><span className="text-xs font-semibold text-center">{N.benefit(b)}</span><span className="sr-only">{on ? t('pp2.yes') : t('pp2.no')}</span></li>) })}</ul>
      {rows.length > 0 ? (
        <dl className="grid sm:grid-cols-2 gap-x-5 gap-y-2.5 text-sm">{rows.map(([icon, k, v]) => (
          <div key={k} className="flex items-start gap-2.5"><Icon name={icon} size={16} className={`cat-fg mt-0.5 shrink-0 ${ICON_CAT[icon] ?? ''}`} /><div><dt className="text-muted text-xs">{k}</dt><dd className="font-medium">{v}</dd></div></div>))}</dl>
      ) : <p className="text-sm text-muted">{t('pp2.condNone')}</p>}
    </Sec>
  )
}

/** where: a small map of the province, the area, getting there */
export function Place({ p }: { p: Post }) {
  const { t } = useI18n()
  const N = useNames()
  const x = p.extras ?? {}
  return (
    <Sec id="pp-place" cat="place" icon="pin" title={t('pf.g.place')}>
      {/* the exact pin after matching (and for the employer); before that the province and a search in the map app (owner, 28 Nov 2026) */}
      <WorkplaceMap post={p} fallback={<GeoMap className="h-56 sm:h-64" label={t('pp2.mapLabel', { p: N.place(p.country, p.province) })} country={p.country} province={p.province}
        pins={[{ country: p.country, province: p.province, label: `${p.position} · ${N.place(p.country, p.province)}`, tone: 'post' }]} onPickCountry={() => undefined} onPickProvince={() => undefined} />} />
      <ul className="text-sm space-y-1.5">
        <li className="flex items-center gap-2"><Icon name="pin" size={16} className="text-primary" /><b>{N.place(p.country, p.province)}</b>{x.area ? ` · ${x.area}` : ''}</li>
        {x.shuttle && <li className="flex items-center gap-2"><Icon name="ok" size={16} className="text-ok-fg" />{t('pf.shuttle')}</li>}
        {x.transit && <li className="flex items-center gap-2"><Icon name="ok" size={16} className="text-ok-fg" />{t('pf.transit')}</li>}
      </ul>
      {/* the area in 3D with hospitals, police and embassies nearby (owner, 30 Nov 2026) */}
      <City3DLauncher post={p} />
    </Sec>
  )
}

/** the company in short: picture, stars, what kind of business, a few photos, its page */
export function CompanyBox({ p, mine }: { p: Post; mine: boolean }) {
  const { t } = useI18n()
  const N = useNames()
  const other = useEmployerAbout(p.employerId)
  const [own] = useMyBusiness()
  const b = mine ? own : other
  const { media } = useMedia(ownerOf(p, mine))
  const s = reviewSummary(useReviews(p.employerId))
  const k = tone(p.company)
  return (
    <Sec id="pp-co" cat="people" icon="business" title={t('pp2.company')} aside={<NavLink to={mine ? 'profile?id=me' : `profile?id=${encodeURIComponent(p.employerId)}&k=e`} className="btn-ghost text-sm">{t('pp2.companyPage')}<Icon name="right" size={15} /></NavLink>}>
      <div className="flex items-center gap-3">
        <div className={`pp-logo pp-logo-sm pv-tone-${k}`}>{media.avatar ? <img src={media.avatar} alt="" className="w-full h-full object-cover" /> : <span aria-hidden>{(p.company.trim()[0] ?? '?').toUpperCase()}</span>}</div>
        <div className="min-w-0"><p className="font-bold flex items-center gap-1.5">{p.company}<VerifyTick post={p} /></p>
          <p className="text-sm text-muted">{s ? <span className="inline-flex items-center gap-1"><Icon name="star" size={13} className="er-gold" />{s.n < MIN_REVIEWS ? t('sd.new') : s.avg.toFixed(1)} · {t('er.count', { n: s.n })}</span> : t('er.none')}</p></div>
      </div>
      {(b.industry || b.size || b.since) && <p className="flex flex-wrap gap-1.5">{b.industry && <span className="chip bg-surface3 border-line text-xs">{N.industry(b.industry)}</span>}{b.size && <span className="chip bg-surface3 border-line text-xs">{t('pe.b.people', { n: b.size })}</span>}{b.since && <span className="chip bg-surface3 border-line text-xs">{t('pe.b.sinceN', { y: b.since })}</span>}</p>}
      {b.about ? <p className="text-sm whitespace-pre-wrap">{b.about}</p> : <p className="text-sm text-muted">{t('pv.about.none')}</p>}
      {media.gallery.length > 0 && <ul className="grid grid-cols-3 gap-1.5">{media.gallery.slice(0, 3).map((g) => <li key={g.key} className="aspect-[4/3] overflow-hidden rounded-xl bg-surface3"><img src={g.url} alt="" loading="lazy" className="w-full h-full object-cover" /></li>)}</ul>}
    </Sec>
  )
}

/** what to check before going ahead (owner, 28 Nov 2026): verified employer, pay against the minimum wage, the rules of safe hiring */
export function SafetyBox({ p, mine, canReport }: { p: Post; mine: boolean; canReport: boolean }) {
  const { t } = useI18n()
  const N = useNames()
  const w = wageWarning({ country: p.country, province: p.province }, p.salary, p.minYears)
  const min = minMonthlyWage(p.country, p.province)
  const Row = ({ ok, children }: { ok: boolean | null; children: ReactNode }) => (
    <li className="flex items-start gap-2.5"><Icon name={ok === true ? 'ok' : ok === false ? 'warn' : 'info'} size={17} className={`mt-0.5 shrink-0 ${ok === true ? 'text-ok-fg' : ok === false ? 'text-warn-fg' : 'text-muted'}`} /><span>{children}</span></li>)
  return (
    <section className="card space-y-4 pp-safety cat-safe" aria-labelledby="pp-safe">
      <h2 id="pp-safe" className="h2 flex items-center gap-2.5"><span className="cat-ic w-9 h-9" aria-hidden><Icon name="shield" size={18} /></span>{t('pp2.safe')}</h2>
      <ul className="space-y-2 text-sm">
        <Row ok={p.verified}>{p.verified ? t(p.verifiedAs === 'person' ? 'pp2.safe.vPerson' : 'pp2.safe.vCompany') : t('pp2.safe.vNo')}</Row>
        <Row ok={!p.salary || !min || min.currency !== p.salary.currency ? null : w?.warning === 'belowMinWage' ? false : w?.warning === 'veryHighPay' ? false : true}>
          {!p.salary ? t('pp2.safe.payNone') : !min || min.currency !== p.salary.currency ? t('pp2.safe.payUnknown')
            : w?.warning === 'belowMinWage' ? t('pp2.safe.payLow', { m: N.money({ min: min.monthly, max: min.monthly, currency: min.currency }) })
            : w?.warning === 'veryHighPay' ? t('pp2.safe.payHigh') : t('pp2.safe.payOk', { m: N.money({ min: min.monthly, max: min.monthly, currency: min.currency }) })}</Row>
        <Row ok>{t('pp2.safe.checked')}</Row>
      </ul>
      {!mine && <div className="rounded-xl bg-surface3/60 p-3 text-sm space-y-1.5"><p className="font-semibold">{t('pp2.safe.never')}</p>
        <ul className="space-y-1 text-muted list-disc pl-5"><li>{t('pp2.safe.n1')}</li><li>{t('pp2.safe.n2')}</li><li>{t('pp2.safe.n3')}</li></ul></div>}
      <div className="flex flex-wrap items-center gap-2">
        {!mine && <NavLink to="sos" className="btn-ghost text-sm text-danger-fg"><Icon name="phone" size={15} />{t('m.nav.sos')}</NavLink>}
        {canReport && <ReportButton postId={p.id} />}
      </div>
    </section>
  )
}

/** the five release rings: one small bar for readers, the full list on demand (and for the post's own employer) */
export function RingBar({ stage, level, s, posted, groups, full: startFull, extra }: { stage: Level | 'expired'; level: Level | 'expired'; s: Schedule; posted: string; groups: number; full?: boolean; extra?: ReactNode }) {
  const { t } = useI18n()
  const N = useNames()
  const [open, setOpen] = useState(!!startFull)
  const ends = [s.end1, s.end2, s.end3, s.end4, s.expiresAt]
  const cur = level === 'expired' ? 6 : level
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <ol className="pp-rings" aria-label={t('m.pp.timeline')}>{LEVELS.map((l) => <li key={l} className={l < cur ? 'done' : l === cur ? 'cur' : ''} aria-current={l === cur ? 'step' : undefined}><span className="sr-only">{t('m.lv.short', { n: l })} · {t(`m.lv.${l}` as never)}</span></li>)}</ol>
        <span className="text-sm">{level === 'expired' ? t('m.state.closed') : <><b>{t('m.lv.short', { n: level })}</b> · {t(`m.lv.${level}` as never)}</>}</span>
        <button type="button" className="text-xs text-primary underline underline-offset-4 min-h-[24px]" aria-expanded={open} onClick={() => setOpen(!open)}>{t(open ? 'pp2.rings.hide' : 'pp2.rings.show')}</button>
      </div>
      {open && (
        <div className="rounded-xl border border-line p-3 space-y-3">
          <p className="text-xs text-muted">{posted}</p>
          {extra}
          <ol className="space-y-2.5">{LEVELS.map((l, i) => {
            const done = stage !== 'expired' && l < stage, current = stage === l
            return (
              <li key={l} className="flex items-start gap-3">
                <span className={`w-6 h-6 shrink-0 rounded-full grid place-items-center text-[0.6875rem] font-bold ${done ? 'bg-ok-fg text-ok-bg' : current ? 'bg-primary text-onprimary' : 'bg-surface3 text-muted'}`}>{done ? <Icon name="check" size={13} /> : l}</span>
                <div className={`text-sm ${current ? 'font-semibold' : done ? '' : 'text-muted'}`}>
                  <p className="inline-flex items-center gap-1.5"><ReachRings level={l} />{t('m.lv.short', { n: l })} · {t(`m.lv.${l}` as never)}</p>
                  <p className="text-xs font-normal text-muted">{l === 1 ? (groups ? t('m.pp.groups', { n: groups }) : t('m.pp.noGroups')) + ' · ' : ''}{t(i === 4 ? 'm.pp.until.expiry' : 'm.pp.until', { d: N.dayTime(ends[i]) })}</p>
                </div>
              </li>)
          })}</ol>
        </div>)}
    </div>
  )
}
