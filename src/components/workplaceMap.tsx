// The workplace on a map with buttons for the map apps (owner, 28 Nov 2026). Before matching: the province and the area only, with
// a search in the map app; after matching (and for the post's employer): the exact pin, a street map and directions.
import { lazy, Suspense, useState, type ReactNode } from 'react'
import { useI18n } from '../i18n'
import { tr } from '../i18n/core'
import { mapLinks, parsePoint, type MapApp, type Point } from '../domain/mapLinks'
import type { Country, Post } from '../domain/match/types'
import { usePostPin } from '../postLocation'
import { Icon } from './icons'
import { useNames } from '../pages/match'

const PinMap = lazy(() => import('./pinMap').then((m) => ({ default: m.PinMap })))
const APP_NAME: Record<MapApp, string> = { google: 'Google Maps', apple: 'Apple Maps', amap: '高德地图 Amap', baidu: '百度地图 Baidu' }

/** "open in …" and "directions" for the map apps of the country */
export function MapButtons({ country, at, name, go = true }: { country: Country; at: Point | null; name: string; go?: boolean }) {
  const { t } = useI18n()
  return (
    // small pills with the app's name (owner, 30 Nov 2026: two big buttons under every job took the screen); the full words are the label
    <div className="flex flex-wrap gap-1.5">{mapLinks(country, at, name).map((l) => (
      <span key={l.app} className="inline-flex flex-wrap gap-1.5">
        <a href={l.open} target="_blank" rel="noopener noreferrer" className="map-pill" aria-label={t('mp.open', { app: APP_NAME[l.app] })}><Icon name="external" size={12} />{APP_NAME[l.app]}</a>
        {go && at && <a href={l.go} target="_blank" rel="noopener noreferrer" className="map-pill is-go" aria-label={t('mp.go', { app: APP_NAME[l.app] })}><Icon name="plane" size={12} />{t('mp.go', { app: APP_NAME[l.app] })}</a>}
      </span>))}</div>
  )
}

/** the place of work of one post as this viewer may see it */
export function WorkplaceMap({ post, map = true, fallback }: { post: Post; map?: boolean; fallback?: ReactNode }) {
  const { t } = useI18n()
  const N = useNames()
  const { pin, may, mine, problem } = usePostPin(post.id)
  const [shown, setShown] = useState(map)
  const where = [post.extras?.area, N.place(post.country, post.province)].filter(Boolean).join(' ')
  // the map apps of China read Chinese: search there with the Chinese names of the province and the country
  const search = post.country === 'CN' ? [post.extras?.area, tr(`prov.${post.province}` as never, undefined, 'zh'), tr('geo.c.CN' as never, undefined, 'zh')].filter(Boolean).join(' ') : where
  return (
    <div className="space-y-2.5">
      {pin ? (<>
        <p className="text-sm flex items-start gap-2"><Icon name="pin" size={16} className="text-primary mt-0.5 shrink-0" /><span><b>{t('mp.exact')}</b>{!mine && <span className="text-muted"> · {t('mp.exactWhy')}</span>}</span></p>
        {shown ? <Suspense fallback={<div className="h-56 rounded-xl bg-surface3 animate-pulse" />}><PinMap value={pin} className="h-56 sm:h-64" label={t('mp.mapOf', { p: where })} /></Suspense>
          : <button type="button" className="btn-ghost text-sm" onClick={() => setShown(true)}><Icon name="globe" size={15} />{t('mp.show')}</button>}
        <MapButtons country={post.country} at={pin} name={`${post.company} ${search}`} />
      </>) : (<>
        {fallback}
        <p className="text-sm text-muted flex items-start gap-2"><Icon name="lock" size={15} className="mt-0.5 shrink-0" />{t(may ? (mine ? 'mp.noPinMine' : 'mp.noPin') : 'mp.afterMatch')}</p>
        <MapButtons country={post.country} at={null} name={search} go={false} />
      </>)}
      {problem === 'dbOld' && <p className="text-xs text-warn-fg">{t('mp.dbOld')}</p>}
    </div>
  )
}

/**
 * Setting the pin in the post form (owner, 28 Nov 2026): tap the map or drag the pin, use where I am now, or paste a point or a
 * Google Maps link. Only matched workers (and the team) will see it; everyone else sees the area.
 */
export function PinPicker({ value, onChange, province, mapClass = 'h-64 sm:h-72' }: { value: Point | null; onChange: (p: Point | null) => void; province: string | null; /** the map's height (the post form keeps it lower so the step fits a computer screen) */ mapClass?: string }) {
  const { t } = useI18n()
  const [paste, setPaste] = useState(''), [msg, setMsg] = useState<string | null>(null)
  const here = () => {
    if (!navigator.geolocation) { setMsg(t('mp.hereNo')); return }
    setMsg(t('mp.hereBusy'))
    navigator.geolocation.getCurrentPosition((pos) => { onChange({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setMsg(null) }, () => setMsg(t('mp.hereNo')), { enableHighAccuracy: true, timeout: 10000 })
  }
  const use = () => { const p = parsePoint(paste); if (p) { onChange(p); setPaste(''); setMsg(null) } else setMsg(t('mp.pasteBad')) }
  return (
    <div className="space-y-2.5">
      <p className="text-sm font-medium">{t('mp.pickH')}</p>
      <p className="text-xs text-muted flex items-start gap-1.5"><Icon name="lock" size={13} className="mt-0.5 shrink-0" />{t('mp.pickNote')}</p>
      <Suspense fallback={<div className="h-64 rounded-xl bg-surface3 animate-pulse" />}><PinMap value={value} onPick={onChange} province={province ?? undefined} className={mapClass} label={t('mp.pickLabel')} /></Suspense>
      <p className="text-xs text-muted">{value ? t('mp.picked', { p: `${value.lat.toFixed(5)}, ${value.lng.toFixed(5)}` }) : t('mp.pickHow')}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-ghost text-sm" onClick={here}><Icon name="target" size={15} />{t('mp.here')}</button>
        {value && <button type="button" className="btn-ghost text-sm text-danger-fg" onClick={() => onChange(null)}><Icon name="trash" size={15} />{t('mp.clear')}</button>}
      </div>
      <div className="flex gap-2"><input className="input flex-1" value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={t('mp.pastePh')} aria-label={t('mp.pastePh')} autoComplete="off" />
        <button type="button" className="btn-ghost text-sm shrink-0" disabled={!paste.trim()} onClick={use}>{t('mp.paste')}</button></div>
      {msg && <p className="text-xs text-warn-fg" role="status">{msg}</p>}
    </div>
  )
}
