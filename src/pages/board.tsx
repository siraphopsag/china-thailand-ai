import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../i18n'
import { NavLink, useSearchParam } from '../store'
import { SponsoredStrip } from './sponsored'
import { useMatch } from '../matchData'
import { capacityOf, isCountry, pinQuota, postQuota } from '../domain/match/logic'
import { reportedIds } from '../domain/match/reports'
import { DAY_MS, reachFor, scheduleOf, stageAt, stageOf, capStage, type Quota } from '../domain/match/release'
import { marketOf, type Scope } from '../domain/match/market'
import { CURRENCIES, LEVELS, ME, MY_EMPLOYER, SKILLS, type Currency, type Level, type Post, type Skill } from '../domain/match/types'
import type { GeoCode } from '../geo'
import { GeoMap } from '../components/geomap'
import { Icon, type IconName } from '../components/icons'
import { MoneyInput } from '../components/money-input'
import { Drawer } from '../components/drawer'
import { SaveButton } from '../components/saveButton'
import { EndlessEnd, useEndless, useFit } from '../components/pager'
import { DemoBadge, DemoTools, Empty, LevelBadge, MAP_SIZE, ReachRings, MapLayout, Page, PostFacts, SampleBadge, SampleNote, SortToggle, TranslatedNote, UnverifiedChip, VerifyTick, useGate, useNames, useRel } from './match'
import { EmployerRating } from './aftercare'
import { ReportButton } from './safety'
import { MarketPanel } from './market'
import { ExternalPanel, externalCounts, useDates, useExternal } from './marketOpen'

/**
 * The board (owner, Oct 2026): one place to see the posts, built like a game shop with five levels. Job seekers see the posts
 * open to them — level 1 matches their pins best, level 5 is international — as the release reaches them. Employers see every
 * live post (their own and other employers', at the level each has reached) and can narrow it to their own. The map shows where
 * posts (or pins) are — counts only.
 * Layout after the owner's reference (the "Team" page): title with the main button, one row of pill filters with the count,
 * centred cards in a grid of four, a card/map switch, and a details panel that slides in without leaving the board.
 */
interface Filter { q: string; country: '' | 'TH' | 'CN'; province: string; skill: '' | Skill; salary: string; currency: Currency }
const NO_FILTER: Filter = { q: '', country: '', province: '', skill: '', salary: '', currency: 'THB' }
const pill = (on: boolean) => `min-h-[30px] px-2.5 sm:px-3 rounded-full text-[0.8125rem] inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-colors ${on ? 'seg-on' : 'text-ink hover:bg-surface3'}`
const SEG = 'inline-flex flex-wrap items-center gap-1 rounded-full border border-line bg-surface p-1'
// phones (owner, 28 Nov 2026: the swiped line was cut off and looked unfinished): the rings wrap as separate pills, nothing hidden;
// the scope is a full-width switch of two halves. Larger screens: one bordered group each, as before.
const SEG_WRAP = 'flex flex-wrap items-center gap-1.5 sm:inline-flex sm:gap-1 sm:rounded-full sm:border sm:border-line sm:bg-surface sm:p-1'
const SEG_HALVES = 'grid grid-cols-2 gap-1 rounded-full border border-line bg-surface p-1 sm:inline-flex sm:flex-wrap sm:items-center'
const ring = (on: boolean) => `${pill(on)} ${on ? '' : 'border border-line bg-surface sm:border-0 sm:bg-transparent'}`

