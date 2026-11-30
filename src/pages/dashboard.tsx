import { NavLink } from '../store'
import { useI18n } from '../i18n'
import { useAuth } from '../auth'
import { useMatch } from '../matchData'
import { ME, MY_EMPLOYER } from '../domain/match/types'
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
  return <div className="space-y-5 max-w-5xl mx-auto"><Hero /><Dashboard /></div>
}

export function Dashboard() {
  const { t } = useI18n()
  const { user } = useAuth()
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
        <ul className="grid grid-cols-2 sm:grid-cols-3 gap-2">{tiles.map((x) => (
          <li key={x.t + x.to}><NavLink to={x.to} className={`dash-tile ${x.cat}`}>
            <span className="min-w-0"><span className="block font-bold leading-tight">{t(x.t as never)}</span><span className="block text-xs text-muted leading-snug mt-0.5">{t(x.d as never)}</span></span>
            <span className="dash-tile-ic" aria-hidden><Icon name={x.icon} size={22} /></span>
          </NavLink></li>))}</ul>
      </section>

      {/* the 3D city (owner, 30 Nov 2026: a highlight nobody found) */}
      <NavLink to="city3d" className="dash-3d"><span className="min-w-0"><span className="block font-bold leading-tight">{t('t.city3d')}</span><span className="block text-xs leading-snug mt-0.5 opacity-90">{t('t.city3d.d')}</span></span><span className="dash-3d-ic" aria-hidden><Icon name="business" size={22} /></span></NavLink>

      <section aria-labelledby="dash-more">
        <h2 id="dash-more" className="sr-only">{t('dash.more')}</h2>
        <ul className="grid grid-cols-5 gap-1">{small.map((x) => (
          <li key={x.to}><NavLink to={x.to} className={`dash-small ${x.sos ? 'is-sos' : ''}`}><span className="dash-small-ic" aria-hidden><Icon name={x.icon} size={19} /></span><span className="text-xs leading-tight text-center">{t(x.t as never)}</span></NavLink></li>))}</ul>
      </section>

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
