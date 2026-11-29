// The first step of the contract page for people who know nothing about law (owner, 29 Nov 2026: "my friends and I don't get
// what this section does"). StartCard asks one question with three ways in (photos of the contract, its pasted text, or no contract
// yet); ResultView answers with a traffic light, what each problem means in plain words, a ready message asking the employer to
// fix it (in the worker's language and the employer's, opened in the case's chat), and what the contract says next to the post.
import { useState, type ChangeEvent, type ReactNode } from 'react'
import { useI18n } from '../i18n'
import { tr } from '../i18n/core'
import { Icon, type IconName } from '../components/icons'
import { NavLink } from '../store'
import { setChatDraft } from '../chatDraft'
import { MAX_READ_IMAGE, MAX_READ_PAGES, MAX_READ_TEXT, type ReadConcern } from '../ai/spec'
import type { ContractFinding, ContractTerms } from '../domain/match/contract'
import { ROW_OF, ROWS, lightOf, messageLangs, type ContractSource, type ReadNote, type Row } from '../domain/match/contractRead'
import type { Country, Currency, Salary } from '../domain/match/types'
import { useNames } from './match'

type Lang = 'th' | 'zh' | 'en'
const fmt = (n: number) => n.toLocaleString('en-US')
const MAX_INPUT = 15 * 1024 * 1024
const CORE: ContractFinding['flag'][] = ['payMissing', 'payBelowPost', 'belowMinWage', 'passportKept', 'deposit', 'noWeeklyDayOff', 'heavyDeductions']

/** a photographed page, shrunk and re-drawn in the browser (drops where and when it was taken) to a data URL the AI can read */
export async function pagePhoto(file: File): Promise<string> {
  if (file.size > MAX_INPUT) throw new Error('big')
  const img = await createImageBitmap(file)
  const scale = Math.min(1, 1800 / Math.max(img.width, img.height))
  const c = document.createElement('canvas'); c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale)
  const g = c.getContext('2d'); if (!g) throw new Error('canvas')
  g.drawImage(img, 0, 0, c.width, c.height); img.close()
  for (const q of [0.8, 0.6, 0.45]) {
    const webp = c.toDataURL('image/webp', q)
    const url = webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/jpeg', q)
    if (url.length - url.indexOf(',') - 1 <= MAX_READ_IMAGE) return url
  }
  throw new Error('big')
}

export type ReadState = null | 'busy' | { err: 'signin' | 'notContract' | 'short' | 'photo' } | { err: 'fail'; why: string }

