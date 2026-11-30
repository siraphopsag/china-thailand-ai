import { useState } from 'react'
import { useI18n } from '../i18n'
import { useMatch } from '../matchData'
import { memberActive, pinQuota, postQuota } from '../domain/match/logic'
import { DAY_MS } from '../domain/match/release'
import { FREE_POSTS_PER_WEEK, MEMBER_PINS_PER_WEEK, MEMBER_POSTS_PER_WEEK, PINS_PER_WEEK, PLANS, type PlanId } from '../domain/match/types'
import { Icon } from '../components/icons'
import { Page, QuotaBar, Toast, useGate, useNames } from './match'

/**
 * Membership (owner, Oct 2026): three plans — 1 month 59 baht, 6 months 349 baht, 1 year 599 baht. The prices are shown struck
 * through and every plan is free during the trial; nothing is paid and no card details are asked for. A plan runs from today (or
 * adds on to a running membership); after it ends the account is back on the free allowances. Employers post 10 times per cycle
 * instead of 3, job seekers pin 10 places instead of 5.
 */
const fmt = (n: number, lang: string) => new Intl.NumberFormat(lang === 'zh' ? 'zh-CN' : lang === 'th' ? 'th-TH' : 'en-GB').format(n)

/** the three plans as cards; `compact` = inside the "posts used up" window */
export function PlanGrid({ compact, onJoined }: { compact?: boolean; onJoined?: (until: string) => void }) {
  const { t, lang } = useI18n()
  const { st, limitNow, subscribe, mode } = useMatch()
  const [busy, setBusy] = useState<PlanId | null>(null)
  const active = memberActive(st, limitNow)
  const monthly = PLANS[0].price
  const can = mode === 'local' || mode === 'remote'
  return (
    <ul className={`grid gap-3 ${compact ? 'sm:grid-cols-3' : 'md:grid-cols-3'}`}>{PLANS.map((p) => {
      const perMonth = Math.round(p.price / p.months)
      const save = Math.round((1 - p.price / (monthly * p.months)) * 100)
      const best = p.id === 'y1'
      return (
        <li key={p.id} className={`glass-card p-4 flex flex-col gap-2 ${best ? 'plan-best' : ''}`}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold text-lg">{t(`m.plan.${p.id}` as never)}</h3>
            {best && <span className="chip rar rar-1"><Icon name="star" size={11} className="fill-current" />{t('m.plan.best')}</span>}
          </div>
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="price-was text-lg text-muted"><span className="sr-only">{t('m.pk.priceSr')} </span>{t('m.plan.price', { n: fmt(p.price, lang) })}</span>
            <span className="text-2xl font-bold text-ok-fg">{t('m.plan.free')}</span>
          </p>
          {p.months > 1 && <p className="text-xs text-muted">{t('m.plan.perMonth', { n: fmt(perMonth, lang) })}{save >= 5 ? ` · ${t('m.plan.save', { n: save })}` : ''}</p>}
          <button type="button" className={`${best ? 'btn-primary' : 'btn-ghost'} mt-auto justify-center`} disabled={!can || busy !== null}
            onClick={async () => { setBusy(p.id); const until = await subscribe(p.id); setBusy(null); if (until) onJoined?.(until) }}>
            <Icon name="crown" size={15} />{t(active ? 'm.plan.extend' : 'm.plan.join')}
          </button>
        </li>)
    })}</ul>
  )
}

/**
 * The membership page (owner, 29 Nov 2026: "old and plain"; chosen: a status card with the allowance used this cycle, a
 * free–member table, plan cards to pick from with one button below them, and questions about membership).
 */