export function BoardPage() {
  const { t } = useI18n()
  const N = useNames()
  const { st, now, limitNow, pool, pinGroups, mode } = useMatch()
  const [tab, setTab] = useState<'all' | Level>('all')
  const [scope, setScope] = useState<'all' | 'mine'>('all')
  const [order, setOrder] = useState<'new' | 'old'>('new')
  const asked = useSearchParam('q') // from the header search
  const [f, setF] = useState<Filter>(() => ({ ...NO_FILTER, q: asked }))
  useEffect(() => { if (asked) setF((x) => ({ ...x, q: asked })) }, [asked])
  const [more, setMore] = useState(false)
  const [view, setView] = useState<'cards' | 'map'>('cards')
  const [mapOf, setMapOf] = useState<'posts' | 'pins' | null>(null)
  const [mScope, setMScope] = useState<Scope>('all'), [mProv, setMProv] = useState<string | null>(null)
  // the market from the app's own users, or from outside sources (advisers' feedback, owner 24 Nov 2026)
  const [mSrc, setMSrc] = useState<'app' | 'open'>('app')
  const ext = useExternal(mSrc === 'open')
  const D = useDates()
  const [open, setOpen] = useState<string | null>(null)
  const fit = useFit()
  const gridRef = useRef<HTMLDivElement>(null)
  const gate = useGate('board')
  if (gate) return <Page title={t('m.board.title')}>{mode === 'loading' ? <BoardSkeleton /> : gate}</Page>
  if (!st.role) return <Page title={t('m.board.title')} sub={t('m.board.sub')}><Empty icon="posts" text={t('m.profile.none')} to="choose-role" action={t('hero.cta')} /></Page>
  const seeker = st.role === 'seeker'
  const showMap = mapOf ?? (seeker ? 'posts' : 'pins')

  // seekers: the posts open to them (and any they applied to), at their level · employers: every live post at the level it reached
  const mineApplied = new Set(st.acceptances.filter((a) => a.seekerId === ME).map((a) => a.postId))
  const reported = reportedIds(st) // posts I reported leave my board
  const items: { post: Post; level: Level }[] = seeker
    ? st.posts.filter((p) => p.employerId !== MY_EMPLOYER && (!reported.has(p.id) || mineApplied.has(p.id))).flatMap((p) => { const r = reachFor(p, st.me.pins, pool, now); return r.visible || mineApplied.has(p.id) ? [{ post: p, level: r.level }] : [] })
    : st.posts.filter((p) => scope === 'all' || p.employerId === MY_EMPLOYER).flatMap((p) => { const s = capStage(stageAt(scheduleOf(p, pool, now), now), p); return s === 'expired' ? [] : [{ post: p, level: s }] })
  const myOpen = st.posts.filter((p) => p.employerId === MY_EMPLOYER && capStage(stageAt(scheduleOf(p, pool, now), now), p) !== 'expired')
  const matches = (p: Post) => {
    const q = f.q.trim().toLowerCase()
    if (q) {
      const hay = [p.company, p.position, N.industry(p.industry), N.prov(p.province), N.country(p.country), ...p.skills.map(N.skill)].join(' ').toLowerCase()
      if (!q.split(/\s+/).every((w) => hay.includes(w))) return false
    }
    if (f.country && p.country !== f.country) return false
    if (f.province && p.province !== f.province) return false
    if (f.skill && !p.skills.includes(f.skill)) return false
    const min = Number(f.salary)
    if (f.salary.trim() && Number.isFinite(min) && min > 0 && (!p.salary || p.salary.currency !== f.currency || p.salary.max < min)) return false
    return true
  }
  const found = items.filter((x) => matches(x.post))
  const perLevel = (l: Level) => found.filter((x) => x.level === l).length
  const shown = found.filter((x) => tab === 'all' || x.level === tab)
    .sort((a, b) => (order === 'new' ? b.post.releasedAt.localeCompare(a.post.releasedAt) : a.post.releasedAt.localeCompare(b.post.releasedAt)))
  const filtering = JSON.stringify(f) !== JSON.stringify(NO_FILTER)

  // the map view = the job market (owner, Oct 2026): every live post and every active pin, counts only — the levels play no part
  const live = st.posts.filter((p) => !p.hidden && stageOf(p, pool, now) !== 'expired')
  const mk = marketOf(live, pinGroups, mScope, mProv, now)
  const inScope = (c: string) => mScope === 'all' || c === mScope
  const mapCounts = mSrc === 'open' ? externalCounts(ext.data, showMap === 'posts' ? 'vacancies' : 'seekers', mScope) : showMap === 'posts'
    ? live.filter((p) => inScope(p.country)).reduce<Record<string, number>>((m, p) => ({ ...m, [p.province]: (m[p.province] ?? 0) + 1 }), {})
    : pinGroups.filter((g) => inScope(g.country)).reduce<Record<string, number>>((m, g) => ({ ...m, [g.province]: (m[g.province] ?? 0) + g.n }), {})
  const pickScope = (s: Scope) => { setMScope(s); setMProv(null) }
  const q = seeker ? pinQuota(st, limitNow) : postQuota(st, limitNow)
  const set = (patch: Partial<Filter>) => setF((x) => ({ ...x, ...patch }))
  const waiting = st.acceptances.filter((a) => a.status === 'accepted' && myOpen.some((p) => p.id === a.postId)).length
  const current = open ? items.find((x) => x.post.id === open) : undefined
  const cards = view === 'cards'

  return (
    <Page title={t('m.board.title')} sub={t(seeker ? 'm.board.subSeeker' : 'm.board.subEmployer2')} fit={!cards} body="flex flex-col gap-3"
      actions={<>
        {/* owner, Oct 2026: the allowance as a small chip (the long bar took the map's room); the card/map switch right before the main button */}
        {/* job seekers: the pin allowance lives on the pin page only (owner, 1 Dec 2026: the chip cluttered the board) */}
        {!seeker && <QuotaChip q={q} kind="post" open={false} />}
        {!seeker && waiting > 0 && <NavLink to="hire?tab=mine" className="chip bg-warn-bg text-warn-fg border-warn-line min-h-[34px] !px-2.5"><Icon name="users" size={14} />{t('m.bd.waitingChip', { n: waiting })}</NavLink>}
        <div className={SEG} role="group" aria-label={t('m.bd.viewAs')}>
          {(['cards', 'map'] as const).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={pill(view === v)} aria-label={t(v === 'cards' ? 'm.bd.view.cards' : 'm.bd.view.map')}><Icon name={v === 'cards' ? 'overview' : 'globe'} size={15} /><span className="hidden sm:inline">{t(v === 'cards' ? 'm.bd.view.cards' : 'm.bd.view.map')}</span></button>)}
        </div>
        <NavLink to={seeker ? 'seek' : 'hire'} className="btn-primary !rounded-full" aria-label={t(seeker ? 'm.pin.go' : 'm.emp.post')}><Icon name="plus" size={16} /><span className="sm:hidden" aria-hidden>{t(seeker ? 'm.bd.pinShort' : 'm.bd.postShort')}</span><span className="hidden sm:inline">{t(seeker ? 'm.pin.go' : 'm.emp.post')}</span></NavLink>
      </>}>
      <DemoTools />

      {cards && (<div className="bd-wide">
        {/* the filters and the special posts scroll away with the cards, on every screen (owner, 28 Nov 2026: what stayed on top
            left the posts very little room, and on phones the list slid under it). Computer (owner, 30 Nov 2026: "use the space"):
            the filters stand in a column on the left, all of them open, the cards fill the rest. */}
        <aside className="bd-side space-y-3" aria-label={t('m.board.search')}>
        <div className="space-y-3">
        {/* one row of pill filters with the count (owner's reference) */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 min-w-0 w-full sm:w-auto">
            {!seeker && (
              <div className={SEG_HALVES} role="group" aria-label={t('m.bd.scope')}>
                {(['all', 'mine'] as const).map((s) => <button key={s} type="button" aria-pressed={scope === s} onClick={() => setScope(s)} className={`${pill(scope === s)} justify-center`}>{t(s === 'all' ? 'm.bd.scope.all' : 'm.bd.scope.mine')}</button>)}
              </div>)}
            {/* phones (user feedback via the owner, 5 Dec 2026: too many buttons): the six group chips become one choice */}
            <label className="sm:hidden block"><span className="sr-only">{t('m.board.levels')}</span>
              <select className="input !rounded-full font-medium" value={String(tab)} onChange={(e) => setTab(e.target.value === 'all' ? 'all' : (Number(e.target.value) as Level))}>
                <option value="all">{t('m.bd.show', { s: t('m.bd.all') })} ({found.length})</option>
                {LEVELS.map((l) => <option key={l} value={l}>{t('m.bd.show', { s: t(`m.lv.${l}` as never) })} ({perLevel(l)})</option>)}
              </select></label>
            <div className={`bd-levels ${SEG_WRAP}`} role="group" aria-label={t('m.board.levels')}>
              <button type="button" aria-pressed={tab === 'all'} onClick={() => setTab('all')} className={ring(tab === 'all')}>{t('m.bd.all')}</button>
              {LEVELS.map((l) => <button key={l} type="button" aria-pressed={tab === l} onClick={() => setTab(l)} className={ring(tab === l)} title={t('m.lv.ring', { n: l })}>{t(`m.lv.${l}` as never)}<span className="text-xs opacity-75">{perLevel(l)}</span></button>)}
            </div>
          </div>
          <p className="text-sm text-muted sr-only sm:not-sr-only" role="status">{t('m.board.count', { n: shown.length })}</p>
        </div>
        {tab !== 'all' && <p className="shrink-0 text-xs text-muted -mt-2 fit:mt-0">{t(`m.lv.d${tab}` as never)}</p>}

        <form role="search" className="shrink-0 flex flex-wrap items-center gap-2" onSubmit={(e) => e.preventDefault()} aria-label={t('m.board.search')}>
          <label className="block flex-1 min-w-[160px]"><span className="sr-only">{t('m.board.search')}</span>
            <span className="relative block"><Icon name="search" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input type="search" className="input pl-9 !rounded-full" value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder={t('m.board.searchHint')} /></span></label>
          <button type="button" className="bd-morebtn btn-ghost text-sm !rounded-full" aria-expanded={more} aria-controls="bd-more" onClick={() => setMore((x) => !x)}><Icon name="filter" size={15} /><span className="sr-only sm:not-sr-only">{t(more ? 'm.bd.fewer' : 'm.bd.more')}</span></button>
          <SortToggle order={order} onChange={setOrder} className="!rounded-full" />
        </form>
        </div>
        <div id="bd-more" className={`${more ? 'grid' : 'hidden'} shrink-0 card sm:grid-cols-2 lg:grid-cols-4 gap-3`}>
          <label className="block"><span className="label">{t('m.country')}</span><select className="input" value={f.country} onChange={(e) => set({ country: e.target.value as Filter['country'], province: '' })}><option value="">{t('m.board.any')}</option>{(['TH', 'CN'] as const).map((c) => <option key={c} value={c}>{N.country(c)}</option>)}</select></label>
          <label className="block"><span className="label">{t('m.province')}</span><select className="input" value={f.province} disabled={!f.country} onChange={(e) => set({ province: e.target.value })}><option value="">{t('m.board.any')}</option>{f.country && N.provList(f.country).map((p) => <option key={p} value={p}>{N.prov(p)}</option>)}</select></label>
          <label className="block"><span className="label">{t('m.board.skill')}</span><select className="input" value={f.skill} onChange={(e) => set({ skill: e.target.value as Filter['skill'] })}><option value="">{t('m.board.any')}</option>{SKILLS.map((s) => <option key={s} value={s}>{N.skill(s)}</option>)}</select></label>
          <div><span className="label" id="bd-sal">{t('m.board.salary')}</span>
            <div className="grid grid-cols-[1fr_auto] gap-2" role="group" aria-labelledby="bd-sal">
              <MoneyInput className="input" aria-label={t('m.f.salaryMin')} placeholder={t('m.f.salaryMin')} value={f.salary} onValue={(v) => set({ salary: v })} />
              <select className="input !w-auto" aria-label={t('m.f.currency')} value={f.currency} onChange={(e) => set({ currency: e.target.value as Currency })}>{CURRENCIES.map((c) => <option key={c} value={c}>{t(`m.cur.${c}` as never)}</option>)}</select>
            </div></div>
          {filtering && <div className="sm:col-span-2 lg:col-span-4"><button type="button" className="btn-ghost text-sm" onClick={() => setF(NO_FILTER)}><Icon name="close" size={15} />{t('m.board.clear')}</button></div>}
        </div>
        </aside>
        <div className="bd-main space-y-3 min-w-0">

        {/* v2 (owner, Nov 2026): special posts from government agencies, verified companies and law firms, labelled, at most 3 */}
        <SponsoredStrip />
        {!shown.length ? <Empty icon={seeker ? 'pin' : 'posts'} text={t(items.length ? 'm.board.noneFound' : seeker ? 'm.board.noneSeeker' : 'm.board.noneEmployer')} to={items.length ? undefined : seeker ? 'seek' : 'hire'}
            action={items.length ? t('m.board.clearAll') : t(seeker ? 'm.pin.go' : 'm.emp.post')} onAction={() => { setF(NO_FILTER); setTab('all'); setScope('all') }} /> : (
          <CardGrid shown={shown} fit={fit} gridRef={gridRef} reset={`${scope}|${tab}|${order}|${JSON.stringify(f)}`} label={t(seeker ? 'm.board.shop' : 'm.bd.listEmployer')}
            card={({ post, level }) => <BoardCard key={post.id} post={post} level={level} reached={!seeker} applied={mineApplied.has(post.id)} viewer={st.role!} onOpen={() => setOpen(post.id)} />} />)}
        </div>
      </div>)}

      {/* the map on the left (as large as on the pin and post pages), the market on the right; phones: the map above */}
      {!cards && (
        <div className="fit:flex-1 fit:min-h-0">
          <MapLayout map={<>
            <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
              <h2 id="bd-map" className="h2 flex items-center gap-2"><Icon name="globe" size={18} className="text-primary" />{t('m.bd.map')}</h2>
              <div className={SEG} role="group" aria-label={t('m.board.mapShow')}>
                {(['posts', 'pins'] as const).map((k) => <button key={k} type="button" aria-pressed={showMap === k} onClick={() => setMapOf(k)} className={pill(showMap === k)}><Icon name={k === 'posts' ? 'posts' : 'pin'} size={14} />{mSrc === 'open' ? t(k === 'posts' ? 'od.vac' : 'od.seek') : t(k === 'posts' ? 'm.board.mapPosts' : 'm.board.mapPins')}</button>)}
              </div>
            </div>
            <GeoMap className={MAP_SIZE} label={t('m.board.mapLabel')} country={mScope === 'all' ? null : mScope} province={mProv} counts={mapCounts}
              onPickCountry={(c: GeoCode) => pickScope(isCountry(c) ? c : 'all')} onPickProvince={(p) => setMProv(p ?? null)} />
            <p className="text-xs text-muted shrink-0">{mSrc === 'open' && ext.data?.th ? t(showMap === 'posts' ? 'od.map.vac' : 'od.map.seek', { m: D.month(ext.data.th.vacancies.now.month) }) : t('m.mk.mapHint')}</p>
          </>}>
            <div className={`${SEG} self-start`} role="group" aria-label={t('od.mode')}>
              {(['app', 'open'] as const).map((k) => <button key={k} type="button" aria-pressed={mSrc === k} onClick={() => setMSrc(k)} className={pill(mSrc === k)}><Icon name={k === 'app' ? 'users' : 'globe'} size={14} />{t(k === 'app' ? 'od.mode.app' : 'od.mode.open')}</button>)}
            </div>
            {mSrc === 'open' ? <ExternalPanel scope={mScope} province={mProv} onScope={pickScope} onAll={() => setMProv(null)} />
              : <MarketPanel m={mk} scope={mScope} province={mProv} onScope={pickScope} onAll={() => setMProv(null)} />}
          </MapLayout>
        </div>)}

      <Drawer open={!!current} onClose={() => setOpen(null)}>{(titleId) => current && <PostPanel titleId={titleId} post={current.post} level={current.level} reached={!seeker} applied={mineApplied.has(current.post.id)} viewer={st.role!} />}</Drawer>
    </Page>
  )
}

