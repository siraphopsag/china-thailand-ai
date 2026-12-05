import { useState } from 'react'
import { NavLink } from '../store'
import { useI18n } from '../i18n'
import { useAuth } from '../auth'
import { useMatch } from '../matchData'
import { ME, MY_EMPLOYER, type Post } from '../domain/match/types'
import { CASE_STEPS, currentStep } from '../domain/match/cases'
import type { GeoCode } from '../geo'
import { GeoMap, type MapPin } from '../components/geomap'
import { useNames } from './match'
import { avatarTone } from './board'
import { Icon, type IconName } from '../components/icons'
import { Hero, Journey, Landing } from './home'

/**
 * The signed-in home (owner, 30 Nov 2026, with LINE MAN and LINE as the reference: "too big, I don't know where to look"):
 * one "next step" row, a 2 × 3 grid of services (title, one short line, a coloured icon), a row of small shortcuts, and the
 * explanation of the three systems folded away, under the cover. Visitors who have not chosen a role still get the Landing.
 */
type Tile = { to: string; icon: IconName; cat: string; t: string; d: string }
type Next = { to: string; icon: IconName; t: string; d: string; n?: number }

export function HomeRoute() {
  const { status } = useAuth()
  const { st } = useMatch()
  if (status === 'signedOut' || status === 'loading' || !st.role) return <Landing />
  // signed in: the cover first, then the services right under it
  return <div className="space-y-5 max-w-5xl mx-auto md:max-w-none"><Hero /><div className="md:hidden"><Dashboard /></div><div className="hidden md:block"><DeskDashboard /></div></div>
}

export function useDash() {
  const { st } = useMatch()
  const seeker = st.role === 'seeker'
  const myPosts = st.posts.filter((p) => p.employerId === MY_EMPLOYER)
  const applied = st.acceptances.filter((a) => a.seekerId === ME).length
  const waiting = st.acceptances.filter((a) => a.status === 'accepted' && myPosts.some((p) => p.id === a.postId)).length

  const next: Next = seeker
    ? st.cases.length ? { to: 'case', icon: 'plane', t: 'dash.n.case', d: 'dash.n.case.d' }
      : applied ? { to: 'applied', icon: 'posts', t: 'ap2.title', d: 't.applied.d' }
      : !st.me.pins.length ? { to: 'seek', icon: 'pin', t: 'dash.n.pin', d: 'dash.n.pin.d' }
      : { to: 'board', icon: 'store', t: 'dash.n.board', d: 'dash.n.board.d' }
    : !st.employerVerify ? { to: 'hire', icon: 'verified', t: 'dash.n.verify', d: 'dash.n.verify.d' }
      : !myPosts.length ? { to: 'hire', icon: 'plus', t: 'dash.n.post', d: 'dash.n.post.d' }
      : waiting ? { to: 'hire?tab=mine', icon: 'users', t: 'dash.n.apps', d: 'dash.n.apps.d', n: waiting }
      : st.cases.length ? { to: 'case', icon: 'plane', t: 'dash.n.case', d: 'dash.n.case.d' }
      : { to: 'hire?tab=mine', icon: 'posts', t: 'dash.n.mine', d: 'dash.n.mine.d' }

  const tiles: Tile[] = seeker ? [
    { to: 'board', icon: 'store', cat: 'cat-people', t: 't.board', d: 't.board.d' },
    { to: 'applied', icon: 'posts', cat: 'cat-pay', t: 't.applied', d: 't.applied.d' },
    { to: 'chats', icon: 'chat', cat: 'cat-time', t: 't.chats', d: 't.chats.d' },
    { to: 'seek', icon: 'pin', cat: 'cat-place', t: 't.seek', d: 't.seek.d' },
    { to: 'contract', icon: 'documents', cat: 'cat-doc', t: 't.contract', d: 't.contract.d' },
    { to: 'case', icon: 'plane', cat: 'cat-home', t: 't.case', d: 't.case.d' },
  ] : [
    { to: 'hire', icon: 'plus', cat: 'cat-people', t: 't.hire', d: 't.hire.d' },
    { to: 'hire?tab=mine', icon: 'posts', cat: 'cat-place', t: 't.mine', d: 't.mine.d' },
    { to: 'chats', icon: 'chat', cat: 'cat-time', t: 't.chats', d: 't.chats.e' },
    { to: 'contract', icon: 'documents', cat: 'cat-doc', t: 't.contract.e', d: 't.contract.ed' },
    { to: 'case', icon: 'plane', cat: 'cat-home', t: 't.case', d: 't.case.ed' },
    { to: 'board', icon: 'store', cat: 'cat-pay', t: 't.board.e', d: 't.board.ed' },
  ]
  const small: { to: string; icon: IconName; t: string; sos?: boolean }[] = seeker
    ? [{ to: 'ask', icon: 'legal', t: 't.ask' }, { to: 'prepare', icon: 'culture', t: 's.prepare' }, { to: 'calendar', icon: 'calendar', t: 's.calendar' }, { to: 'help', icon: 'help', t: 's.help' }, { to: 'sos', icon: 'phone', t: 's.sos', sos: true }]
    : [{ to: 'ask', icon: 'legal', t: 't.ask' }, { to: 'me', icon: 'profile', t: 's.me' }, { to: 'member', icon: 'crown', t: 's.member' }, { to: 'calendar', icon: 'calendar', t: 's.calendar' }, { to: 'help', icon: 'help', t: 's.help' }]

  // the phone (user feedback via the owner, 5 Dec 2026: "too many buttons, people who are not good with tech get lost"): four tiles
  // only, none repeating the menu bar at the bottom (search, board, posts, chats are there); the rest is under ⋯ in that bar
  const calm: Tile[] = seeker ? [
    { to: 'applied', icon: 'posts', cat: 'cat-pay', t: 't.applied', d: 't.applied.d' },
    { to: 'contract', icon: 'documents', cat: 'cat-doc', t: 't.contract', d: 't.contract.d' },
    { to: 'case', icon: 'plane', cat: 'cat-home', t: 't.case', d: 't.case.d' },
    { to: 'ask', icon: 'legal', cat: 'cat-people', t: 't.ask', d: 'dash.ask.d' },
  ] : [
    { to: 'hire', icon: 'plus', cat: 'cat-people', t: 't.hire', d: 't.hire.d' },
    { to: 'contract', icon: 'documents', cat: 'cat-doc', t: 't.contract.e', d: 't.contract.ed' },
    { to: 'case', icon: 'plane', cat: 'cat-home', t: 't.case', d: 't.case.ed' },
    { to: 'ask', icon: 'legal', cat: 'cat-pay', t: 't.ask', d: 'dash.ask.d' },
  ]
  return { seeker, myPosts, applied, waiting, next, tiles, small, calm }
}

