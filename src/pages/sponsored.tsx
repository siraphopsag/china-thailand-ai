// Special posts at the top of the board (v2 model, owner Nov 2026): from government agencies (free notices), verified companies
// and partner law firms (sponsors — the "sponsor revenue" of the business model). Each is labelled with what it is, sponsors say
// "Sponsored" so nobody mistakes a paid post for an ordinary one, and there are never more than three. The prototype uses SAMPLE
// organisations only: no real agency, company or firm is named, so nothing suggests they have joined the project.
import { useState } from 'react'
import { useI18n } from '../i18n'
import { NavLink } from '../store'
import { Icon, type IconName } from '../components/icons'

export type SponsorKind = 'gov' | 'company' | 'law'
export interface Sponsored { id: string; kind: SponsorKind; key: string; to: string }
/** at most this many on the board at once */
export const MAX_SPONSORED = 3
export const SPONSORED: Sponsored[] = [
  { id: 'sp-gov', kind: 'gov', key: 'gov', to: 'prepare' },
  { id: 'sp-co', kind: 'company', key: 'co', to: 'contract' },
  { id: 'sp-law', kind: 'law', key: 'law', to: 'contract' },
]
const ICON: Record<SponsorKind, IconName> = { gov: 'legal', company: 'verified', law: 'documents' }
/** a paid post says so; a government notice is free */
export const isPaid = (k: SponsorKind) => k !== 'gov'

export function SponsoredStrip() {
  const { t } = useI18n()
  const [hide, setHide] = useState(false)
  if (hide) return <button type="button" className="shrink-0 self-start text-xs text-primary underline underline-offset-4 min-h-[24px]" onClick={() => setHide(false)}>{t('sp.show')}</button>
  return (
    <section className="shrink-0 space-y-1.5" aria-labelledby="sp-h">
      <div className="flex items-center justify-between gap-2"><h2 id="sp-h" className="text-sm font-semibold flex items-center gap-1.5"><Icon name="star" size={15} className="er-gold" />{t('sp.h')}</h2>
        <button type="button" className="text-xs text-muted underline underline-offset-4 min-h-[24px]" onClick={() => setHide(true)}>{t('sp.hide')}</button></div>
      {/* phones: one row that scrolls sideways (owner, 27 Nov 2026: three tall cards pushed the jobs off the first screen) */}
      <ul className="flex sm:grid sm:grid-cols-3 gap-2 overflow-x-auto sm:overflow-visible snap-x scroll-px-4 no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 sm:scroll-px-0">{SPONSORED.slice(0, MAX_SPONSORED).map((s) => (
        <li key={s.id} className="shrink-0 w-[72%] sm:w-auto snap-start"><NavLink to={s.to} className={`sp-card sp-${s.kind} flex flex-col gap-0.5 rounded-xl border p-2.5 h-full`}>
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="sp-badge"><Icon name={ICON[s.kind]} size={12} />{t(`sp.kind.${s.kind}` as never)}</span>
            {isPaid(s.kind) && <span className="chip bg-surface3 border-line text-[0.6875rem]">{t('sp.paid')}</span>}
            <span className="chip bg-surface3 text-muted border-line text-[0.6875rem]">{t('c.sample')}</span>
          </span>
          <span className="font-semibold text-[0.8125rem] leading-snug line-clamp-2">{t(`sp.${s.key}.t` as never)}</span>
          <span className="text-xs text-muted">{t(`sp.${s.key}.org` as never)}</span>
          <span className="text-xs line-clamp-1 sm:line-clamp-none">{t(`sp.${s.key}.d` as never)}</span>
        </NavLink></li>))}</ul>
    </section>
  )
}