/** one question, three ways in */
export function StartCard({ country, reading, onRead, onDraft, onSample, onManual }: {
  country: Country; reading: ReadState
  onRead: (source: 'photo' | 'text', pages: string[], text: string) => void; onDraft: () => void; onSample: () => void; onManual: () => void
}) {
  const { t } = useI18n()
  const [door, setDoor] = useState<'photo' | 'text' | null>(null)
  const [pages, setPages] = useState<string[]>([])
  const [text, setText] = useState('')
  const [local, setLocal] = useState<ReadState>(null)
  const busy = reading === 'busy'
  const shown = local ?? reading
  const add = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])].slice(0, MAX_READ_PAGES - pages.length); e.target.value = ''
    setDoor('photo'); setLocal(null)
    const out: string[] = []
    for (const f of files) { try { out.push(await pagePhoto(f)) } catch { setLocal({ err: 'photo' }) } }
    setPages((p) => [...p, ...out].slice(0, MAX_READ_PAGES))
  }
  const photoInput = (label: ReactNode, cls: string) => (
    <label className={`${cls} cursor-pointer ${busy ? 'pointer-events-none opacity-60' : ''}`}>{label}
      <input type="file" className="sr-only" accept="image/*" multiple onChange={(e) => void add(e)} disabled={busy} /></label>)
  return (
    <div className="space-y-4">
      <section className="card space-y-3" aria-labelledby="c3-q">
        <h2 id="c3-q" className="text-xl font-semibold">{t('c3.q')}</h2>
        <p className="text-sm text-muted">{t('c3.q.d', { law: t(country === 'CN' ? 'c2.lawOf.CN' : 'c2.lawOf.TH') })}</p>
        <div className="grid gap-2">
          {photoInput(<Door icon="camera" title={t('c3.door.photo')} sub={t('c3.door.photo.d')} on={door === 'photo'} />, 'block')}
          <button type="button" className="text-left" disabled={busy} onClick={() => { setDoor('text'); setLocal(null) }}><Door icon="chat" title={t('c3.door.text')} sub={t('c3.door.text.d')} on={door === 'text'} /></button>
          <button type="button" className="text-left" disabled={busy} onClick={onDraft}><Door icon="documents" title={t('c3.door.draft')} sub={t('c3.door.draft.d')} /></button>
        </div>
        {door === 'photo' && (
          <div className="rounded-xl border border-line p-3 space-y-3">
            <p className="text-xs text-warn-fg flex items-start gap-1.5"><Icon name="lock" size={14} className="mt-0.5 shrink-0" />{t('c3.cover')}</p>
            {pages.length > 0 && <ol className="flex flex-wrap gap-2">{pages.map((p, i) => (
              <li key={i} className="relative">
                <img src={p} alt={t('c3.pageN', { n: i + 1 })} className="h-24 w-[4.5rem] object-cover rounded-lg border border-line bg-white" />
                <button type="button" className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-surface border border-line grid place-items-center" aria-label={t('c3.removePage', { n: i + 1 })} disabled={busy}
                  onClick={() => setPages(pages.filter((_, j) => j !== i))}><Icon name="close" size={13} /></button>
              </li>))}</ol>}
            <div className="flex flex-wrap gap-2">
              {pages.length < MAX_READ_PAGES && photoInput(<><Icon name="camera" size={16} />{t(pages.length ? 'c3.morePage' : 'c3.addPage')}</>, 'btn-soft')}
              {pages.length > 0 && <button type="button" className="btn-primary" disabled={busy} onClick={() => onRead('photo', pages, '')}><Icon name="ai" size={16} />{t('c3.readGo')}</button>}
            </div>
          </div>)}
        {door === 'text' && (
          <div className="rounded-xl border border-line p-3 space-y-3">
            <p className="text-xs text-warn-fg flex items-start gap-1.5"><Icon name="lock" size={14} className="mt-0.5 shrink-0" />{t('c3.cover')}</p>
            <textarea className="input w-full min-h-[9rem]" maxLength={MAX_READ_TEXT} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('c3.text.ph')} aria-label={t('c3.text.ph')} disabled={busy} />
            <button type="button" className="btn-primary" disabled={busy} onClick={() => { if (text.trim().length < 20) setLocal({ err: 'short' }); else { setLocal(null); onRead('text', [], text) } }}><Icon name="ai" size={16} />{t('c3.readGo')}</button>
          </div>)}
        {busy && <p className="text-sm text-primary flex items-center gap-1.5" role="status"><Icon name="clock" size={15} />{t('c3.reading')}</p>}
        {shown && shown !== 'busy' && (
          <div className="rounded-xl border border-warn-line bg-warn-bg text-warn-fg p-3 text-sm space-y-2" role="alert">
            <p>{shown.err === 'fail' ? t('c3.err.fail', { why: t(`ai.why.${shown.why}` as never) }) : t(shown.err === 'short' ? 'c3.text.short' : shown.err === 'photo' ? 'c3.photoBad' : `c3.err.${shown.err}`)}</p>
            <div className="flex flex-wrap gap-2">
              {shown.err === 'signin' && <NavLink to="login" className="btn-soft text-sm"><Icon name="login" size={15} />{t('m.login')}</NavLink>}
              <button type="button" className="btn-ghost text-sm" onClick={onManual}><Icon name="edit" size={15} />{t('c3.manual')}</button>
            </div>
          </div>)}
        <button type="button" className="btn-ghost text-sm" disabled={busy} onClick={onSample}><Icon name="warn" size={15} />{t('c3.try')}</button>
      </section>
      <section className="card space-y-2" aria-labelledby="c3-helps">
        <h2 id="c3-helps" className="h2">{t('c3.helps.h')}</h2>
        <ul className="grid sm:grid-cols-2 gap-2 text-sm">
          {(['legal', 'warn', 'chat', 'documents'] as IconName[]).map((ic, i) => (
            <li key={ic} className="flex items-start gap-2 rounded-xl bg-surface3 p-2.5"><Icon name={ic} size={18} className="text-primary shrink-0 mt-0.5" /><span>{t(`c3.helps.${i + 1}` as never)}</span></li>))}
        </ul>
      </section>
    </div>
  )
}

