// "Where are you now?" (owner, 5 Dec 2026): country › province › district, or the device's own location, then the 3D city of that
// place opens. The country and province lists are the app's own; a district is found by name through the free Nominatim service
// (OpenStreetMap) only when the user presses Find, and "use my location" asks the browser for the point and then for its names.
import { useId, useRef, useState } from 'react'
import { tr, useI18n } from '../i18n'
import { ACTIVE } from '../geo'
import type { Country } from '../domain/match/types'
import type { Point } from '../domain/mapLinks'
import { findArea, nameOf, type Found } from '../domain/placeSearch'
import { provinceCenter } from './geomap'
import { ListSelect } from './listselect'
import { Icon } from './icons'
import { useNames } from '../pages/match'

export interface Spot { at: Point; country: Country; label: string; mine?: boolean }

export function PlacePicker({ onPick, country: c0 = 'TH', province: p0, me = true, compact }: {
  onPick: (s: Spot) => void; country?: Country; province?: string; me?: boolean; compact?: boolean
}) {
  const { t, lang } = useI18n()
  const N = useNames()
  const uid = useId()
  const tt = (k: string, v?: Record<string, string | number>) => t(k as never, v)
  const [country, setCountry] = useState<Country>(c0)
  const [province, setProvince] = useState<string>(p0 ?? (c0 === 'CN' ? 'CN-GD' : 'TH-10'))
  const [text, setText] = useState('')
  const [found, setFound] = useState<Found[] | null>(null)
  const [state, setState] = useState<'idle' | 'busy' | 'fail' | 'locating' | 'denied'>('idle')
  const ask = useRef<AbortController | null>(null)
  const native = (p: string) => tr(`prov.${p}` as never, undefined, country === 'TH' ? 'th' : 'zh')
  const place = (p: string) => `${N.prov(p)}, ${N.country(country)}`

  const stop = () => { ask.current?.abort(); ask.current = new AbortController(); return ask.current.signal }
  const find = async () => {
    if (!text.trim()) { void openProvince(); return }
    const signal = stop()
    setState('busy'); setFound(null)
    try { const r = await findArea(text, native(province), country, lang, signal); setFound(r); setState('idle') }
    catch (e) { if ((e as Error).name !== 'AbortError') setState('fail') }
  }
  // the province alone: Nominatim gives the town hall area of the province; the middle of its shape is the fallback
  const openProvince = async () => {
    const signal = stop()
    setState('busy'); setFound(null)
    let at: Point | null = null
    try { at = (await findArea('', native(province), country, lang, signal))[0]?.at ?? null } catch (e) { if ((e as Error).name === 'AbortError') return }
    at ??= await provinceCenter(province).catch(() => null)
    setState(at ? 'idle' : 'fail')
    if (at) onPick({ at, country, label: place(province) })
  }
  const locate = () => {
    if (!navigator.geolocation) { setState('denied'); return }
    stop(); setState('locating'); setFound(null)
    navigator.geolocation.getCurrentPosition(async (p) => {
      const at = { lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5) }
      const where: Country = at.lat > 21.5 || at.lng > 106 ? 'CN' : 'TH' // a rough guess, only for the agency search terms
      setState('idle')
      onPick({ at, country: where, label: tt('pp.mine'), mine: true })
      const name = await nameOf(at, lang).catch(() => '')
      if (name) onPick({ at, country: where, label: name, mine: true })
    }, () => setState('denied'), { enableHighAccuracy: true, timeout: 15000 })
  }
  const busy = state === 'busy' || state === 'locating'
  return (
    <section className={`pp-box ${compact ? 'is-compact' : ''}`} aria-labelledby={`${uid}-h`}>
      <div>
        <h2 id={`${uid}-h`} className="font-semibold text-sm flex items-center gap-1.5"><Icon name="pin" size={15} />{tt('pp.h')}</h2>
        {!compact && <p className="text-xs text-muted">{tt('pp.d')}</p>}
      </div>
      <div className="grid sm:grid-cols-2 gap-2">
        <div><label id={`${uid}-cl`} htmlFor={`${uid}-c`} className="label">{t('m.country')}</label>
          <ListSelect id={`${uid}-c`} labelId={`${uid}-cl`} value={country} placeholder={t('m.chooseCountry')} maxRows={4}
            onChange={(v) => { if (v === 'TH' || v === 'CN') { setCountry(v); setProvince(v === 'CN' ? 'CN-GD' : 'TH-10'); setFound(null) } }}
            groups={[{ options: ACTIVE.map((c) => ({ value: c, label: N.country(c) })) }]} /></div>
        <div><label id={`${uid}-pl`} htmlFor={`${uid}-p`} className="label">{t('m.province')}</label>
          <ListSelect id={`${uid}-p`} labelId={`${uid}-pl`} value={province} placeholder={t('m.chooseProv')} maxRows={8}
            onChange={(v) => { setProvince(v); setFound(null) }} groups={[{ options: N.provList(country).map((p) => ({ value: p, label: N.prov(p) })) }]} /></div>
      </div>
      <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); void find() }}>
        <label className="basis-full sm:basis-auto sm:flex-1 min-w-[12rem] space-y-1"><span className="label">{tt('pp.area')}</span>
          <input className="input w-full" value={text} maxLength={80} placeholder={tt(country === 'CN' ? 'pp.areaPh.cn' : 'pp.areaPh.th')} onChange={(e) => setText(e.target.value)} /></label>
        <button type="submit" className="btn-primary text-sm" disabled={busy}><Icon name="globe" size={15} />{tt(text.trim() ? 'pp.find' : 'pp.open')}</button>
        {me && <button type="button" className="btn-soft text-sm" disabled={busy} onClick={locate}><Icon name="target" size={15} />{tt('pp.me')}</button>}
      </form>
      <div aria-live="polite" className="text-xs">
        {state === 'busy' && <p className="text-muted" role="status">{tt('pp.finding')}</p>}
        {state === 'locating' && <p className="text-muted" role="status">{tt('pp.meBusy')}</p>}
        {state === 'denied' && <p className="text-muted">{tt('pp.meDenied')}</p>}
        {state === 'fail' && <p className="text-muted">{tt('pp.fail')}</p>}
        {found && found.length === 0 && <p className="text-muted">{tt('pp.none')}</p>}
      </div>
      {found && found.length > 0 && (
        <div className="space-y-1"><p className="text-xs font-semibold text-muted">{tt('pp.results')}</p>
          <ul className="flex flex-wrap gap-1.5">{found.map((f, i) => (
            <li key={i}><button type="button" className="map-pill" onClick={() => onPick({ at: f.at, country, label: f.detail || f.name })}><Icon name="pin" size={12} />{f.detail || f.name}</button></li>))}</ul></div>)}
      <p className="text-[0.6875rem] text-muted">{tt('pp.privacy')}</p>
    </section>
  )
}
