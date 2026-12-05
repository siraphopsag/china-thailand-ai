// The contract's blanks typed right inside the contract (owner, 5 Dec 2026: "put the boxes for names and addresses right in the
// sample contract, so people see where what they type goes into the contract"). The contract is drawn with a place-holder at each
// blank (basicContract + MARKED); each place-holder becomes a box to type in, at that spot of the text. The company's details, the
// place and date, the signatories and witnesses are saved with the contract for both sides; the worker's passport number, date of
// birth and address (boxes with a lock) stay on this device only. Each box saves when it is left.
import { useEffect, useState, type ReactNode } from 'react'
import { useI18n } from '../i18n'
import { Icon } from '../components/icons'
import { FILL_MAX, MARK_RE, PRIVATE_FILL, type ContractFill, type ContractPaper, type FillKey } from '../domain/match/basicContract'

const DATE_KEYS: FillKey[] = ['signDate', 'birth']
const isPrivate = (k: FillKey) => (PRIVATE_FILL as readonly string[]).includes(k)

function Blank({ k, value, label, onSave }: { k: FillKey; value: string; label: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(value)
  useEffect(() => { setV(value) }, [value])
  const date = DATE_KEYS.includes(k)
  const commit = () => { if (v !== value) onSave(v) }
  return (
    <span className={`bc-blank-wrap ${v ? 'is-filled' : ''} ${isPrivate(k) ? 'is-private' : ''}`}>
      {isPrivate(k) && <Icon name="lock" size={11} className="bc-blank-lock" />}
      <input className="bc-blank" type={date ? 'date' : 'text'} value={v} maxLength={FILL_MAX} placeholder={label} aria-label={label} title={label}
        size={date ? undefined : Math.min(40, Math.max(10, (v || label).length + 1))} autoComplete="off"
        onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); (e.target as HTMLInputElement).blur() } }} />
    </span>
  )
}

/** one contract in one language, with a box at each blank */
export function FillPaper({ papers, fill, onFill, labels }: { papers: Record<'th' | 'zh', ContractPaper>; fill: ContractFill
  onFill: (k: FillKey, v: string) => void; labels: Record<FillKey, string> }) {
  const { t, lang } = useI18n()
  const [lg, setLg] = useState<'th' | 'zh'>(lang === 'zh' ? 'zh' : 'th')
  const p = papers[lg]
  // a line of the contract with its place-holders turned into boxes
  const line = (text: string): ReactNode => text.split(MARK_RE).map((part, i) => {
    if (i % 2 === 0) return part
    const k = part as FillKey
    return <Blank key={`${k}-${i}`} k={k} value={(fill[k] as string | undefined) ?? ''} label={labels[k] ?? k} onSave={(v) => onFill(k, v)} />
  })
  return (
    <div className="space-y-2">
      <div role="tablist" aria-label={t('bc.paper.lang')} className="inline-flex gap-1 rounded-xl border border-line bg-surface p-1">
        {(['th', 'zh'] as const).map((l) => <button key={l} type="button" role="tab" aria-selected={lg === l} onClick={() => setLg(l)} className={`min-h-[34px] px-3 rounded-lg text-sm ${lg === l ? 'seg-on' : 'hover:bg-surface3'}`}>{l === 'th' ? 'ไทย' : '中文'}</button>)}
      </div>
      <article lang={lg === 'zh' ? 'zh-CN' : 'th'} className="bc-paper bc-fill">
        <h3 className="bc-title">{p.title}</h3>
        <p className="text-center text-sm">{p.subject}</p>
        <p className="text-right text-sm">{line(p.madeAt)}</p>
        <p className="text-right text-sm">{line(p.date)}</p>
        <ol className="space-y-2.5 mt-3">{p.clauses.map((c, i) => <li key={c.key} className="text-sm leading-loose"><b>{lg === 'zh' ? `第${i + 1}条 ` : `ข้อ ${i + 1} `}{c.h}</b><br />{line(c.text)}</li>)}</ol>
        <div className="grid sm:grid-cols-2 gap-x-6 gap-y-5 mt-4 text-xs">{p.signers.map((g) => (
          <div key={g.role} className="space-y-1.5"><div className="border-b border-current h-9 opacity-60" /><p>{p.signWord} ________________</p>
            <p>( {line(g.name || '________________')} )</p><p className="font-semibold">{g.label}</p>
            {g.position && <p>{p.posWord} {line(g.position)}</p>}
            <p>{p.dateWord} ____ / ____ / ______</p></div>))}</div>
      </article>
    </div>
  )
}