/** the weekly allowance as a small chip with a ring (owner, Oct 2026); job seekers open their pins from it */
function QuotaChip({ q, kind, open, onToggle }: { q: Quota; kind: 'pin' | 'post'; open: boolean; onToggle?: () => void }) {
  const { t } = useI18n()
  const N = useNames()
  const note = t('m.qb.chip.d', { r: q.resetAt ? t('m.qb.reset', { d: N.dayTime(q.resetAt) }) : t('m.qb.fresh') })
  const inner = (<>
    <span aria-hidden className="quota-ring" style={{ '--p': `${Number.isFinite(q.limit) ? Math.min(100, (q.used / q.limit) * 100) : 0}%` } as React.CSSProperties} />
    <span>{Number.isFinite(q.limit) ? t(kind === 'pin' ? 'm.qb.chip.pin' : 'm.qb.chip.post', { n: q.used, max: q.limit }) : t(kind === 'pin' ? 'm.qb.chip.pinU' : 'm.qb.chip.postU', { n: q.used })}</span><span className="sr-only"> · {note}</span>
  </>)
  const cls = 'inline-flex items-center gap-1.5 min-h-[34px] px-2.5 rounded-full border border-line bg-surface text-[0.8125rem] font-medium whitespace-nowrap'
  return onToggle
    ? <button type="button" className={`${cls} hover:bg-surface3`} title={note} aria-expanded={open} aria-controls="bd-pins" onClick={onToggle}>{inner}<Icon name={open ? 'up' : 'down'} size={14} /></button>
    : <span className={cls} title={note}>{inner}</span>
}