export function MemberPage() {
  const { t, lang } = useI18n()
  const N = useNames()
  const { st, limitNow, subscribe, mode } = useMatch()
  const [msg, setMsg] = useState<{ tone: 'info' | 'danger'; text: string } | null>(null)
  const [plan, setPlan] = useState<PlanId>('y1')
  const [busy, setBusy] = useState(false)
  const gate = useGate('member')
  if (gate) return <Page title={t('m.plan.title')}>{gate}</Page>
  const active = memberActive(st, limitNow)
  const daysLeft = active && st.memberUntil ? Math.max(0, Math.ceil((Date.parse(st.memberUntil) - limitNow) / DAY_MS)) : null
  const showPosts = st.role !== 'seeker', showPins = st.role !== 'employer'
  const monthly = PLANS[0].price
  const can = mode === 'local' || mode === 'remote'
  const planName = (id: PlanId) => t(`m.plan.${id}` as never)
  const join = async () => { setBusy(true); const until = await subscribe(plan); setBusy(false); if (until) setMsg({ tone: 'info', text: t('m.plan.done', { d: N.day(until) }) }) }
  const rows: [string, string, string][] = [
    [t('mb.cmp.posts'), String(FREE_POSTS_PER_WEEK), String(MEMBER_POSTS_PER_WEEK)],
    [t('mb.cmp.pins'), String(PINS_PER_WEEK), String(MEMBER_PINS_PER_WEEK)],
    [t('mb.cmp.badge'), t('mb.no'), t('mb.yes')],
    [t('mb.cmp.price'), t('m.plan.free'), t('m.plan.free')],
  ]
  return (
    <Page title={t('m.plan.title')} sub={t('m.plan.sub')}>
      <Toast msg={msg} />
      <div className="grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 items-start">
        <div className="space-y-3">
          {/* where I stand: free or member, until when, and the allowance used this cycle */}
          <section className={`mb-hero space-y-2.5 ${active ? '' : 'is-free'}`} aria-labelledby="mb-now">
            <div className="flex items-center gap-3">
              <span className={`grid place-items-center w-10 h-10 rounded-xl shrink-0 ${active ? 'bg-white/20' : 'bg-primary text-white'}`} aria-hidden><Icon name="crown" size={20} /></span>
              <div className="min-w-0">
                <p className="text-xs opacity-80" id="mb-now">{t('m.plan.status')}</p>
                <p className="text-lg font-bold leading-tight">{active ? t('mb.member') : t('mb.free')}</p>
              </div>
              {daysLeft !== null && <span className="ml-auto shrink-0 rounded-full px-3 py-1 text-xs font-semibold bg-white/20">{t('mb.left', { n: daysLeft })}</span>}
            </div>
            <p className="text-sm">{active ? (st.memberUntil ? t('mb.until', { d: N.day(st.memberUntil) }) : t('m.plan.member')) : t('mb.free.d')}</p>
            <div className="mb-usage space-y-2">
              <p className="text-xs font-semibold opacity-80">{t('mb.usage')}</p>
              {showPosts && <QuotaBar q={postQuota(st, limitNow)} kind="post" />}
              {showPins && <QuotaBar q={pinQuota(st, limitNow)} kind="pin" />}
            </div>
          </section>

          {/* free and member side by side */}
          <section className="card !p-0 overflow-hidden" aria-labelledby="mb-cmp">
            <h2 id="mb-cmp" className="h2 px-3.5 pt-3 pb-1">{t('mb.cmp')}</h2>
            <div className="px-1.5 pb-2 overflow-x-auto">
              <table className="mb-table">
                <thead><tr><th scope="col">{t('mb.cmp.what')}</th><th scope="col">{t('mb.free')}</th><th scope="col" className="is-mem"><span className="inline-flex items-center gap-1"><Icon name="crown" size={13} />{t('mb.member')}</span></th></tr></thead>
                <tbody>{rows.map(([k, a, b]) => <tr key={k}><th scope="row" className="font-medium">{k}</th><td>{a}</td><td className="is-mem">{b}</td></tr>)}</tbody>
              </table>
            </div>
          </section>
        </div>

        <div className="space-y-3">
          {/* pick a plan, then one button */}
          <section className="space-y-2" aria-labelledby="mb-pick">
            <h2 id="mb-pick" className="h2">{t('mb.pick')}</h2>
            <div role="radiogroup" aria-labelledby="mb-pick" className="grid grid-cols-3 gap-2">{PLANS.map((p) => {
              const perMonth = Math.round(p.price / p.months), save = Math.round((1 - p.price / (monthly * p.months)) * 100), best = p.id === 'y1'
              return (
                <button key={p.id} type="button" role="radio" aria-checked={plan === p.id} onClick={() => setPlan(p.id)} className="mb-plan">
                  <span className="flex items-start justify-between gap-1"><b className="text-[0.875rem] leading-tight">{planName(p.id)}</b><span className="mb-radio" aria-hidden /></span>
                  {best && <span className="chip rar rar-1 self-start !text-[0.625rem] !px-1.5"><Icon name="star" size={10} className="fill-current" />{t('m.plan.best')}</span>}
                  <span className="flex flex-col"><span className="price-was text-muted text-xs"><span className="sr-only">{t('m.pk.priceSr')} </span>{t('m.plan.price', { n: fmt(p.price, lang) })}</span><span className="text-sm font-bold text-ok-fg leading-tight">{t('m.plan.free')}</span></span>
                  {p.months > 1 && <span className="text-[0.6875rem] text-muted leading-tight">{t('m.plan.perMonth', { n: fmt(perMonth, lang) })}{save >= 5 ? ` · ${t('m.plan.save', { n: save })}` : ''}</span>}
                </button>)
            })}</div>
            <button type="button" className="btn-primary w-full justify-center !min-h-[42px]" disabled={!can || busy} onClick={join}>
              <Icon name="crown" size={16} />{t(active ? 'mb.extend' : 'mb.join', { p: planName(plan) })}
            </button>
            <p className="text-xs text-muted">{t('m.pk.note')}</p>
          </section>

          <section className="space-y-2" aria-labelledby="mb-faq">
            <h2 id="mb-faq" className="h2">{t('mb.faq')}</h2>
            <div className="hp-list">{(['cancel', 'again', 'price', 'remind'] as const).map((k) => (
              <details key={k} className="hp-qa">
                <summary><span className="cat-ic" aria-hidden><Icon name="help" size={13} /></span><span className="min-w-0">{t(`mb.q.${k}`)}</span><Icon name="down" size={16} className="hp-chev" /></summary>
                <p>{t(`mb.a.${k}`)}</p>
              </details>))}</div>
          </section>
        </div>
      </div>
    </Page>
  )
}
