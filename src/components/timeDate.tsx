// Times and dates people can fill in (owner, 29 Nov 2026: "many people cannot use am/pm; Thais are used to 6:00–18:00", and the
// date box showed mm/dd/yyyy). Times are 24-hour lists every 30 minutes with the usual shifts one tap away; a date is day, month
// (by name, in the reader's language) and year (Buddhist Era in Thai) with quick picks. Values stay "HH:MM" and "YYYY-MM-DD".
import { useEffect, useState } from 'react'
import { useI18n } from '../i18n'

const pad = (n: number) => String(n).padStart(2, '0')
export const HALF_HOURS = Array.from({ length: 48 }, (_, i) => `${pad(Math.floor(i / 2))}:${i % 2 ? '30' : '00'}`)
export const SHIFTS: [string, string][] = [['08:00', '17:00'], ['09:00', '18:00'], ['06:00', '18:00'], ['18:00', '06:00']]

/** one time of day, 24-hour, every 30 minutes (an older value off the half hour is kept as an option) */
export function TimeSelect({ id, value, onChange, label, invalid }: { id?: string; value: string; onChange: (v: string) => void; label: string; invalid?: boolean }) {
  const { t } = useI18n()
  const opts = value && !HALF_HOURS.includes(value) ? [...HALF_HOURS, value].sort() : HALF_HOURS
  return (
    <select id={id} className="input tabular-nums" aria-label={label} aria-required="true" aria-invalid={invalid} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{t('td.pick')}</option>
      {opts.map((x) => <option key={x} value={x}>{x} {t('td.oclock')}</option>)}
    </select>
  )
}

/** the usual shifts, one tap */
export function ShiftChips({ from, to, onPick }: { from: string; to: string; onPick: (from: string, to: string) => void }) {
  const { t } = useI18n()
  return (
    <div className="flex flex-wrap items-center gap-1.5"><span className="text-xs text-muted">{t('td.quick')}</span>
      {SHIFTS.map(([a, b]) => { const on = from === a && to === b; return (
        <button key={a + b} type="button" aria-pressed={on} onClick={() => onPick(a, b)} className={`min-h-[34px] px-3 rounded-full border text-sm tabular-nums ${on ? 'border-primary bg-brand text-brandfg font-semibold' : 'border-line hover:bg-surface3'}`}>{a}–{b}</button>) })}
    </div>
  )
}

const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`
const daysIn = (y: number, m: number) => new Date(y, m, 0).getDate()
const plus = (base: Date, days: number) => { const x = new Date(base); x.setDate(x.getDate() + days); return iso(x.getFullYear(), x.getMonth() + 1, x.getDate()) }
const parse = (v: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v); return m ? { y: +m[1], mo: +m[2], d: +m[3] } : { y: 0, mo: 0, d: 0 } }

/** a day as three lists (day · month by name · year) plus quick picks; gives "" until all three are chosen */
export function DatePick({ id, value, onChange, min, max, now, invalid, describedBy }: { id: string; value: string; onChange: (v: string) => void; min: string; max: string; now: number; invalid?: boolean; describedBy?: string }) {
  const { t, lang } = useI18n()
  const [p, setP] = useState(() => parse(value))
  useEffect(() => { if (value) setP(parse(value)) }, [value])
  const locale = lang === 'zh' ? 'zh-CN' : lang === 'en' ? 'en-GB' : 'th-TH'
  const month = (m: number) => new Intl.DateTimeFormat(locale, { month: 'long' }).format(new Date(2026, m - 1, 1))
  const minY = +min.slice(0, 4), maxY = Math.max(minY, +max.slice(0, 4))
  const set = (patch: Partial<typeof p>) => {
    const n = { ...p, ...patch }
    if (n.y && n.mo && n.d > daysIn(n.y, n.mo)) n.d = daysIn(n.y, n.mo)
    setP(n); onChange(n.y && n.mo && n.d ? iso(n.y, n.mo, n.d) : '')
  }
  const today = new Date(now)
  const quick: [string, string][] = [['td.in1w', plus(today, 7)], ['td.in2w', plus(today, 14)], ['td.in1m', plus(today, 30)], ['td.in2m', plus(today, 60)]]
  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.6fr)_minmax(0,1fr)] gap-2">
        <select id={id} className="input" aria-label={t('td.day')} aria-invalid={invalid} aria-describedby={describedBy} value={p.d || ''} onChange={(e) => set({ d: +e.target.value })}>
          <option value="">{t('td.day')}</option>{Array.from({ length: p.y && p.mo ? daysIn(p.y, p.mo) : 31 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}</select>
        <select className="input" aria-label={t('td.month')} aria-invalid={invalid} value={p.mo || ''} onChange={(e) => set({ mo: +e.target.value })}>
          <option value="">{t('td.month')}</option>{Array.from({ length: 12 }, (_, i) => <option key={i + 1} value={i + 1}>{month(i + 1)}</option>)}</select>
        <select className="input" aria-label={t('td.year')} aria-invalid={invalid} value={p.y || ''} onChange={(e) => set({ y: +e.target.value })}>
          <option value="">{t('td.year')}</option>{Array.from({ length: maxY - minY + 1 }, (_, i) => minY + i).map((y) => <option key={y} value={y}>{lang === 'th' ? y + 543 : y}</option>)}</select>
      </div>
      <div className="flex flex-wrap items-center gap-1.5"><span className="text-xs text-muted">{t('td.quick')}</span>
        {quick.map(([k, v]) => <button key={k} type="button" aria-pressed={value === v} onClick={() => { setP(parse(v)); onChange(v) }} className={`min-h-[34px] px-3 rounded-full border text-sm ${value === v ? 'border-primary bg-brand text-brandfg font-semibold' : 'border-line hover:bg-surface3'}`}>{t(k as never)}</button>)}
      </div>
    </div>
  )
}