function Door({ icon, title, sub, on }: { icon: IconName; title: string; sub: string; on?: boolean }) {
  return (
    <span className={`flex items-center gap-3 rounded-xl border p-3 min-h-[4rem] transition-colors ${on ? 'border-primary bg-primary/5' : 'border-line hover:bg-surface3'}`}>
      <span className="w-11 h-11 rounded-full bg-primary/10 text-primary grid place-items-center shrink-0"><Icon name={icon} size={22} /></span>
      <span className="min-w-0"><span className="block font-semibold">{title}</span><span className="block text-xs text-muted">{sub}</span></span>
      <Icon name="next" size={18} className="ml-auto text-muted shrink-0" />
    </span>
  )
}

/** one thing to fix or ask about */
interface Item { key: string; high: boolean; title: string; mean: string; law?: { why: string; laws: string[] }; message: string[] }

export function ResultView({ findings, note, source, terms, salary, country, worker, chatAcc, onTerms, onNext, onAgain }: {
  findings: ContractFinding[]; note: ReadNote | undefined; source: ContractSource; terms: ContractTerms; salary: Salary | null; country: Country
  worker: boolean; chatAcc: string | null; onTerms: (patch: Partial<ContractTerms>) => void; onNext: () => void; onAgain: () => void
}) {
  const { t, lang } = useI18n()
  const N = useNames()
  const [editing, setEditing] = useState(false)
  const { light, n } = lightOf(findings, note)
  const langs = messageLangs(lang as Lang, country)
  const varsIn = (f: ContractFinding, l: Lang) => Object.fromEntries(Object.entries(f.vars ?? {}).map(([k, v]) => [k, k === 'cur' ? tr(`m.cur.${v}` as never, undefined, l) : typeof v === 'number' ? fmt(v) : v]))
  const diff = (f: ContractFinding) => (typeof f.vars?.promised === 'number' && typeof f.vars?.pay === 'number' ? fmt(f.vars.promised - f.vars.pay) : '')
  const items: Item[] = [
    ...findings.map((f): Item => {
      const core = CORE.includes(f.flag)
      return { key: f.flag, high: f.severity === 'high', title: t(`c2.flag.${f.flag}` as never, varsIn(f, lang as Lang) as never),
        mean: core ? t(`c3.mean.${f.flag}` as never, { ...varsIn(f, lang as Lang), diff: diff(f) } as never) : t(`c2.why.${f.flag}` as never),
        law: { why: core ? t(`c2.why.${f.flag}` as never) : '', laws: f.laws },
        message: langs.map((l) => tr((core ? `c3.ask.${f.flag}` : 'c3.ask.extra') as never, varsIn(f, l) as never, l)) }
    }),
    ...(note?.unknown ?? []).map((u): Item => ({ key: `u-${u}`, high: false, title: t(`c3.unknown.${u}`), mean: t(`c3.unknownMean.${u}`), message: langs.map((l) => tr(`c3.ask.${u}`, undefined, l)) })),
    ...(note?.concerns ?? []).map((c: ReadConcern, i): Item => ({ key: `c-${i}`, high: false, title: c.quote ? t('c3.quote', { q: c.quote }) : c.plain, mean: c.plain,
      message: [...new Set(langs.map((l) => (l === 'zh' ? c.askZh : c.askTh) || c.askTh || c.askZh))].filter(Boolean) })),
  ]
  const tone = light === 'stop' ? 'border-danger-line bg-danger-bg text-danger-fg' : light === 'ask' ? 'border-warn-line bg-warn-bg text-warn-fg' : 'border-ok-line bg-ok-bg text-ok-fg'
  return (
    <div className="space-y-4">
      <section className={`rounded-2xl border-2 p-4 space-y-1 ${tone}`} role="status" aria-live="polite">
        <p className="flex items-center gap-2 text-2xl font-bold"><Icon name={light === 'stop' ? 'alert' : light === 'ask' ? 'warn' : 'ok'} size={26} />{t(`c3.v.${light}`)}</p>
        <p className="text-sm font-medium">{t(`c3.v.${light}.d`, { n })}</p>
        <p className="text-xs opacity-80 flex items-center gap-1.5"><Icon name={source === 'photo' || source === 'text' ? 'ai' : 'documents'} size={13} />{t(`c3.from.${source}`)}</p>
      </section>
      {note?.demo && <p className="text-xs text-muted flex items-center gap-1.5"><Icon name="info" size={14} />{t('c3.demoRead')}</p>}
      {note?.summary && <p className="text-sm rounded-xl bg-surface3 p-3"><span className="font-semibold inline-flex items-center gap-1 mr-1"><Icon name="ai" size={14} />{t('c3.summary')}:</span>{note.summary}</p>}

      {items.length > 0 && <ol className="space-y-3">{items.map((x) => <ProblemCard key={x.key} item={x} worker={worker} chatAcc={chatAcc} onFix={() => setEditing(true)} />)}</ol>}

      <section className="card space-y-3" aria-labelledby="c3-table">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 id="c3-table" className="h2">{t('c3.table.h')}</h2>
          <button type="button" className="btn-ghost text-sm" onClick={() => setEditing(!editing)} aria-expanded={editing}><Icon name={editing ? 'check' : 'edit'} size={15} />{t(editing ? 'c3.edit.done' : 'c3.edit')}</button></div>
        {editing ? <TermsEditor terms={terms} onTerms={onTerms} /> : <Compare terms={terms} salary={salary} findings={findings} note={note} money={(s) => N.money(s)} />}
      </section>

      <section className="card space-y-3">
        <p className="text-sm">{t(light === 'stop' ? 'c3.next.stop' : 'c3.next.ok')}</p>
        <div className="flex flex-wrap gap-2">
          {light !== 'stop' && <button type="button" className="btn-primary" onClick={onNext}>{t('c3.next.go')}<Icon name="next" size={16} /></button>}
          <button type="button" className={light === 'stop' ? 'btn-primary' : 'btn-ghost'} onClick={onAgain}><Icon name="renew" size={16} />{t('c3.again')}</button>
        </div>
      </section>
    </div>
  )
}

