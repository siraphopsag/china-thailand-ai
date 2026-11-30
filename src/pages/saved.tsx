import { useI18n } from '../i18n'
import { NavLink } from '../store'
import { useMatch } from '../matchData'
import { useSaved } from '../savedStore'
import { Icon } from '../components/icons'
import { SaveButton } from '../components/saveButton'
import { useNames } from './match'
import { avatarTone } from './board'

/**
 * My saved posts, a tab on my own profile only (owner, 1 Dec 2026: "kept in the account's profile; nobody else can see it"):
 * newest first, each opens the post; the bookmark removes it. A post that has gone says so and can be removed.
 */
export function SavedPosts() {
  const { t } = useI18n()
  const N = useNames()
  const { st } = useMatch()
  const { list, problem } = useSaved()
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted flex items-center gap-1.5"><Icon name="lock" size={13} />{t('sv.private')}</p>
      {problem === 'dbOld' && <p className="text-xs text-muted">{t('sv.local')}</p>}
      {!list.length ? (
        <div className="card text-center space-y-2 py-6"><Icon name="save" size={28} className="mx-auto text-muted" /><p className="text-sm text-muted">{t('sv.none')}</p>
          <NavLink to="board" className="btn-primary text-sm inline-flex"><Icon name="store" size={15} />{t('sv.find')}</NavLink></div>
      ) : (
        <ul className="ios-group">{list.map(({ postId }) => {
          const p = st.posts.find((x) => x.id === postId && !x.hidden)
          return (
            <li key={postId} className="ios-row">
              {p ? <>
                <span aria-hidden className={`bd-av ${avatarTone(p.company)} w-10 h-10 rounded-xl grid place-items-center font-bold shrink-0`}>{p.company.trim().charAt(0).toUpperCase()}</span>
                <NavLink to={`post?id=${p.id}`} className="ios-label !flex-[1_1_0%] hover:underline underline-offset-4">{p.position}
                  <small className="truncate">{p.company} · {N.place(p.country, p.province)}{p.salary ? ` · ${N.money(p.salary)}` : ''}</small></NavLink>
                <SaveButton postId={p.id} title={p.position} />
              </> : <>
                <span className="ios-ic" aria-hidden><Icon name="info" size={15} /></span>
                <span className="ios-label !flex-[1_1_0%] text-muted">{t('sv.gone')}</span>
                <SaveButton postId={postId} title={t('sv.gone')} />
              </>}
            </li>)
        })}</ul>
      )}
    </div>
  )
}