export function Dashboard() {
  const { t } = useI18n()
  const { user } = useAuth()
  const { seeker, next, calm } = useDash()
  return (
    <div className="dash max-w-5xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-lg font-bold leading-tight min-w-0 truncate">{t('dash.hi')}{user?.name ? `, ${user.name}` : ''}</h1>
        <NavLink to="choose-role" className="dash-role shrink-0"><Icon name={seeker ? 'user' : 'business'} size={13} />{t(seeker ? 'dash.as.seeker' : 'dash.as.employer')}<span className="text-muted">· {t('dash.switch')}</span></NavLink>
      </div>

      <section aria-label={t('dash.next')}>
        <NavLink to={next.to} className="dash-next">
          <span className="dash-next-ic"><Icon name={next.icon} size={20} /></span>
          <span className="min-w-0 flex-1"><span className="block text-[0.6875rem] font-semibold text-primary">{t('dash.next')}</span>
            <span className="block font-semibold leading-snug truncate">{t(next.t as never, { n: next.n ?? 0 } as never)}</span>
            <span className="block text-xs text-muted truncate">{t(next.d as never)}</span></span>
          <Icon name="right" size={16} className="text-muted shrink-0" />
        </NavLink>
      </section>

      <section aria-labelledby="dash-sv">
        <h2 id="dash-sv" className="sr-only">{t('dash.services')}</h2>
        <ul className="grid grid-cols-2 gap-2">{calm.map((x) => (
          <li key={x.t + x.to}><NavLink to={x.to} className={`dash-tile ${x.cat}`}>
            <span className="min-w-0"><span className="block font-bold leading-tight">{t(x.t as never)}</span><span className="block text-xs text-muted leading-snug mt-0.5">{t(x.d as never)}</span></span>
            <span className="dash-tile-ic" aria-hidden><Icon name={x.icon} size={22} /></span>
          </NavLink></li>))}</ul>
      </section>

      {/* the 3D city (owner, 30 Nov 2026: a highlight nobody found) */}
      <NavLink to="city3d" className="dash-3d"><span className="min-w-0"><span className="block font-bold leading-tight">{t('t.city3d')}</span><span className="block text-xs leading-snug mt-0.5 opacity-90">{t('t.city3d.d')}</span></span><span className="dash-3d-ic" aria-hidden><Icon name="business" size={22} /></span></NavLink>

      <details className="dash-about">
        <summary className="dash-next !shadow-none cursor-pointer list-none">
          <span className="dash-next-ic !bg-surface3 !text-ink"><Icon name="info" size={18} /></span>
          <span className="min-w-0 flex-1"><span className="block font-semibold leading-snug">{t('dash.about')}</span><span className="block text-xs text-muted truncate">{t('dash.about.d')}</span></span>
          <Icon name="down" size={16} className="text-muted shrink-0 dash-about-chev" />
        </summary>
        <div className="pt-4"><Journey /></div>
      </details>
    </div>
  )
}