/**
 * The cards (owner, Oct 2026): computers 4 a row; phones one row each; tablets in between 2–4 a row. No page buttons
 * (owner, 28 Nov 2026: "keep scrolling down like on a phone"): 24 cards, then 24 more as the end comes near.
 */
const PAGE = { cols: 4, step: 12 } // 12 at a time (owner, 1 Dec 2026: "it loads too much at once and feels slow")
function CardGrid({ shown, fit, gridRef, label, card, reset }: { shown: { post: Post; level: Level }[]; fit: boolean; gridRef: React.RefObject<HTMLDivElement | null>; label: string; card: (x: { post: Post; level: Level }) => React.ReactNode; reset: string }) {
  // the whole page scrolls (owner, 28 Nov 2026), so the end is watched against the window
  const e = useEndless(shown, PAGE.step, null, reset)
  return (
    <div>
      <h2 id="bd-list" className="sr-only">{label}</h2>
      <div ref={gridRef}>
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2 sm:gap-3 fit:gap-2.5 fit:items-start" style={fit ? { gridTemplateColumns: `repeat(${PAGE.cols}, minmax(0, 1fr))` } : undefined} aria-labelledby="bd-list">
          {e.items.map(card)}
          {e.busy && Array.from({ length: e.next }, (_, i) => <CardSkeleton key={`sk-${i}`} />)}
        </ul>
        <EndlessEnd e={e} />
      </div>
    </div>
  )
}

