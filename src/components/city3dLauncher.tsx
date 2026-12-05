// The 3D city in more places (owner, 30 Nov 2026: "a highlight, but nobody finds it"): a button that opens the 3D view of the
// workplace (the exact pin when this viewer may see it, otherwise the middle of the province) or of any point. The heavy map is
// loaded only when the button is pressed (lazy), exactly as on the help page.
import { lazy, Suspense, useState } from 'react'
import { useI18n } from '../i18n'
import type { Point } from '../domain/mapLinks'
import type { Country, Post } from '../domain/match/types'
import { usePostPin } from '../postLocation'
import { provinceCenter } from './geomap'
import { Icon } from './icons'

const City3D = lazy(() => import('./city3d'))

/** a card with one button; `at` (a point) or `post` (its workplace) says where */
export function City3DLauncher({ post, at, country, title, desc, big, auto }: { post?: Post; at?: Point; country?: Country; title?: string; desc?: string; big?: boolean; auto?: boolean }) {
  const { t } = useI18n()
  const { pin } = usePostPin(post?.id ?? null)
  const [open, setOpen] = useState<Point | null>(auto && at ? at : null) // `auto`: a place the user just chose opens at once
  const [busy, setBusy] = useState(false)
  const where: Country = post?.country ?? country ?? 'TH'
  const exact = !!(at || pin)
  const go = async () => {
    if (at) { setOpen(at); return }
    if (pin) { setOpen(pin); return }
    if (!post) return
    setBusy(true)
    const c = await provinceCenter(post.province).catch(() => null)
    setBusy(false)
    if (c) setOpen(c)
  }
  if (open) return (
    <Suspense fallback={<p role="status" className="text-sm text-muted">{t('c3.loading' as never)}</p>}>
      <City3D key={`${open.lat},${open.lng}`} at={open} country={where} onClose={() => setOpen(null)} />
    </Suspense>)
  return (
    <div className={`c3x-card ${big ? 'is-big' : ''}`}>
      <span className="c3x-ic" aria-hidden><Icon name="business" size={big ? 22 : 18} /></span>
      <div className="min-w-[11rem] flex-1">
        <p className="font-semibold text-sm leading-snug">{title ?? t('c3x.post')}</p>
        <p className="text-xs text-muted">{desc ?? t('c3x.post.d')}</p>
        {post && !exact && <p className="text-[0.6875rem] text-muted mt-0.5">{t('c3x.area')}</p>}
      </div>
      <button type="button" className="btn-primary text-sm shrink-0 ml-auto" disabled={busy} onClick={() => void go()}><Icon name="globe" size={15} />{t('c3x.open')}</button>
    </div>
  )
}