function ProblemCard({ item, worker, chatAcc, onFix }: { item: Item; worker: boolean; chatAcc: string | null; onFix: () => void }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const text = item.message.join(' / ')
  const copy = async () => { try { await navigator.clipboard.writeText(item.message.join('\n')); setCopied(true) } catch { setCopied(false) } }
  return (
    <li className={`rounded-xl border p-3 space-y-2 ${item.high ? 'border-danger-line bg-danger-bg' : 'border-warn-line bg-warn-bg'}`}>
      <p className={`font-semibold flex items-start gap-2 ${item.high ? 'text-danger-fg' : 'text-warn-fg'}`}><Icon name={item.high ? 'alert' : 'warn'} size={18} className="shrink-0 mt-0.5" /><span>{item.title}</span></p>
      <p className="text-sm text-ink"><span className="font-semibold">{t('c3.means')}: </span>{item.mean}</p>
      <div className="flex flex-wrap gap-2">
        {worker ? <button type="button" className="btn-soft text-sm" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="chat" size={15} />{t('c3.askBtn')}</button>
          : <button type="button" className="btn-soft text-sm" onClick={onFix}><Icon name="edit" size={15} />{t('c3.fixSelf')}</button>}
      </div>
      {open && (
        <div className="rounded-lg bg-surface border border-line p-3 space-y-2 text-sm">
          <p className="text-xs text-muted">{t('c3.msg.h')}</p>
          {item.message.map((m, i) => <p key={i} lang={/[一-鿿]/.test(m) ? 'zh-CN' : undefined}>{m}</p>)}
          <div className="flex flex-wrap gap-2">
            {chatAcc && <NavLink to={`chat?acc=${encodeURIComponent(chatAcc)}`} onNavigate={() => setChatDraft(chatAcc, text)} className="btn-primary text-sm"><Icon name="chat" size={15} />{t('c3.msg.send')}</NavLink>}
            <button type="button" className="btn-ghost text-sm" onClick={() => void copy()}><Icon name={copied ? 'check' : 'documents'} size={15} />{t(copied ? 'c3.msg.copied' : 'c3.msg.copy')}</button>
          </div>
          <p className="text-xs text-muted">{t(chatAcc ? 'c3.msg.note' : 'c3.msg.noChat')}</p>
        </div>)}
      {item.law && item.law.laws.length + (item.law.why ? 1 : 0) > 0 && (
        <details className="text-xs">
          <summary className="cursor-pointer text-muted min-h-[2rem] flex items-center">{t('c3.law')}</summary>
          <div className="space-y-1.5 pt-1">
            {item.law.why && <p>{item.law.why}</p>}
            <p className="flex flex-wrap gap-1.5">{item.law.laws.map((l) => <span key={l} className="chip bg-surface3 text-ink border-line text-xs">{t(l as never)}</span>)}</p>
            <p className="text-muted">{t('c2.notLegal')}</p>
          </div>
        </details>)}
    </li>
  )
}