/**
 * The signed-in home on a computer or an iPad (owner, 30 Nov 2026: "on a computer use the space; design the computer and the phone
 * separately", with a dashboard clip as the reference): the Thailand–China map large in the middle with my jobs or my posts on it
 * and short labels floating over it; beside it an overview of four numbers and the next step; under them the case with its 9 steps
 * as a bar, the latest chats and the services. iPad upright: two columns.
 */
const OPEN = ['accepted', 'confirmed', 'forwarded']
export function DeskDashboard() {
  const { t } = useI18n()
  const { user } = useAuth()
  const N = useNames()
  const { st } = useMatch()
  const { seeker, myPosts, applied, waiting, next, tiles, small } = useDash()
  const [country, setCountry] = useState<GeoCode | null>(null)
  const [province, setProvince] = useState<string | null>(null)
  const mine = st.acceptances.filter((a) => a.seekerId === ME)
  const appliedPosts = mine.map((a) => ({ a, p: st.posts.find((x) => x.id === a.postId) })).filter((x): x is { a: typeof x.a; p: Post } => !!x.p)
  const livePosts = myPosts.filter((p) => !p.hidden)
  const pins: MapPin[] = seeker
    ? [...appliedPosts.map(({ p }) => ({ country: p.country, province: p.province, label: p.position, tone: 'post' as const })), ...st.me.pins.map((p) => ({ country: p.country, province: p.province, label: N.place(p.country, p.province), tone: 'mine' as const }))]
    : livePosts.map((p) => ({ country: p.country, province: p.province, label: p.position, tone: 'post' as const }))
  const floating = seeker
    ? appliedPosts.slice(0, 4).map(({ a, p }) => ({ id: a.id, to: `post?id=${p.id}`, t: p.position, d: N.place(p.country, p.province), chip: t(`ap2.st.${a.status}` as never) }))
    : livePosts.slice(0, 4).map((p) => ({ id: p.id, to: `post?id=${p.id}`, t: p.position, d: N.place(p.country, p.province), chip: `${t('dk.s.applicants')} ${st.acceptances.filter((a) => a.postId === p.id).length}` }))
  const myCase = seeker ? st.cases.find((c) => c.seekerId === ME) : st.cases.find((c) => myPosts.some((p) => p.id === c.postId))
  const casePost = myCase && st.posts.find((p) => p.id === myCase.postId)
  const done = myCase ? CASE_STEPS.filter((s) => myCase.steps[s]).length : 0
  const now = myCase ? currentStep(myCase) : null
  const openChats = st.acceptances.filter((a) => OPEN.includes(a.status)).flatMap((a) => {
    const p = st.posts.find((x) => x.id === a.postId)
    if (!p || (a.seekerId !== ME && p.employerId !== MY_EMPLOYER)) return []
    return [{ a, p, side: a.seekerId === ME ? 'seeker' : 'employer' }]
  }).sort((x, y) => (x.a.at < y.a.at ? 1 : -1))
  const chats = openChats.slice(0, 3)
  const caseStep = myCase ? `${Math.min(done + 1, CASE_STEPS.length)}/${CASE_STEPS.length}` : '–'
  const stats: { k: string; v: string; to: string; icon: IconName; cat: string }[] = seeker ? [
    { k: 'dk.s.applied', v: String(applied), to: 'applied', icon: 'posts', cat: 'cat-pay' },
    { k: 'dk.s.chats', v: String(openChats.length), to: 'chats', icon: 'chat', cat: 'cat-time' },
    { k: 'dk.s.pins', v: `${st.me.pins.length}/${st.member ? 10 : 5}`, to: 'seek', icon: 'pin', cat: 'cat-place' },
    { k: 'dk.s.case', v: caseStep, to: 'case', icon: 'plane', cat: 'cat-home' },
  ] : [
    { k: 'dk.s.posts', v: String(livePosts.length), to: 'hire?tab=mine', icon: 'posts', cat: 'cat-place' },
    { k: 'dk.s.waiting', v: String(waiting), to: 'hire?tab=mine', icon: 'users', cat: 'cat-people' },
    { k: 'dk.s.applicants', v: String(st.acceptances.filter((a) => myPosts.some((p) => p.id === a.postId)).length), to: 'hire?tab=mine', icon: 'user', cat: 'cat-pay' },
    { k: 'dk.s.case', v: caseStep, to: 'case', icon: 'plane', cat: 'cat-home' },
  ]
  return (
    <div className="dk space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold leading-tight min-w-0 truncate">{t('dash.hi')}{user?.name ? `, ${user.name}` : ''}</h1>
        <NavLink to="choose-role" className="dash-role shrink-0"><Icon name={seeker ? 'user' : 'business'} size={13} />{t(seeker ? 'dash.as.seeker' : 'dash.as.employer')}<span className="text-muted">· {t('dash.switch')}</span></NavLink>
      </div>
      {/* owner, 1 Dec 2026: "some boxes and icons are too small, the home still looks odd": bigger icons and numbers, the services as
          full tiles, the case across the whole width with every step named, no half-empty boxes */}
      <div className="grid grid-cols-2 lg:grid-cols-12 gap-3">
        {/* the map, large, with my jobs / my posts floating over it */}
        <section aria-labelledby="dk-map" className="dk-map col-span-2 lg:col-span-8 lg:row-span-2">
          <GeoMap className="h-[360px] lg:h-full lg:min-h-[440px]" label={t('dk.map')} country={country} province={province} pins={pins} onPickCountry={(c) => { setCountry(c); setProvince(null) }} onPickProvince={setProvince} />
          <div className="dk-map-head"><h2 id="dk-map" className="dk-h leading-tight">{t('dk.map')}</h2><p className="text-sm text-muted">{t(seeker ? 'dk.map.seeker' : 'dk.map.employer')}</p></div>
          {floating.length > 0 ? (
            <ul className="dk-float">{floating.map((x) => (
              <li key={x.id}><NavLink to={x.to} className="dk-pill"><span className="dk-dot" aria-hidden /><span className="min-w-0"><span className="block font-semibold leading-tight truncate">{x.t}</span><span className="block text-xs text-muted truncate">{x.d}</span></span><span className="dk-chip">{x.chip}</span></NavLink></li>))}</ul>
          ) : <p className="dk-float dk-pill text-sm text-muted">{t('dk.map.none')}</p>}
        </section>
        {/* overview: four numbers */}
        <section aria-labelledby="dk-ov" className="dk-card col-span-2 md:col-span-1 lg:col-span-4">
          <h2 id="dk-ov" className="dk-h mb-2.5">{t('dk.overview')}</h2>
          <ul className="grid grid-cols-2 gap-2.5">{stats.map((s) => (
            <li key={s.k}><NavLink to={s.to} className={`dk-stat ${s.cat}`}>
              <span className="flex items-start justify-between gap-1"><span className="text-sm text-muted leading-tight">{t(s.k as never)}</span><span className="cat-ic dk-stat-ic" aria-hidden><Icon name={s.icon} size={18} /></span></span>
              <span className="dk-num">{s.v}</span>
            </NavLink></li>))}</ul>
        </section>
        {/* the next step */}
        <section aria-label={t('dash.next')} className="col-span-2 md:col-span-1 lg:col-span-4">
          <NavLink to={next.to} className="dash-next dk-next h-full">
            <span className="dash-next-ic"><Icon name={next.icon} size={24} /></span>
            <span className="min-w-0 flex-1"><span className="block text-xs font-semibold text-primary">{t('dash.next')}</span>
              <span className="block text-[1.0625rem] font-semibold leading-snug">{t(next.t as never, { n: next.n ?? 0 } as never)}</span>
              <span className="block text-sm text-muted">{t(next.d as never)}</span></span>
            <Icon name="right" size={18} className="text-muted shrink-0" />
          </NavLink>
        </section>
        {/* services: full tiles, and the small shortcuts under them */}
        <section aria-labelledby="dk-sv" className="dk-card col-span-2 lg:col-span-8">
          <h2 id="dk-sv" className="dk-h mb-2.5">{t('dk.services')}</h2>
          <ul className="grid grid-cols-2 xl:grid-cols-3 gap-2.5">{tiles.map((x) => (
            <li key={x.t + x.to}><NavLink to={x.to} className={`dash-tile dk-tile ${x.cat}`}>
              <span className="min-w-0"><span className="block font-bold leading-tight">{t(x.t as never)}</span><span className="block text-sm text-muted leading-snug mt-0.5">{t(x.d as never)}</span></span>
              <span className="dash-tile-ic" aria-hidden><Icon name={x.icon} size={24} /></span>
            </NavLink></li>))}</ul>
          <ul className="grid grid-cols-5 gap-2 mt-3 pt-3 border-t border-line">{small.map((x) => (
            <li key={x.to}><NavLink to={x.to} className={`dash-small dk-small ${x.sos ? 'is-sos' : ''}`}><span className="dash-small-ic" aria-hidden><Icon name={x.icon} size={22} /></span><span className="text-sm leading-tight text-center">{t(x.t as never)}</span></NavLink></li>))}</ul>
        </section>
        {/* the latest chats */}
        <section aria-labelledby="dk-chats" className="dk-card col-span-2 lg:col-span-4 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-2"><h2 id="dk-chats" className="dk-h">{t('dk.chats')}</h2><NavLink to="chats" className="text-sm text-primary hover:underline">{t('dk.chats.all')}</NavLink></div>
          {chats.length ? <ul className="space-y-1.5">{chats.map(({ a, p, side }) => (
            <li key={a.id}><NavLink to={`chat?acc=${a.id}`} className="dk-row">
              <span aria-hidden className={`bd-av ${avatarTone(p.company)} w-11 h-11 rounded-full grid place-items-center text-lg font-bold shrink-0`}>{(side === 'seeker' ? p.company : a.seekerName ?? p.position).trim().charAt(0).toUpperCase()}</span>
              <span className="min-w-0 flex-1"><span className="block font-semibold truncate">{side === 'seeker' ? p.company : a.seekerName ?? p.position}</span><span className="block text-sm text-muted truncate">{p.position}</span></span>
              <Icon name="chat" size={18} className="text-muted shrink-0" />
            </NavLink></li>))}</ul> : <p className="text-sm text-muted">{t('dk.chats.none')}</p>}
          {/* the 3D city fills the column under the chats (owner, 1 Dec 2026: no half-empty boxes) */}
          <NavLink to="city3d" className="dash-3d mt-auto"><span className="min-w-0"><span className="block font-bold leading-tight">{t('t.city3d')}</span><span className="block text-sm leading-snug mt-0.5 opacity-90">{t('t.city3d.d')}</span></span><span className="dash-3d-ic" aria-hidden><Icon name="business" size={24} /></span></NavLink>
          <NavLink to="chats" className="dk-more"><Icon name="chat" size={18} />{t('dk.chats.all')}<Icon name="right" size={16} className="ml-auto" /></NavLink>
        </section>
        {/* the case across the width: every step named, done ones ticked */}
        <section aria-labelledby="dk-case" className="dk-card col-span-2 lg:col-span-12">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="min-w-0"><h2 id="dk-case" className="dk-h">{t('dk.case')}</h2>
              {myCase && casePost && <p className="text-sm"><span className="font-semibold">{casePost.position}</span><span className="text-muted"> · {casePost.company}</span></p>}</div>
            {myCase && <div className="flex items-center gap-2"><span className="chip bg-brand text-brandfg border-primary/30">{now ? t('dk.case.step', { n: done + 1, m: CASE_STEPS.length }) : t('dk.case.done')}</span>
              <NavLink to="case" className="btn-primary text-sm">{t('dk.case.open')}<Icon name="right" size={14} /></NavLink></div>}
          </div>
          {myCase ? (
            <ol className="dk-track" aria-label={t('dk.case')}>{CASE_STEPS.map((s, i) => (
              <li key={s} className={myCase.steps[s] ? 'is-done' : s === now ? 'is-now' : ''} aria-current={s === now ? 'step' : undefined}>
                <span className="dk-track-dot" aria-hidden>{myCase.steps[s] ? <Icon name="check" size={14} /> : i + 1}</span>
                <span className="dk-track-t">{t(`m.cs.s.${s}` as never)}</span>
              </li>))}</ol>
          ) : <p className="text-sm text-muted">{t('dk.case.none')}</p>}
          {now && <p className="text-sm text-muted mt-3"><span className="font-semibold text-ink">{t(`m.cs.s.${now}` as never)}</span> · {t(`m.cs.d.${now}` as never)}</p>}
        </section>
      </div>
      <details className="dash-about">
        <summary className="dash-next !shadow-none cursor-pointer list-none">
          <span className="dash-next-ic"><Icon name="info" size={18} /></span>
          <span className="min-w-0 flex-1"><span className="block font-semibold leading-snug">{t('dash.about')}</span><span className="block text-xs text-muted truncate">{t('dash.about.d')}</span></span>
          <Icon name="down" size={16} className="text-muted shrink-0 dash-about-chev" />
        </summary>
        <div className="pt-4"><Journey /></div>
      </details>
    </div>
  )
}
