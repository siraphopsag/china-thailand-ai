// Report pack (v2 model, owner Nov 2026: the "end system"). After the job starts, a worker with a problem picks what happened; the
// pack lists the evidence to keep for that kind of case, which agency handles it in the country of work, and the office to go
// to (the province's office of that agency, found on a map search — no invented addresses). The pack is built on the worker's
// device; nothing is sent to anyone. Pure: no React, no storage.
import type { Country } from './types'

export const PROBLEMS = ['unpaid', 'passport', 'forced', 'violence', 'fee', 'other'] as const
export type ProblemKind = (typeof PROBLEMS)[number]
/** evidence worth keeping, by problem (locale keys rp.ev.*) */
export const EVIDENCE: Record<ProblemKind, string[]> = {
  unpaid: ['contract', 'payslips', 'hours', 'messages', 'bank'],
  passport: ['passportCopy', 'whoKeeps', 'messages', 'witness'],
  forced: ['location', 'messages', 'whoKeeps', 'witness', 'photos'],
  violence: ['medical', 'photos', 'witness', 'messages'],
  fee: ['receipts', 'messages', 'ad', 'bank'],
  other: ['contract', 'messages', 'photos'],
}
/** the agency for each problem in each country of work (locale keys rp.ag.*), most relevant first */
export const AGENCIES: Record<ProblemKind, Record<Country, string[]>> = {
  unpaid: { TH: ['thLabourProtection'], CN: ['cnLabourInspection'] },
  passport: { TH: ['thPolice', 'thLabourProtection'], CN: ['cnPolice', 'cnLabourInspection'] },
  forced: { TH: ['thPolice', 'thAntiTrafficking'], CN: ['cnPolice'] },
  violence: { TH: ['thPolice'], CN: ['cnPolice'] },
  fee: { TH: ['thEmployment', 'thPolice'], CN: ['cnPolice', 'cnLabourInspection'] },
  other: { TH: ['thLabourProtection'], CN: ['cnLabourInspection'] },
}
/** the problems where life or freedom may be at risk: the page puts the emergency numbers first */
export const URGENT: readonly ProblemKind[] = ['forced', 'violence']

/** the agency searched around a point (owner's blueprint, 27 Nov 2026: "agencies near where it happened"): AMap in China, Google
 *  Maps elsewhere. Opened by the person; the app sends nothing. */