function Compare({ terms, salary, findings, note, money }: { terms: ContractTerms; salary: Salary | null; findings: ContractFinding[]; note: ReadNote | undefined; money: (s: Salary) => string }) {
  const { t } = useI18n()
  const cur = (c: Currency) => t(`m.cur.${c}` as never)
  const bad = new Set(findings.map((f) => ROW_OF[f.flag]).filter(Boolean) as Row[])
  const unknown = new Set<Row>(note?.unknown ?? [])
  const post: Record<Row, string> = { pay: !salary ? t('c2.post.noPay') : salary.min === salary.max ? `${fmt(salary.min)} ${cur(salary.currency)}` : money(salary), daysOff: '—', deposit: t('c3.val.none'), deduct: '—', passport: t('c3.val.withYou') }
  const contract: Record<Row, string> = {
    pay: terms.pay > 0 ? `${fmt(terms.pay)} ${cur(terms.currency)}` : t('c3.val.notSaid'),
    daysOff: unknown.has('daysOff') ? t('c3.val.notSaid') : t('c2.days', { n: terms.daysOff }),
    deposit: terms.deposit > 0 ? `${fmt(terms.deposit)} ${cur(terms.currency)}` : t('c3.val.none'),
    deduct: terms.deductPct > 0 ? `${terms.deductPct}%` : t('c3.val.none'),
    passport: t(terms.keepsPassport ? 'c3.val.kept' : 'c3.val.withYou'),
  }
  return (
    <table className="w-full text-sm table-fixed">
      <thead><tr className="text-xs text-muted text-left"><th className="font-medium pb-1 w-[38%]">{t('c3.col.item')}</th><th className="font-medium pb-1">{t('c3.col.post')}</th><th className="font-medium pb-1">{t('c3.col.contract')}</th></tr></thead>
      <tbody>{ROWS.map((r) => { const st = bad.has(r) ? 'bad' : unknown.has(r) ? 'ask' : 'ok'; return (
        <tr key={r} className="border-t border-line align-top">
          <td className="py-2 pr-2">{t(`c3.row.${r}`)}</td>
          <td className="py-2 pr-2 text-muted break-words">{post[r]}</td>
          <td className={`py-2 font-medium break-words ${st === 'bad' ? 'text-danger-fg' : st === 'ask' ? 'text-warn-fg' : 'text-ok-fg'}`}>
            <span className="inline-flex items-start gap-1"><Icon name={st === 'bad' ? 'alert' : st === 'ask' ? 'warn' : 'ok'} size={14} className="mt-0.5 shrink-0" />{contract[r]}</span></td>
        </tr>) })}</tbody>
    </table>
  )
}

/** correcting what was read (or filling it in by hand): the same five things the rules check */
function TermsEditor({ terms, onTerms }: { terms: ContractTerms; onTerms: (patch: Partial<ContractTerms>) => void }) {
  const { t } = useI18n()
  const cur = (c: Currency) => t(`m.cur.${c}` as never)
  const num = (v: string) => { const x = Number(v.replace(/[^\d]/g, '')); return Number.isFinite(x) ? x : 0 }
  return (
    <div className="grid sm:grid-cols-2 gap-3 text-sm">
      <label className="space-y-1"><span className="font-medium">{t('c2.f.pay')} ({cur(terms.currency)})</span>
        <input className="input w-full" inputMode="numeric" value={terms.pay} onChange={(e) => onTerms({ pay: num(e.target.value) })} /></label>
      <label className="space-y-1"><span className="font-medium">{t('c2.f.daysOff')}</span>
        <select className="input w-full" value={terms.daysOff} onChange={(e) => onTerms({ daysOff: Number(e.target.value) })}>{[0, 1, 2].map((d) => <option key={d} value={d}>{t('c2.days', { n: d })}</option>)}</select></label>
      <label className="space-y-1"><span className="font-medium">{t('c2.f.deposit')} ({cur(terms.currency)})</span>
        <input className="input w-full" inputMode="numeric" value={terms.deposit} onChange={(e) => onTerms({ deposit: num(e.target.value) })} /></label>
      <label className="space-y-1"><span className="font-medium">{t('c2.f.deduct')}</span>
        <input className="input w-full" inputMode="numeric" value={terms.deductPct} onChange={(e) => onTerms({ deductPct: Math.min(100, num(e.target.value)) })} /></label>
      <label className="sm:col-span-2 flex items-start gap-2 min-h-control"><input type="checkbox" className="mt-1" checked={terms.keepsPassport} onChange={(e) => onTerms({ keepsPassport: e.target.checked })} /><span>{t('c2.f.passport')}</span></label>
    </div>
  )
}