/** the outline of a card while the next ones load (owner, 1 Dec 2026) */
export function CardSkeleton() {
  return (
    <li className="bd-card bd-skel relative p-3 sm:p-3.5 flex flex-col gap-2 min-w-0" aria-hidden>
      <div className="flex items-start gap-3"><span className="skl w-10 h-10 sm:w-11 sm:h-11 rounded-xl shrink-0" /><span className="flex-1 space-y-1.5 pt-0.5"><span className="skl block h-3.5 w-4/5" /><span className="skl block h-3 w-1/2" /></span></div>
      <span className="skl block h-4 w-3/5" />
      <span className="flex gap-1.5"><span className="skl block h-5 w-16 rounded-full" /><span className="skl block h-5 w-20 rounded-full" /><span className="skl block h-5 w-12 rounded-full" /></span>
      <span className="skl block h-3 w-2/3" />
      <span className="skl hidden sm:block h-9 w-full rounded-full mt-1" />
    </li>
  )
}
/** the whole board while the posts first load */
function BoardSkeleton() {
  const { t } = useI18n()
  return (
    <div className="space-y-3"><p className="sr-only" role="status">{t('c.loading')}</p>
      <div className="flex gap-1.5" aria-hidden>{[64, 80, 72, 88].map((w) => <span key={w} className="skl block h-8 rounded-full" style={{ width: w }} />)}</div>
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2 sm:gap-3">{Array.from({ length: 8 }, (_, i) => <CardSkeleton key={i} />)}</ul>
    </div>
  )
}

