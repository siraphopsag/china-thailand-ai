import { useMemo, useState } from 'react'
import { useI18n } from '../i18n'
import { NavLink } from '../store'
import { Icon, type IconName } from '../components/icons'
import { FREE_POSTS_PER_WEEK, MEMBER_PINS_PER_WEEK, MEMBER_POSTS_PER_WEEK, PINS_PER_WEEK } from '../domain/match/types'
import { Page } from './match'
import { LinkRow } from './settings'

/**
 * Help (owner, 29 Nov 2026: "old and plain"; chosen: a search box and topics, folding answers, first steps for each role, the
 * app's policies (privacy under the PDPA and the terms) in short with links to the full pages, and a contact / emergency box).
 * The answers state what the site really does; numbers come from the same constants the site uses.
 */
type Topic = 'start' | 'seek' | 'hire' | 'contract' | 'safe' | 'member' | 'account'
type Cat = 'pay' | 'time' | 'home' | 'safe' | 'doc' | 'place' | 'people' | 'lang'
const TOPICS: { k: Topic; icon: IconName; cat: Cat }[] = [
  { k: 'start', icon: 'home', cat: 'time' }, { k: 'seek', icon: 'pin', cat: 'place' }, { k: 'hire', icon: 'posts', cat: 'people' },
  { k: 'contract', icon: 'documents', cat: 'doc' }, { k: 'safe', icon: 'shield', cat: 'safe' }, { k: 'member', icon: 'crown', cat: 'home' },
  { k: 'account', icon: 'lock', cat: 'lang' },
]
const FAQ: { k: string; topic: Topic }[] = [
  { k: 'what', topic: 'start' }, { k: 'cost', topic: 'start' }, { k: 'look', topic: 'start' },
  { k: 'pins', topic: 'seek' }, { k: 'rings', topic: 'seek' },
  { k: 'posts', topic: 'hire' }, { k: 'verify', topic: 'hire' }, { k: 'check', topic: 'hire' },
  { k: 'basic', topic: 'contract' }, { k: 'passport', topic: 'contract' }, { k: 'contact', topic: 'contract' },
  { k: 'safejob', topic: 'safe' }, { k: 'sos', topic: 'safe' },
  { k: 'perks', topic: 'member' },
  { k: 'delete', topic: 'account' }, { k: 'photos', topic: 'account' },
]
const STEPS: Record<'seeker' | 'employer', { k: string; to: string; icon: IconName }[]> = {
  seeker: [{ k: 's.1', to: 'me', icon: 'user' }, { k: 's.2', to: 'seek', icon: 'pin' }, { k: 's.3', to: 'board', icon: 'store' }, { k: 's.4', to: 'chats', icon: 'chat' }, { k: 's.5', to: 'prepare', icon: 'shield' }],
  employer: [{ k: 'e.1', to: 'hire?tab=verify', icon: 'verified' }, { k: 'e.2', to: 'hire', icon: 'posts' }, { k: 'e.3', to: 'hire?tab=mine', icon: 'users' }, { k: 'e.4', to: 'chats', icon: 'chat' }, { k: 'e.5', to: 'contract', icon: 'documents' }],
}
const POLICIES: { k: string; icon: IconName; cat: Cat; to?: string }[] = [
  { k: 'pdpa', icon: 'lock', cat: 'people', to: 'privacy' }, { k: 'rights', icon: 'personCheck', cat: 'place', to: 'privacy' },
  { k: 'device', icon: 'phone', cat: 'time' }, { k: 'ai', icon: 'ai', cat: 'lang', to: 'privacy' },
  { k: 'where', icon: 'globe', cat: 'pay', to: 'privacy' }, { k: 'keep', icon: 'hourglass', cat: 'home', to: 'privacy' },
  { k: 'terms', icon: 'documents', cat: 'doc', to: 'terms' }, { k: 'safety', icon: 'shield', cat: 'safe', to: 'safety' },
]
const MAIL = 'c.a.l.l.project00@gmail.com'
const NUMS = { pins: PINS_PER_WEEK, mpins: MEMBER_PINS_PER_WEEK, posts: FREE_POSTS_PER_WEEK, mposts: MEMBER_POSTS_PER_WEEK }

