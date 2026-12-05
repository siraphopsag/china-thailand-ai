import { useState } from 'react'
import { useI18n } from '../i18n'
import { useMatch } from '../matchData'
import { ME, MY_EMPLOYER, type Country, type Post } from '../domain/match/types'
import type { Point } from '../domain/mapLinks'
import { City3DLauncher } from '../components/city3dLauncher'
import { Icon } from '../components/icons'
import { PlacePicker, type Spot } from '../components/placePicker'
import { Page, useNames } from './match'

/**
 * The 3D city on its own page (owner, 30 Nov 2026), reached from a tile on the home page: the workplaces of the jobs I applied
 * for (or of my posts), and the main cities of Thailand and southern China. One map at a time.
 */
const CITIES: { k: string; country: Country; at: Point }[] = [
  { k: 'bkk', country: 'TH', at: { lat: 13.7466, lng: 100.5393 } }, { k: 'cnx', country: 'TH', at: { lat: 18.7883, lng: 98.9853 } },
  { k: 'pty', country: 'TH', at: { lat: 12.9276, lng: 100.8771 } }, { k: 'hkt', country: 'TH', at: { lat: 7.8804, lng: 98.3923 } },
  { k: 'nng', country: 'CN', at: { lat: 22.8170, lng: 108.3665 } }, { k: 'can', country: 'CN', at: { lat: 23.1291, lng: 113.2644 } },
  { k: 'szx', country: 'CN', at: { lat: 22.5431, lng: 114.0579 } }, { k: 'kmg', country: 'CN', at: { lat: 25.0389, lng: 102.7183 } },
]

export function City3DPage() {
  const { t } = useI18n()
  const N = useNames()
  const { st } = useMatch()
  const seeker = st.role !== 'employer'
  const posts: Post[] = seeker
    ? st.acceptances.filter((a) => a.seekerId === ME).map((a) => st.posts.find((p) => p.id === a.postId)).filter((p): p is Post => !!p)
    : st.posts.filter((p) => p.employerId === MY_EMPLOYER && !p.hidden)
  const [pick, setPick] = useState<{ post?: Post; city?: (typeof CITIES)[number]; spot?: Spot } | null>(posts[0] ? { post: posts[0] } : { city: CITIES[0] })
  const chip = (on: boolean) => `map-pill ${on ? 'is-go' : ''}`
  return (
    <Page title={t('c3x.title')} sub={t('c3x.sub')}>
      {/* where am I: country › province › district, or my own location (owner, 5 Dec 2026) */}
      <PlacePicker onPick={(s) => setPick({ spot: s })} />
      {posts.length > 0 && (
        <section className="space-y-1.5" aria-labelledby="c3x-mine">
          <h2 id="c3x-mine" className="text-xs font-semibold text-muted">{t(seeker ? 'c3x.myJobs' : 'c3x.mine')}</h2>
          <div className="flex flex-wrap gap-1.5">{posts.slice(0, 8).map((p) => (
            <button key={p.id} type="button" aria-pressed={pick?.post?.id === p.id} className={chip(pick?.post?.id === p.id)} onClick={() => setPick({ post: p })}>
              <Icon name="posts" size={12} />{p.position} · {N.place(p.country, p.province)}</button>))}</div>
        </section>)}
      <section className="space-y-1.5" aria-labelledby="c3x-cities">
        <h2 id="c3x-cities" className="text-xs font-semibold text-muted">{t('c3x.cities')}</h2>
        <div className="flex flex-wrap gap-1.5">{CITIES.map((c) => (
          <button key={c.k} type="button" aria-pressed={pick?.city?.k === c.k} className={chip(pick?.city?.k === c.k)} onClick={() => setPick({ city: c })}>
            <Icon name="pin" size={12} />{t(`c3x.city.${c.k}` as never)}</button>))}</div>
      </section>
      {pick?.post && <City3DLauncher key={pick.post.id} post={pick.post} big title={`${pick.post.position} · ${pick.post.company}`} />}
      {pick?.spot && <City3DLauncher key={`${pick.spot.at.lat},${pick.spot.at.lng}`} auto at={pick.spot.at} country={pick.spot.country} big title={t('pp.now' as never, { p: pick.spot.label })} desc={t('c3x.sub')} />}
      {pick?.city && <City3DLauncher key={pick.city.k} at={pick.city.at} country={pick.city.country} big title={t(`c3x.city.${pick.city.k}` as never)} desc={t('c3x.sub')} />}
    </Page>
  )
}