/** what the main button says: my post → manage · an employer looking at another's post → view · a job seeker → apply / my application */
const actionKey = (post: Post, viewer: 'seeker' | 'employer', applied: boolean) =>
  post.employerId === MY_EMPLOYER ? 'm.bd.manage' : viewer === 'employer' ? 'm.bd.view' : applied ? 'm.bd.applied' : 'm.bd.apply'

/**
 * One post on the board, in three shapes from the same markup:
 *  · phones — one row each, like a job app (owner, Oct 2026, option ก): letter, title, company, the ring in short and the yellow
 *    label, and the places on the right; a tap anywhere on the row opens the details sheet
 *  · tablets — centred like the reference cards, with the full ring label, places/queue, fill and two buttons
 *  · computers — a compact row card (letter beside the text) so 4 × 2 fit the screen
 */
function BoardCard({ post, level, reached, applied, viewer, onOpen }: { post: Post; level: Level; reached: boolean; applied: boolean; viewer: 'seeker' | 'employer'; onOpen: () => void }) {
  const { t } = useI18n()
  const N = useNames()
  const { ago } = useRel()
  const { counts, now } = useMatch()
  const c = counts[post.id] ?? { held: 0, pending: 0, reserved: 0 }, cap = capacityOf(post), left = Math.max(0, cap - c.held)
  const act = t(actionKey(post, viewer, applied))
  const ring = reached ? t('m.lv.reached', { l: t(`m.lv.to.${level}` as never) }) : t(`m.lv.${level}` as never)
  // owner, 27 Nov 2026 ("every post looks the same, I can't tell what stands out"): the pay first, the benefits as icons, and a
  // few plain highlights (new, fits your pin, places left). The ring stays one colour: a colour scale read as a quality grade.
  const fresh = now - Date.parse(post.releasedAt) < 3 * DAY_MS
  const fits = viewer === 'seeker' && level === 1 && !reached
  return (
    <li data-fit-item className="bd-card relative p-3 sm:p-3.5 flex flex-col gap-1.5 text-left min-w-0">
      <div className="flex items-start gap-3 min-w-0">
        <div className="relative shrink-0">
          <span aria-hidden className={`bd-av ${avatarTone(post.company)} w-10 h-10 sm:w-11 sm:h-11 text-base rounded-xl grid place-items-center font-bold`}>{post.company.trim().charAt(0).toUpperCase()}</span>
          {/* not verified: a small warning on the letter (verified: the tick after the name) */}
          {!post.verified && <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full grid place-items-center ring-2 ring-[rgb(var(--surface))] bg-warn-bg text-warn-fg" title={t('m.vf.unverified')}>
            <Icon name="warn" size={12} /><span className="sr-only">{t('m.vf.unverified')}</span></span>}
        </div>
        <div className="min-w-0 flex-1">
          {/* the whole card opens the details (the title button stretches over it) */}
          <h3 className="font-semibold leading-snug text-[0.9375rem] line-clamp-2"><button type="button" onClick={onOpen} className="block w-full text-left hover:underline underline-offset-4 after:absolute after:inset-0 after:content-[''] after:rounded-[inherit] focus-visible:outline-none [&:focus-visible]:after:ring-2 [&:focus-visible]:after:ring-primary"><span className="[overflow-wrap:anywhere] line-clamp-2">{post.position}</span></button></h3>
          <p className="text-xs sm:text-sm text-muted [overflow-wrap:anywhere] line-clamp-1">{post.company}<VerifyTick post={post} size={13} /></p>
          <EmployerRating employerId={post.employerId} compact />
        </div>
        <SaveButton postId={post.id} title={post.position} className="relative z-[1] -mt-1 shrink-0" />
      </div>
      <p className={`bd-pay ${post.salary ? '' : 'is-none'}`}><Icon name="funding" size={16} className="shrink-0" />{post.salary ? N.money(post.salary) : t('bd.noPay')}</p>
      {post.benefits.length > 0 && <ul className="flex flex-wrap gap-x-2.5 gap-y-1 text-xs text-muted" aria-label={t('m.f.benefits')}>{post.benefits.map((b) => <li key={b} className="inline-flex items-center gap-1" title={N.benefit(b)}><Icon name={BEN_ICON[b]} size={14} className="text-ok-fg" /><span className="sr-only sm:not-sr-only">{N.benefit(b)}</span></li>)}</ul>}
      <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 min-w-0 [&>*]:whitespace-nowrap">
        {fits && <span className="chip bg-primary/15 text-primary border-primary/40 text-[0.6875rem] sm:text-xs font-semibold"><Icon name="target" size={12} />{t('bd.fits')}</span>}
        {fresh && <span className="chip bg-ok-bg text-ok-fg border-ok-line text-[0.6875rem] sm:text-xs font-semibold"><Icon name="star" size={12} />{t('m.pin.new')}</span>}
        <span className={`chip text-[0.6875rem] sm:text-xs ${left === 0 ? 'bg-surface3 text-muted border-line' : left <= 1 ? 'bg-warn-bg text-warn-fg border-warn-line font-semibold' : 'bg-surface3 border-line'}`}><Icon name="users" size={12} />{left === 0 ? t('bd.full', { q: c.reserved }) : t('bd.left', { n: left })}</span>
        {reached && <span className="chip rar rar-1 text-[0.6875rem] sm:text-xs min-w-0" title={ring}><ReachRings level={level} size={11} /><span className="sr-only">{t('m.lv.ring', { n: level })} · {ring}</span><span aria-hidden className="truncate">{t(`m.lv.${level}` as never)}</span></span>}
        {post.sample && <SampleBadge className="text-[0.6875rem] sm:text-xs shrink-0" />}{post.demo && <DemoBadge className="text-[0.6875rem] sm:text-xs shrink-0" />}
      </div>
      <p className="text-xs text-muted flex flex-wrap items-center gap-x-1.5"><Icon name="pin" size={13} />{N.place(post.country, post.province)}<span aria-hidden>·</span>{N.industry(post.industry)}<span aria-hidden>·</span>{ago(post.releasedAt)}</p>
      {/* QA, Oct 2026: one button per card (the title opens the details), tinted — the page's one solid button is "+ Post" */}
      <div className="hidden sm:grid mt-auto pt-1">
        <NavLink to={`post?id=${post.id}`} className="btn-soft text-sm justify-center !rounded-full relative z-[1] fit:!min-h-[36px]" aria-label={`${act}: ${post.position}`}>{act}</NavLink>
      </div>
    </li>
  )
}
/** the benefits as small icons on the card */
const BEN_ICON: Record<Post['benefits'][number], IconName> = { housing: 'home', meals: 'meals', insurance: 'shield', workDocs: 'documents' }
/** a steady colour per employer for the letter (owner, 27 Nov 2026: the cards looked alike); by name, so it never ranks anyone */
export const avatarTone = (name: string) => `bd-av-${[...name.trim()].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % 6}`