export function HelpPage() {
  const { t } = useI18n()
  const [q, setQ] = useState('')
  const [topic, setTopic] = useState<Topic | null>(null)
  const [as, setAs] = useState<'seeker' | 'employer'>('seeker')
  const [all, setAll] = useState(false) // on the first view, six questions and a button for the rest (the list is long on a phone)
  const catOf = (k: Topic) => TOPICS.find((x) => x.k === k)!
  const items = useMemo(() => FAQ.map((f) => ({ ...f, q: t(`hp.q.${f.k}` as never), a: t(`hp.a.${f.k}` as never, NUMS) })), [t])
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const shown = items.filter((f) => (!topic || f.topic === topic) && words.every((w) => (f.q + ' ' + f.a).toLowerCase().includes(w)))
  const searching = words.length > 0
  const short = !topic && !searching && !all
  const list = short ? shown.slice(0, 6) : shown
  return (
    <Page title={t('m.help.title')} sub={t('hp.intro')}>
      {/* search and topics */}
      <section className="hp-hero space-y-2.5" aria-label={t('hp.search.label')}>
        <label className="hp-search">
          <Icon name="search" size={17} className="text-muted shrink-0" />
          <span className="sr-only">{t('hp.search.label')}</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('hp.search')} enterKeyHint="search" />
          {q && <button type="button" onClick={() => setQ('')} className="shrink-0 grid place-items-center w-8 h-8 rounded-full hover:bg-surface3" aria-label={t('hp.clear')}><Icon name="close" size={16} /></button>}
        </label>
        <div role="group" aria-label={t('hp.topics')} className="hp-chips">
          <button type="button" className="hp-chip !pl-3.5" aria-pressed={topic === null} onClick={() => setTopic(null)}>{t('hp.t.all')}</button>
          {TOPICS.map((x) => (
            <button key={x.k} type="button" className={`hp-chip cat-${x.cat}`} aria-pressed={topic === x.k} onClick={() => setTopic(topic === x.k ? null : x.k)}>
              <span className="cat-ic" aria-hidden><Icon name={x.icon} size={13} /></span>{t(`hp.t.${x.k}` as never)}
            </button>))}
        </div>
      </section>

      <div className="grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-4 items-start">
        {/* frequently asked questions, folding */}
        <section aria-labelledby="hp-faq" className="space-y-2">
          <div className="flex items-end justify-between gap-3">
            <h2 id="hp-faq" className="h2">{topic ? t(`hp.t.${topic}` as never) : t('hp.faq')}</h2>
            <p role="status" className="text-sm text-muted">{searching ? t('hp.found', { n: shown.length }) : ''}</p>
          </div>
          {shown.length === 0
            ? <p className="hp-pol text-muted">{t('hp.none')}</p>
            : <div className="space-y-2"><div className="hp-list">{list.map((f) => { const c = catOf(f.topic); return (
              <details key={f.k} className={`hp-qa cat-${c.cat}`} open={searching && shown.length <= 3}>
                <summary><span className="cat-ic" aria-hidden><Icon name={c.icon} size={13} /></span><span className="min-w-0">{f.q}</span><Icon name="down" size={16} className="hp-chev" /></summary>
                <p>{f.a}</p>
              </details>) })}</div>
              {short && shown.length > list.length && <button type="button" className="btn-ghost w-full justify-center text-sm" onClick={() => setAll(true)}>{t('hp.all', { n: shown.length })}<Icon name="down" size={16} /></button>}</div>}
        </section>

        {/* first steps, by role */}
        <section aria-labelledby="hp-steps" className="card space-y-2">
          <h2 id="hp-steps" className="h2">{t('hp.steps')}</h2>
          <div role="group" aria-label={t('hp.as')} className="segc is-full">
            {(['seeker', 'employer'] as const).map((r) => <button key={r} type="button" aria-pressed={as === r} onClick={() => setAs(r)}><Icon name={r === 'seeker' ? 'user' : 'business'} size={15} />{t(`hp.as.${r}`)}</button>)}
          </div>
          <ol className="hp-steps">{STEPS[as].map((s, i) => (
            <li key={s.k}><NavLink to={s.to} className="hp-step" aria-label={`${i + 1}. ${t(`hp.${s.k}` as never)} · ${t('hp.go')}`}>
              <span className="hp-num" aria-hidden>{i + 1}</span>
              <span className="min-w-0 flex-1"><span className="block font-semibold text-[0.875rem] leading-snug">{t(`hp.${s.k}` as never)}</span>
                <span className="block text-xs text-muted line-clamp-1">{t(`hp.${s.k}.d` as never)}</span></span>
              <Icon name="right" size={15} className="text-muted shrink-0" />
            </NavLink></li>))}
          </ol>
        </section>
      </div>

      {/* the app's policies, in short, with links to the full pages (owner, 29 Nov 2026: privacy law such as the PDPA) */}
      <section aria-labelledby="hp-pol" className="space-y-2">
        <div><h2 id="hp-pol" className="h2">{t('hp.p.h')}</h2><p className="text-sm text-muted mt-0.5">{t('hp.p.sub')}</p></div>
        {/* owner, 30 Nov 2026 (like LINE): one list of rows, the summary in two lines, the full page one tap away */}
        <ul className="ios-group grid lg:grid-cols-2">{POLICIES.map((p) => {
          const inner = <><span className="ios-ic" aria-hidden><Icon name={p.icon} size={16} /></span><span className="ios-label">{t(`hp.p.${p.k}` as never)}<small className="line-clamp-2">{t(`hp.p.${p.k}.d` as never)}</small></span>{p.to && <Icon name="right" size={16} className="ios-chev" />}</>
          return <li key={p.k} className="contents">{p.to ? <NavLink to={p.to} className={`ios-row cat-${p.cat}`} aria-label={`${t(`hp.p.${p.k}` as never)} · ${t('hp.p.more')}`}>{inner}</NavLink> : <div className={`ios-row cat-${p.cat}`}>{inner}</div>}</li>
        })}
        </ul>
        <p className="text-xs text-muted flex items-start gap-1.5"><Icon name="info" size={14} className="mt-0.5 shrink-0" />{t('hp.p.proto')}</p>
      </section>

      {/* contact and emergency */}
      <section aria-labelledby="hp-c" className="hp-contact space-y-2">
        <h2 id="hp-c" className="h2 flex items-center gap-2"><Icon name="alert" size={18} className="text-danger-fg" />{t('hp.c.h')}</h2>
        <div className="grid md:grid-cols-2 gap-2">
          <nav className="ios-group" aria-label={t('hp.c.h')}>
            <LinkRow to="sos" icon="alert" cat="safe" label={t('hp.c.sos')} hint={t('hp.c.sos.d')} />
            <LinkRow to="safety" icon="shield" cat="place" label={t('hp.c.safety')} hint={t('hp.c.safety.d')} />
          </nav>
          <div className="ios-group">
            <a href="tel:1694" className="ios-row cat-time"><span className="ios-ic" aria-hidden><Icon name="phone" size={18} /></span><span className="ios-label">{t('hp.c.1694')}<small>{t('hp.c.1694.d')}</small></span><Icon name="next" size={18} className="ios-chev" /></a>
            <div className="ios-row cat-safe"><span className="ios-ic" aria-hidden><Icon name="alert" size={18} /></span><span className="ios-label">{t('hp.c.police')}<small>{t('hp.c.police.d')}</small></span></div>
            <a href={`mailto:${MAIL}`} className="ios-row cat-people"><span className="ios-ic" aria-hidden><Icon name="mail" size={18} /></span><span className="ios-label">{t('hp.c.mail')}<small className="break-all">{MAIL}</small></span><Icon name="next" size={18} className="ios-chev" /></a>
          </div>
        </div>
      </section>
    </Page>
  )
}