export function officeNear(country: Country, agencyName: string, at: { lat: number; lng: number }) {
  return country === 'CN'
    ? `https://uri.amap.com/search?keyword=${encodeURIComponent(agencyName)}&center=${at.lng},${at.lat}`
    : `https://www.google.com/maps/search/${encodeURIComponent(agencyName)}/@${at.lat},${at.lng},14z`
}
/** an OpenStreetMap view of about 2 km around a point with a marker (free, no key; shown in a frame) */
export function osmEmbed(at: { lat: number; lng: number }, km = 2) {
  const dLat = km / 111, dLng = km / (111 * Math.max(0.2, Math.cos((at.lat * Math.PI) / 180)))
  const f = (n: number) => n.toFixed(5)
  return `https://www.openstreetmap.org/export/embed.html?bbox=${f(at.lng - dLng)}%2C${f(at.lat - dLat)}%2C${f(at.lng + dLng)}%2C${f(at.lat + dLat)}&layer=mapnik&marker=${f(at.lat)}%2C${f(at.lng)}`
}
/** the office search for a province: the agency's office in that province, opened in a map search (Amap in China) */
export function officeSearch(country: Country, provinceName: string, agencyName: string) {
  const q = `${agencyName} ${provinceName}`
  return country === 'CN'
    ? `https://uri.amap.com/search?keyword=${encodeURIComponent(q)}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
}

export interface PackInput {
  /** the shared location and a map link to it (owner’s blueprint, 27 Nov 2026) */
  loc?: { lat: number; lng: number; link: string } | null
  problem: ProblemKind; country: Country; province: string; note: string; evidence: string[]; when: string }
/** the pack as plain text (for "Save as text"); `t` is the page's translator so the pack is in the reader's language */
export function packText(p: PackInput, t: (k: string, v?: Record<string, string | number>) => string, provinceName: string): string {
  const lines = [
    t('rp.pack.title'), '',
    `${t('rp.pack.problem')}: ${t(`rp.p.${p.problem}`)}`,
    `${t('rp.pack.when')}: ${p.when}`,
    `${t('rp.pack.where')}: ${provinceName}${p.loc ? ` · ${p.loc.lat}, ${p.loc.lng} (${p.loc.link})` : ''}`,
    '', `${t('rp.pack.evidence')}:`,
    ...EVIDENCE[p.problem].map((e) => `[${p.evidence.includes(e) ? 'x' : ' '}] ${t(`rp.ev.${e}`)}`),
    '', `${t('rp.pack.agency')}:`,
    ...AGENCIES[p.problem][p.country].map((a) => `- ${t(`rp.ag.${a}`)}`),
  ]
  if (p.note.trim()) lines.push('', `${t('rp.pack.note')}:`, p.note.trim())
  lines.push('', t('rp.pack.foot'))
  return lines.join('\n')
}

type DocLang = 'th' | 'zh' | 'en'
/** the agency reads Thai in Thailand and Chinese in China; the worker gets their own language beside it (English if the same) */
export function reportLangs(country: Country, mine: DocLang): [DocLang, DocLang] {
  const agency: DocLang = country === 'CN' ? 'zh' : 'th'
  return [agency, mine !== agency ? mine : 'en']
}
export interface ReportDoc extends PackInput {
  /** [the agency's language, the worker's] */ langs: [DocLang, DocLang]
  /** the AI's translation of the worker's own words, if they asked for it */ noteTx?: Partial<Record<DocLang, string>> | null
  /** when it was made (ms), written in each column's own language */ at?: number
}
/**
 * The report as one page in two languages, to save as a PDF or print (owner, 7 Dec 2026: "print the report in another language
 * and save it as a PDF"). The fixed parts come from the site's own wording in each language; the worker's words stay as written,
 * with the AI translation under them only when asked for. No name or contact is put in: the worker signs and dates it by hand.
 */
export function reportHtml(p: ReportDoc, t: (k: string, v?: Record<string, string | number>, lang?: DocLang) => string, hotline: (agency: string) => string | undefined): string {
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c)
  const html = (lg: DocLang) => (lg === 'zh' ? 'zh-CN' : lg)
  const note = p.note.trim()
  const col = (lg: DocLang) => {
    const T = (k: string, v?: Record<string, string | number>) => esc(t(k, v, lg))
    const tx = p.noteTx?.[lg]?.trim()
    return `<section lang="${html(lg)}"><p class="lg">${T(`pd.lang.${lg}`)}</p>
      <h1>${T('rp.doc.title')}</h1><p class="sub">${T('rp.doc.sub')}</p>
      <table><tr><th>${T('rp.pack.problem')}</th><td>${T(`rp.p.${p.problem}`)}</td></tr>
        <tr><th>${T('rp.pack.when')}</th><td>${esc(p.at === undefined ? p.when : new Intl.DateTimeFormat(lg === 'zh' ? 'zh-CN' : lg === 'th' ? 'th-TH' : 'en-GB', { dateStyle: 'long', timeStyle: 'short' }).format(p.at))}</td></tr>
        <tr><th>${T('rp.pack.where')}</th><td>${T(`prov.${p.province}`)}</td></tr>
        ${p.loc ? `<tr><th>${T('rp.doc.loc')}</th><td>${p.loc.lat}, ${p.loc.lng}<br><span class="url">${esc(p.loc.link)}</span></td></tr>` : ''}</table>
      <h2>${T('rp.pack.evidence')}</h2><ul class="ev">${EVIDENCE[p.problem].map((e) => `<li>${p.evidence.includes(e) ? '☑' : '☐'} ${T(`rp.ev.${e}`)}</li>`).join('')}</ul>
      <p class="small">${T('rp.doc.have')}</p>
      <h2>${T('rp.pack.agency')}</h2><ul>${AGENCIES[p.problem][p.country].map((a) => `<li>${T(`rp.ag.${a}`)}${hotline(a) ? ` · ${T('rp.doc.hotline')} ${esc(hotline(a)!)}` : ''}</li>`).join('')}</ul>
      ${note ? `<h2>${T('rp.pack.note')}</h2><p class="small">${T('rp.doc.noteOrig')}</p><blockquote>${esc(note)}</blockquote>${tx && tx !== note ? `<p class="small">${T('rp.doc.noteTx')}</p><blockquote class="tx">${esc(tx)}</blockquote>` : ''}` : ''}
      <div class="sig"><div class="ln"></div><p>${T('rp.doc.sign')}</p><p>${T('rp.doc.date')} ____ / ____ / ______</p></div>
      <p class="foot">${T('rp.pack.foot')}</p></section>`
  }
  const [a, b] = p.langs
  return `<!doctype html><html lang="${html(a)}"><head><meta charset="utf-8"><title>${esc(t('rp.doc.title', undefined, a))} · ${esc(t('rp.doc.title', undefined, b))}</title><style>
    @page{size:A4;margin:14mm}
    body{font-family:'Noto Sans Thai','Sarabun','Microsoft YaHei','PingFang SC',sans-serif;margin:0;color:#111;font-size:12.5px;line-height:1.55}
    .cols{display:grid;grid-template-columns:1fr 1fr;gap:22px} section{min-width:0}
    .lg{display:inline-block;font-size:11px;font-weight:700;border:1px solid #111;border-radius:4px;padding:1px 6px;margin:0 0 6px}
    h1{font-size:17px;margin:0} h2{font-size:13.5px;margin:12px 0 4px} .sub,.small{font-size:11px;color:#444;margin:2px 0}
    table{border-collapse:collapse;width:100%;margin-top:8px} th,td{border:1px solid #999;padding:4px 6px;text-align:left;vertical-align:top} th{width:34%;background:#f2f2f2}
    ul{margin:0;padding-left:18px} ul.ev{list-style:none;padding-left:0} li{margin:2px 0}
    blockquote{margin:4px 0;padding:6px 8px;border-left:3px solid #111;background:#f6f6f6;white-space:pre-wrap} blockquote.tx{border-left-color:#888}
    .url{font-size:10.5px;word-break:break-all;color:#333} .sig{margin-top:26px} .ln{border-bottom:1px solid #111;height:36px;width:80%} .sig p{margin:3px 0}
    .foot{margin-top:14px;font-size:10.5px;color:#555}
    @media screen{body{margin:20px}} @media (max-width:640px){.cols{grid-template-columns:1fr}}
  </style></head><body><div class="cols">${col(a)}${col(b)}</div></body></html>`
}