/** the details panel: everything about the post, where it is, and what to do next — without leaving the board */
function PostPanel({ titleId, post, level, reached, applied, viewer }: { titleId: string; post: Post; level: Level; reached: boolean; applied: boolean; viewer: 'seeker' | 'employer' }) {
  const { t } = useI18n()
  const N = useNames()
  const { ago } = useRel()
  const { counts } = useMatch()
  const c = counts[post.id] ?? { held: 0, pending: 0, reserved: 0 }, cap = capacityOf(post)
  const mine = post.employerId === MY_EMPLOYER
  return (<>
    <div className="flex flex-col items-center text-center gap-2 pt-2">
      <span aria-hidden className={`rar-${level} rar-avatar w-16 h-16 rounded-full grid place-items-center text-2xl font-bold`}>{post.company.trim().charAt(0).toUpperCase()}</span>
      <h2 id={titleId} className="h2 px-8">{post.position}</h2>
      <p className="text-sm text-muted">{post.company}<VerifyTick post={post} /></p>
      <p className="text-xs text-muted flex flex-wrap justify-center gap-x-3 gap-y-1"><span className="inline-flex items-center gap-1"><Icon name="pin" size={13} />{N.place(post.country, post.province)}</span><span className="inline-flex items-center gap-1"><Icon name="business" size={13} />{N.industry(post.industry)}</span><span className="inline-flex items-center gap-1"><Icon name="clock" size={13} />{ago(post.releasedAt)}</span></p>
      <div className="flex flex-wrap justify-center gap-1.5"><LevelBadge level={level} reached={reached} />
        <UnverifiedChip post={post} />
        {post.sample && <SampleBadge />}{post.demo && <DemoBadge />}</div>
    </div>
    <dl className="grid grid-cols-3 gap-2 text-center">
      {([[`${c.held}/${cap}`, 'm.bd.places'], [c.reserved, 'm.bd.queue'], [`${post.minYears}+`, 'm.bd.years']] as const).map(([v, k]) => (
        <div key={k} className="card-i !p-3"><dd className="text-lg font-bold">{v}</dd><dt className="text-xs text-muted">{t(k)}</dt></div>))}
    </dl>
    {post.sample && <SampleNote />}
    {!post.verified && !mine && viewer === 'seeker' && <p className="text-xs text-warn-fg">{t('m.vf.warnSeeker')}</p>}
    <PostFacts post={post} />
    <p className="text-sm">{post.skills.map(N.skill).join(' · ')}</p>
    {post.details && <p className="text-sm text-muted border-t border-line pt-3">{post.details}</p>}
    <TranslatedNote post={post} />
    <div className="rounded-xl overflow-hidden border border-line">
      <GeoMap className="h-[220px]" label={t('m.bd.where', { p: N.place(post.country, post.province) })} country={post.country} province={post.province}
        pins={[{ country: post.country, province: post.province, label: post.position, tone: 'post' }]} onPickCountry={() => {}} onPickProvince={() => {}} />
    </div>
    <div className="grid grid-cols-2 gap-2 sticky bottom-0 z-10 -mx-5 px-5 py-3 bg-surface2 border-t border-line sm:static sm:mx-0 sm:p-0 sm:bg-transparent sm:border-0">
      <NavLink to={`post?id=${post.id}`} className="btn-ghost text-sm justify-center !rounded-full">{t('m.bd.openFull')}</NavLink>
      <NavLink to={`post?id=${post.id}`} className="btn-primary text-sm justify-center !rounded-full">{t(actionKey(post, viewer, applied))}</NavLink>
    </div>
    {!mine && viewer === 'seeker' && <div className="border-t border-line pt-3"><ReportButton postId={post.id} /></div>}
  </>)
}
