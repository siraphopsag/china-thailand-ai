import { useI18n } from '../i18n'
import { NavLink } from '../store'
import { useMatch } from '../matchData'
import { ME } from '../domain/match/types'
import { Icon } from '../components/icons'
import { Page, useNames, useRel } from './match'
import { avatarTone } from './board'

/**
 * Jobs I applied for (owner, 30 Nov 2026: "after applying and chatting I could not find the post again"): every application with
 * its status and the two ways back — the chat and the post — plus the employer's page. Newest first.
 */
const CHAT_OPEN = ['accepted', 'confirmed', 'forwarded']
const TONE: Record<string, string> = { accepted: 'bg-info-bg text-info-fg border-info-line', reserved: 'bg-surface3 border-line', confirmed: 'bg-ok-bg text-ok-fg border-ok-line', rejected: 'bg-surface3 text-muted border-line', forwarded: 'bg-ok-bg text-ok-fg border-ok-line' }

export function MyApplications() {
  const { t } = useI18n()
  const N = useNames()
  const { ago } = useRel()
  const { st } = useMatch()
  const list = st.acceptances.filter((a) => a.seekerId === ME).map((a) => ({ a, p: st.posts.find((x) => x.id === a.postId) }))
    .filter((x) => x.p).sort((x, y) => Date.parse(y.a.at) - Date.parse(x.a.at))
  if (!list.length) return (
    <div className="card text-center space-y-2 py-6"><p className="text-sm text-muted">{t('ap2.none')}</p>
      <NavLink to="board" className="btn-primary text-sm inline-flex"><Icon name="store" size={15} />{t('ap2.find')}</NavLink></div>)
  return (
    <ul className="space-y-2">{list.map(({ a, p }) => {
      const post = p!
      const hasCase = st.cases.some((c) => c.accId === a.id)
      return (
        <li key={a.id} className="ap2-row">
          <div className="flex items-start gap-2.5 min-w-0">
            <span aria-hidden className={`bd-av ${avatarTone(post.company)} w-10 h-10 rounded-xl grid place-items-center font-bold shrink-0`}>{post.company.trim().charAt(0).toUpperCase()}</span>
            <div className="min-w-0 flex-1">
              <NavLink to={`post?id=${post.id}`} className="font-semibold leading-snug line-clamp-1 hover:underline underline-offset-4">{post.position}</NavLink>
              <NavLink to={`profile?id=${encodeURIComponent(post.employerId)}&k=e`} className="block text-xs text-muted truncate hover:text-ink">{post.company} · {N.place(post.country, post.province)}</NavLink>
              <p className="text-xs text-muted">{post.salary ? `${N.money(post.salary)} · ` : ''}{t('ap2.applied', { d: ago(a.at) })}</p>
            </div>
            <span className={`chip shrink-0 ${TONE[a.status] ?? 'bg-surface3 border-line'}`}>{t(`ap2.st.${a.status}` as never)}</span>
          </div>
          <div className="flex flex-wrap gap-1.5 pl-[3.1rem]">
            {CHAT_OPEN.includes(a.status) && <NavLink to={`chat?acc=${a.id}`} className="map-pill is-go"><Icon name="chat" size={12} />{t('pf.chat')}</NavLink>}
            <NavLink to={`post?id=${post.id}`} className="map-pill"><Icon name="posts" size={12} />{t('pf.viewPost')}</NavLink>
            {hasCase && <NavLink to="case" className="map-pill"><Icon name="plane" size={12} />{t('ap2.case')}</NavLink>}
          </div>
        </li>)
    })}</ul>
  )
}

export function AppliedPage() {
  const { t } = useI18n()
  return <Page title={t('ap2.title')} sub={t('ap2.sub')}><MyApplications /></Page>
}
