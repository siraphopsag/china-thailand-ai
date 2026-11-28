// The middle system: a safe contract (v2 model, owner Nov 2026). Four steps on one page:
//   1. check the contract against the job post and the law of the country of work (domain/match/contract.ts, plus AI wording)
//   2. check the worker's passport against the record (domain/match/mrz.ts)
//   3. optionally send it to a partner law firm in the country of work (sample firms in the prototype)
//   4. sign on screen (bound to a fingerprint of the text) or print and sign on paper (domain/match/sign.ts)
// The draft is in Thai and Chinese side by side. Work in progress is shared by both sides of a real case through the database when
// signed in (shared.ts, SQL 0014: each signs on their own device and sees the other's signature at once); the sample and the local
// demo keep it on this device (contractStore.ts). Not legal advice.
import { useEffect, useMemo, useState } from 'react'
import { useI18n } from '../i18n'
import { useMatch } from '../matchData'
import { useSearchParam } from '../store'
import { checkContract, checkExtra, draftFromPost, riskyDraft, termsProblem, type ContractFinding, type ContractTerms } from '../domain/match/contract'
import { identityCheck, parseMrz, type IdRecord } from '../domain/match/mrz'
import { addSignature, reviewNotes, sha256, signBlock, signStatus, type Review, type Side, type SignState } from '../domain/match/sign'
import { minMonthlyWage } from '../domain/match/minwage'
import { localDay } from '../domain/match/logic'
import { ME, MY_EMPLOYER, type Benefit, type Country, type Currency, type Employment, type Salary } from '../domain/match/types'
import { clearContract, cleanContract, loadContract, loadPrivate, saveContract, savePrivate, type ContractSave, type PrivateFill } from '../contractStore'
import { hasContact } from '../domain/contact'
import { isUuid, useRemoteContract } from '../shared'
import { Icon, type IconName } from '../components/icons'
import { Warn } from '../components/ui'
import { Page, useApplicantName, useNames } from './match'
import { useAuth } from '../auth'
import { aiContract } from '../ai/client'
import type { AiCheck, AiResponse } from '../ai/spec'
import { AiCheckResult } from './ask'
import { ContractPaperView, IdentityStep, ReviewStep, SignStep, SAMPLE_MRZ, SAMPLE_RECORD, badSampleMrz, idHigh } from './contract-steps'
import { EXTRA_LEN, EXTRA_MAX, FILL_MAX, basicContract, paperLines, sharedFill, type ContractFill } from '../domain/match/basicContract'
import type { PostExtras } from '../domain/match/postExtras'

/** the post a contract is checked against (a real post of one of my cases, or the training sample from the slides) */
interface ContractPost { id: string; company: string; position: string; country: Country; province: string; salary: Salary | null; sample: boolean
  /** what the basic contract is filled from (owner, 29 Nov 2026) */
  startDate: string | null; employment: Employment | null; benefits: Benefit[]; extras: PostExtras }
/** the sample case (24 Nov 2026): an invented Chinese worker, 李明, in guest relations at an invented Bangkok hotel (Thai law applies) */
export const SAMPLE_POST: ContractPost = { id: 'sample', company: '@c2.sample.company', position: '@c2.sample.position', country: 'TH', province: 'TH-10', salary: { min: 36000, max: 36000, currency: 'THB' }, sample: true,
  startDate: '2026-12-15', employment: 'permanent', benefits: ['housing', 'meals', 'insurance', 'workDocs'],
  extras: { hours: { from: '09:00', to: '18:00' }, days: 6, ot: 'paid', contract: 24, probation: 3, pay: 'monthly', housing: 'free', room: 2, meals: 2 } }

const fmt = (n: number) => n.toLocaleString('en-US')
const STEPS = ['check', 'id', 'review', 'sign'] as const
type Step = (typeof STEPS)[number]
const STEP_ICON: Record<Step, IconName> = { check: 'documents', id: 'personCheck', review: 'legal', sign: 'edit' }
/** the worker comes from the other country: a job in China is for a Thai worker, a job in Thailand for a Chinese one */
const emptyRecord = (country: Country): IdRecord => ({ surname: '', given: '', birth: '', nationality: country === 'CN' ? 'THA' : 'CHN' })

export function ContractPage() {
  const { t, lang } = useI18n()
  const N = useNames()
  const nameOf = useApplicantName()
  const { st, now, mode } = useMatch()
  const { status, online } = useAuth()
  const today = localDay(new Date(now).toISOString())
  const [ai, setAi] = useState<AiResponse<AiCheck> | 'busy' | null>(null)
  const canAi = status === 'signedIn' && online !== false
  const fromCase = useSearchParam('case')
  const [caseId, setCaseId] = useState(fromCase)
  // the posts of my cases (as the worker or as the employer), then the sample
  const choices = useMemo(() => {
    const mine = st.cases.flatMap((c) => {
      const p = st.posts.find((x) => x.id === c.postId)
      if (!p || (c.seekerId !== ME && p.employerId !== MY_EMPLOYER)) return []
      const sides: Side[] = [...(c.seekerId === ME ? ['worker' as const] : []), ...(p.employerId === MY_EMPLOYER ? ['employer' as const] : [])]
      return [{ caseId: c.id, sides, post: { id: p.id, company: p.company, position: p.position, country: p.country, province: p.province, salary: p.salary, sample: !!p.sample,
        startDate: p.startDate, employment: p.employment, benefits: p.benefits, extras: p.extras ?? {} } as ContractPost }]
    })
    return [...mine, { caseId: 'sample', sides: ['worker', 'employer'] as Side[], post: SAMPLE_POST }]
  }, [st.cases, st.posts])
  const chosen = choices.find((c) => c.caseId === caseId) ?? choices[choices.length - 1]
  const post = chosen.post, key = chosen.caseId, isSample = key === 'sample'
  const remote = mode === 'remote' && isUuid(key)
  const doc = useRemoteContract<ContractSave & Record<string, unknown>>(remote ? key : null)

  // everything the four steps work on, kept on this device per case
  const fresh = () => {
    const s = remote ? cleanContract(doc.data) : loadContract(key)
    return { terms: s.terms ?? draftFromPost(post), checked: s.checked ?? false, record: s.record ?? (isSample ? SAMPLE_RECORD : emptyRecord(post.country)),
      mrz: s.mrz ?? '', idChecked: !!s.mrz && !!s.record, review: s.review ?? null, sign: s.sign ?? null, fill: s.fill ?? {}, aiVerdict: s.ai ?? null }
  }
  const [w, setW] = useState(fresh)
  const [loaded, setLoaded] = useState(key)
  const [priv, setPriv] = useState<PrivateFill>(() => loadPrivate(key))
  if (loaded !== key) { setLoaded(key); setW(fresh()); setAi(null); setPriv(loadPrivate(key)) } // another case: load its own work
  // shared contract: what either side saved (a signature, a changed clause) replaces the screen's copy as it arrives
  const [seenVer, setSeenVer] = useState(0)
  if (remote && doc.ver !== seenVer) { setSeenVer(doc.ver); setW(fresh()) }
  const [step, setStep] = useState<Step>('check')
  const save = (patch: Partial<typeof w>) => {
    setW((x) => ({ ...x, ...patch }))
    const { idChecked: _i, aiVerdict, ...rest } = patch; void _i
    if (aiVerdict !== undefined) (rest as Record<string, unknown>).ai = aiVerdict
    if (remote) doc.save(rest as never); else saveContract(key, rest as never)
  }
  const setTerms = (terms: ContractTerms) => { save({ terms, checked: false }); setAi(null) }
  const set = (patch: Partial<ContractTerms>) => setTerms({ ...w.terms, ...patch })

  const findings: ContractFinding[] | null = w.checked && !termsProblem(w.terms) ? [...checkContract(w.terms, post), ...checkExtra(w.fill.extra ?? [], post.country, hasContact)] : null
  const parsed = w.mrz.trim() ? parseMrz(w.mrz, today) : null
  const idFindings = w.idChecked && parsed?.ok ? identityCheck(parsed.value, w.record, post.country, today) : null
  const contractHigh = findings ? findings.filter((f) => f.severity === 'high').length : 0

  const name = (s: string) => (s.startsWith('@') ? t(s.slice(1) as never) : s)
  const acc = useMemo(() => { const c = st.cases.find((x) => x.id === key); return c ? st.acceptances.find((a) => a.id === c.accId) : undefined }, [st.cases, st.acceptances, key])
  const workerName = parsed?.ok ? `${parsed.value.given} ${parsed.value.surname}`.trim() : `${w.record.given} ${w.record.surname}`.trim() || (acc ? nameOf(acc) : '')
  const nat = parsed?.ok ? parsed.value.nationality : w.record.nationality
  const nationality: Country | '' = nat === 'THA' ? 'TH' : nat === 'CHN' ? 'CN' : ''
  // the basic employment contract of the country of work, in Thai and Chinese (owner, 29 Nov 2026); the signatures are bound to its text
  const info = useMemo(() => ({ country: post.country, province: post.province, company: post.company, position: post.position, worker: workerName, nationality, startDate: post.startDate, employment: post.employment, benefits: post.benefits, extras: post.extras }), [post, workerName, nationality])
  // what both sides share, what the AI reads and what the signatures are bound to: without the private blanks
  const shared = useMemo(() => sharedFill(w.fill), [w.fill])
  const papersShared = useMemo(() => ({ th: basicContract(info, w.terms, 'th', shared), zh: basicContract(info, w.terms, 'zh', shared) }), [info, w.terms, shared])
  // what this device shows and prints: with the private blanks typed here
  const papers = useMemo(() => ({ th: basicContract(info, w.terms, 'th', { ...w.fill, ...priv }), zh: basicContract(info, w.terms, 'zh', { ...w.fill, ...priv }) }), [info, w.terms, w.fill, priv])
  const docs = useMemo(() => ({ th: paperLines(papersShared.th), zh: paperLines(papersShared.zh) }), [papersShared])
  const [hash, setHash] = useState('')
  useEffect(() => { let live = true; void sha256(JSON.stringify(docs)).then((h) => { if (live) setHash(h) }); return () => { live = false } }, [docs])
  const aiHigh = !!w.aiVerdict && w.aiVerdict.hash === hash && w.aiVerdict.verdict === 'high_risk'
  const aiStale = !!w.aiVerdict && !!hash && w.aiVerdict.hash !== hash
  const block = signBlock({ checked: !!findings, contractHigh, idChecked: !!idFindings, idHigh: idHigh(idFindings), aiHigh })
  const setFill = (patch: Partial<ContractFill>, recheck = false) => save({ fill: { ...w.fill, ...patch }, ...(recheck ? { checked: false } : {}) })
  const setPrivate = (patch: PrivateFill) => { const p = { ...priv, ...patch }; setPriv(p); savePrivate(key, p) }

  const checkAll = async () => {
    save({ checked: true }); setAi(null)
    if (!canAi) return
    setAi('busy')
    const at = hash
    // the AI reads the contract without the worker's private details (owner's choice: never sent)
    const clauses = basicContract(info, w.terms, lang, shared).clauses.map((c) => `${c.h}: ${c.text}`)
    const r = await aiContract({ country: post.country, province: post.province, position: name(post.position), postSalary: post.salary, clauses }, lang)
    setAi(r)
    if (r.ok) save({ aiVerdict: { hash: at, verdict: r.result.verdict, at: new Date(now).toISOString() } })
  }
  const sendReview = () => { const at = new Date(now).toISOString(); save({ review: { firm: post.country, status: 'sent', sentAt: at, at, notes: [] } }) }
  const advanceReview = () => {
    if (!w.review) return
    const at = new Date(now).toISOString()
    if (w.review.status === 'sent') { save({ review: { ...w.review, status: 'reviewing', at } }); return }
    const open = [...(findings ?? []).map((f) => ({ text: t('rv.fix', { what: t(`c2.flag.${f.flag}` as never, flagVars(f, t)) }) })),
      ...(idFindings ?? []).map((f) => ({ text: t('rv.fix', { what: t(`id.flag.${f.flag}` as never, (f.vars ?? {}) as never) }) }))]
    const review: Review = { ...w.review, status: 'done', at, notes: [...reviewNotes(open, t('rv.okNote')), { kind: 'ok', text: t('rv.lawNote') }] }
    save({ review })
  }
  const onSign = (side: Side, nm: string, img: string) => { const s = addSignature(w.sign, side, { at: new Date(now).toISOString(), name: nm, img }, hash); if (s) save({ sign: s }) }
  const onMode = (mode: 'online' | 'paper') => save({ sign: { ...(w.sign && w.sign.hash === hash ? w.sign : { hash }), mode } as SignState })
  const onPaper = (f: File) => save({ sign: { mode: 'paper', hash, paper: { name: f.name.slice(0, 80), size: f.size, at: new Date(now).toISOString() } } })
  const restart = () => { if (remote) doc.clear(); else clearContract(key); setW({ terms: draftFromPost(post), checked: false, record: isSample ? SAMPLE_RECORD : emptyRecord(post.country), mrz: '', idChecked: false, review: null, sign: null, fill: {}, aiVerdict: null }); setPriv({}); setAi(null); setStep('check') }

  const sStatus = signStatus(w.sign, hash)
  const state: Record<Step, 'done' | 'warn' | 'todo'> = {
    check: findings ? (contractHigh || aiHigh ? 'warn' : 'done') : 'todo',
    id: idFindings ? (idHigh(idFindings) ? 'warn' : 'done') : 'todo',
    review: w.review?.status === 'done' ? 'done' : 'todo',
    sign: sStatus === 'signed' || sStatus === 'paperSigned' ? 'done' : sStatus === 'changed' ? 'warn' : 'todo',
  }
  const min = minMonthlyWage(post.country, post.province)
  const cur = (c: Currency) => t(`m.cur.${c}` as never)
  const num = (v: string) => (v.trim() === '' ? 0 : Number(v))
  const bad = termsProblem(w.terms)
  const at = STEPS.indexOf(step)

  return (
    <Page title={t('c2.title')} sub={t('c2.sub')}>
      <Warn tone="info">{t('c2.note')}</Warn>
      {remote && doc.problem && <Warn>{t(doc.problem === 'dbOld' ? 'sh.dbOld' : 'sh.network')}</Warn>}
      {remote && !doc.problem && <p className="text-xs text-muted flex items-center gap-1.5" role="status"><Icon name={doc.data ? 'users' : 'clock'} size={13} />{t(doc.data ? 'sh.contract.shared' : 'c.loading')}</p>}
      {/* the four steps of the middle system, each with where it stands */}
      <nav aria-label={t('mid.steps')} className="mid-steps">
        <ol className="grid grid-cols-2 md:grid-cols-4 gap-2">{STEPS.map((s, i) => (
          <li key={s}><button type="button" aria-current={step === s ? 'step' : undefined} onClick={() => setStep(s)} className={`mid-step mid-${state[s]} ${step === s ? 'mid-on' : ''}`}>
            <span className="mid-num">{state[s] === 'done' ? <Icon name="check" size={16} /> : state[s] === 'warn' ? <Icon name="warn" size={15} /> : i + 1}</span>
            <span className="min-w-0 text-left"><span className="block text-sm font-semibold leading-tight">{t(`mid.${s}` as never)}</span>
              <span className="block text-[0.6875rem] opacity-80">{t(`mid.st.${s === 'review' && state[s] === 'todo' ? 'optional' : state[s]}` as never)}</span></span>
            <Icon name={STEP_ICON[s]} size={18} className="ml-auto opacity-70 shrink-0" />
          </button></li>))}</ol>
      </nav>

      <div className="grid xl:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] gap-4 items-start">
        <section className="card space-y-3" aria-labelledby="c2-post">
          <h2 id="c2-post" className="h2">{t('c2.post.h')}</h2>
          <label className="block space-y-1 text-sm"><span className="font-medium">{t('c2.pick')}</span>
            <select className="input w-full" value={chosen.caseId} onChange={(e) => setCaseId(e.target.value)}>
              {choices.map((c) => <option key={c.caseId} value={c.caseId}>{c.caseId === 'sample' ? t('c2.pick.sample') : `${name(c.post.position)} · ${name(c.post.company)}`}</option>)}
            </select></label>
          <dl className="text-sm grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
            <dt className="text-muted">{t('c2.post.position')}</dt><dd>{name(post.position)}</dd>
            <dt className="text-muted">{t('c2.post.company')}</dt><dd>{name(post.company)}{post.sample && <span className="chip ml-2 bg-surface3 text-muted border-line">{t('c.sample')}</span>}</dd>
            <dt className="text-muted">{t('c2.post.place')}</dt><dd>{N.place(post.country, post.province)}</dd>
            <dt className="text-muted">{t('c2.post.pay')}</dt><dd>{post.salary ? N.money(post.salary) : t('c2.post.noPay')}</dd>
            <dt className="text-muted">{t('c2.post.min')}</dt><dd>{min ? `${fmt(min.monthly)} ${cur(min.currency)}${t('m.perMonth')}` : t('c2.post.noMin')}</dd>
            <dt className="text-muted">{t('c2.post.law')}</dt><dd>{t(post.country === 'CN' ? 'c2.lawOf.CN' : 'c2.lawOf.TH')}</dd>
          </dl>
          <button type="button" className="btn-ghost text-sm w-full justify-center" onClick={restart}><Icon name="renew" size={15} />{t('mid.restart')}</button>
        </section>

        <div className="space-y-4 min-w-0">
          {step === 'check' && (<>
            <section className="card space-y-3" aria-labelledby="c2-terms">
              <div className="flex flex-wrap items-center justify-between gap-2"><h2 id="c2-terms" className="h2">{t('c2.terms.h')}</h2>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn-ghost text-sm" onClick={() => setTerms(draftFromPost(post))}>{t('c2.reset')}</button>
                  <button type="button" className="btn-soft text-sm" onClick={() => setTerms(riskyDraft(post))}>{t('c2.risky')}</button>
                </div></div>
              <div className="grid sm:grid-cols-2 gap-3 text-sm">
                <label className="space-y-1"><span className="font-medium">{t('c2.f.pay')} ({cur(w.terms.currency)})</span>
                  <input className="input w-full" inputMode="numeric" value={w.terms.pay} onChange={(e) => set({ pay: num(e.target.value) })} aria-invalid={bad === 'pay'} /></label>
                <label className="space-y-1"><span className="font-medium">{t('c2.f.daysOff')}</span>
                  <select className="input w-full" value={w.terms.daysOff} onChange={(e) => set({ daysOff: Number(e.target.value) })}>{[0, 1, 2].map((d) => <option key={d} value={d}>{t('c2.days', { n: d })}</option>)}</select></label>
                <label className="space-y-1"><span className="font-medium">{t('c2.f.deposit')} ({cur(w.terms.currency)})</span>
                  <input className="input w-full" inputMode="numeric" value={w.terms.deposit} onChange={(e) => set({ deposit: num(e.target.value) })} aria-invalid={bad === 'deposit'} /></label>
                <label className="space-y-1"><span className="font-medium">{t('c2.f.deduct')}</span>
                  <input className="input w-full" inputMode="numeric" value={w.terms.deductPct} onChange={(e) => set({ deductPct: num(e.target.value) })} aria-invalid={bad === 'deduct'} /></label>
                <label className="sm:col-span-2 flex items-start gap-2 min-h-control"><input type="checkbox" className="mt-1" checked={w.terms.keepsPassport} onChange={(e) => set({ keepsPassport: e.target.checked })} /><span>{t('c2.f.passport')}</span></label>
              </div>
              {bad && <p className="text-sm text-danger-fg" role="alert">{t('c2.bad')}</p>}
            </section>
            <FillCard fill={w.fill} priv={priv} onFill={setFill} onPrivate={setPrivate} employer={chosen.sides.includes('employer')}
              fromPassport={parsed?.ok ? { passport: parsed.value.number, birth: w.record.birth } : null} />
            <section className="card space-y-3" aria-labelledby="cf-go">
              <h2 id="cf-go" className="h2 flex items-center gap-2"><Icon name="ai" size={18} className="text-primary" />{t('cf.go.h')}</h2>
              <p className="text-sm text-muted">{t(canAi ? 'cf.go.d' : 'cf.go.dNoAi')}</p>
              <button type="button" className="btn-primary w-full sm:w-auto justify-center" disabled={!!bad || ai === 'busy'} onClick={() => void checkAll()}><Icon name="ok" size={16} />{ai === 'busy' ? t('c2.ai.busy') : t('cf.go')}</button>
              {findings && <Findings list={findings} />}
              {ai && ai !== 'busy' && (ai.ok ? <div className="space-y-2 border-t border-line pt-3"><p className="text-sm font-semibold flex items-center gap-1.5"><Icon name="ai" size={15} />{t('cf.ai.h')}</p><AiCheckResult res={ai.result} left={ai.left} quoteKey="cf.ai.quote" /></div>
                : <p className="text-sm text-muted">{t('c2.ai.fail', { why: t(`ai.why.${ai.reason}` as never) })}</p>)}
              {!ai && w.aiVerdict && !aiStale && <p className={`text-sm flex items-center gap-1.5 ${aiHigh ? 'text-danger-fg font-semibold' : 'text-muted'}`}><Icon name={aiHigh ? 'alert' : 'ai'} size={15} />{t(`cf.ai.saved.${w.aiVerdict.verdict}` as never)}</p>}
              {aiStale && <p className="text-sm text-warn-fg flex items-center gap-1.5"><Icon name="warn" size={15} />{t('cf.ai.stale')}</p>}
              {aiHigh && <Warn tone="danger">{t('cf.ai.locked')}</Warn>}
            </section>
            <section className="card space-y-3" aria-labelledby="bc-h">
              <h2 id="bc-h" className="h2 flex items-center gap-2"><Icon name="documents" size={18} className="text-primary" />{t('bc.paper.h')}</h2>
              <p className="text-xs text-muted">{t('bc.paper.d')}</p>
              <ContractPaperView papers={papers} />
            </section>
          </>)}
          {step === 'id' && <IdentityStep record={w.record} mrz={w.mrz} country={post.country} today={today} checked={w.idChecked} sample={isSample}
            onRecord={(record) => save({ record, idChecked: false })} onMrz={(mrz) => save({ mrz, idChecked: false })} onCheck={() => setW((x) => ({ ...x, idChecked: true }))}
            onSample={(isBad) => save({ record: SAMPLE_RECORD, mrz: isBad ? badSampleMrz(today) : SAMPLE_MRZ, idChecked: false })} />}
          {step === 'review' && <ReviewStep country={post.country} review={w.review} canSend={!!findings} onSend={sendReview} onAdvance={advanceReview} />}
          {step === 'sign' && <SignStep sign={w.sign} hash={hash} block={block} sides={chosen.sides} docs={docs} papers={papers} companyName={name(post.company)} workerName={workerName}
            onSign={onSign} onMode={onMode} onPaper={onPaper} />}
          <div className="flex justify-between gap-2">
            <button type="button" className="btn-ghost" disabled={at === 0} onClick={() => setStep(STEPS[at - 1])}><Icon name="back" size={16} />{t('mid.prev')}</button>
            {at < STEPS.length - 1 && <button type="button" className="btn-soft" onClick={() => setStep(STEPS[at + 1])}>{t('mid.next', { s: t(`mid.${STEPS[at + 1]}` as never) })}<Icon name="next" size={16} /></button>}
          </div>
        </div>
      </div>
    </Page>
  )
}

const flagVars = (f: ContractFinding, t: (k: never) => string) => Object.fromEntries(Object.entries(f.vars ?? {}).map(([k, v]) => [k, k === 'cur' ? t(`m.cur.${v}` as never) : typeof v === 'number' ? fmt(v) : v])) as never

function Findings({ list }: { list: ContractFinding[] }) {
  const { t } = useI18n()
  if (!list.length) return <p className="text-sm text-ok-fg flex items-center gap-1.5" role="status"><Icon name="ok" size={16} />{t('c2.ok')}</p>
  return (
    <div className="space-y-2" role="status">
      <p className="text-sm font-semibold text-danger-fg flex items-center gap-1.5"><Icon name="alert" size={16} />{t('c2.found', { n: list.length })}</p>
      <ul className="space-y-2">{list.map((f) => (
        <li key={f.flag} className={`rounded-lg border p-3 text-sm space-y-1 ${f.severity === 'high' ? 'border-danger-line bg-danger-bg text-danger-fg' : 'border-warn-line bg-warn-bg text-warn-fg'}`}>
          <p className="font-medium">{t('c2.clause', { n: f.clause })} · {t(`c2.flag.${f.flag}` as never, flagVars(f, t as never))}</p>
          <p className="text-xs">{t(`c2.why.${f.flag}` as never)}</p>
          <p className="flex flex-wrap gap-1.5">{f.laws.map((l) => <span key={l} className="chip bg-surface3 text-ink border-line text-xs">{t(l as never)}</span>)}</p>
        </li>))}</ul>
      <p className="text-xs text-muted">{t('c2.notLegal')}</p>
    </div>
  )
}

/** one blank of the contract: typed freely, saved when it is left */
function Field({ k, label, type = 'text', value, onSave }: { k: string; label: string; type?: string; value: string | undefined; onSave: (v: string) => void }) {
  const [v, setV] = useState(value ?? '')
  useEffect(() => { setV(value ?? '') }, [value])
  return <label className="block space-y-1 text-sm"><span className="font-medium">{label}</span><input id={`cf-${k}`} className="input w-full" type={type} maxLength={FILL_MAX} value={v} onChange={(e) => setV(e.target.value)} onBlur={() => { if (v !== (value ?? '')) onSave(v) }} autoComplete="off" /></label>
}
/**
 * The contract's blanks (owner, 29 Nov 2026): typed here instead of by hand. The company's details, the place and date, the
 * signatories and witnesses are saved with the contract for both sides; the worker's passport number, date of birth and address
 * stay on this device (not the database, not the AI) and only appear on this screen and its print-out. The employer may add up to
 * five clauses of their own; the rules and the AI check them with the rest. Each field saves when it is left.
 */
function FillCard({ fill, priv, onFill, onPrivate, employer, fromPassport }: { fill: ContractFill; priv: PrivateFill; onFill: (p: Partial<ContractFill>, recheck?: boolean) => void
  onPrivate: (p: PrivateFill) => void; employer: boolean; fromPassport: { passport: string; birth: string } | null }) {
  const { t } = useI18n()
  const extra = fill.extra ?? []
  const [drafts, setDrafts] = useState<string[]>(extra)
  useEffect(() => { setDrafts(fill.extra ?? []) }, [fill.extra])
  const commit = (list: string[]) => onFill({ extra: list.map((x) => x.slice(0, EXTRA_LEN)) }, true)
  return (
    <section className="card space-y-4" aria-labelledby="cf-h">
      <h2 id="cf-h" className="h2 flex items-center gap-2"><Icon name="edit" size={18} className="text-primary" />{t('cf.h')}</h2>
      <p className="text-xs text-muted">{t('cf.d')}</p>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field k="madeAt" label={t('cf.madeAt')} value={fill.madeAt} onSave={(v) => onFill({ madeAt: v })} />
        <Field k="signDate" type="date" label={t('cf.signDate')} value={fill.signDate} onSave={(v) => onFill({ signDate: v })} />
        <Field k="regNo" label={t('cf.regNo')} value={fill.regNo} onSave={(v) => onFill({ regNo: v })} />
        <Field k="companyAddress" label={t('cf.companyAddress')} value={fill.companyAddress} onSave={(v) => onFill({ companyAddress: v })} />
        <Field k="employerSigner" label={t('cf.employerSigner')} value={fill.employerSigner} onSave={(v) => onFill({ employerSigner: v })} />
        <Field k="employerPosition" label={t('cf.employerPosition')} value={fill.employerPosition} onSave={(v) => onFill({ employerPosition: v })} />
        <Field k="witness1" label={t('cf.witness', { n: 1 })} value={fill.witness1} onSave={(v) => onFill({ witness1: v })} />
        <Field k="witness2" label={t('cf.witness', { n: 2 })} value={fill.witness2} onSave={(v) => onFill({ witness2: v })} />
      </div>
      <div className="rounded-xl border border-line p-3 space-y-3">
        <p className="text-sm font-semibold flex items-center gap-1.5"><Icon name="lock" size={15} className="text-primary" />{t('cf.private.h')}</p>
        <p className="text-xs text-muted">{t('cf.private.d')}</p>
        <div className="grid sm:grid-cols-3 gap-3">
          <Field k="passport" label={t('cf.passport')} value={priv.passport} onSave={(v) => onPrivate({ passport: v })} />
          <Field k="birth" type="date" label={t('cf.birth')} value={priv.birth} onSave={(v) => onPrivate({ birth: v })} />
          <Field k="workerAddress" label={t('cf.workerAddress')} value={priv.workerAddress} onSave={(v) => onPrivate({ workerAddress: v })} />
        </div>
        {fromPassport && <button type="button" className="btn-ghost text-sm" onClick={() => onPrivate({ passport: fromPassport.passport, ...(fromPassport.birth ? { birth: fromPassport.birth } : {}) })}><Icon name="personCheck" size={15} />{t('cf.fromPassport')}</button>}
      </div>
      <div className="space-y-2">
        <p className="text-sm font-semibold">{t('cf.extra.h')}</p>
        <p className="text-xs text-muted">{t(employer ? 'cf.extra.d' : 'cf.extra.readOnly')}</p>
        {drafts.length === 0 && !employer && <p className="text-sm text-muted">{t('cf.extra.none')}</p>}
        <ol className="space-y-2">{drafts.map((x, n) => (
          <li key={n} className="flex gap-2 items-start">
            <span className="text-sm font-semibold mt-2.5 w-6 shrink-0">({n + 1})</span>
            {employer ? <textarea className="input flex-1 min-h-[64px]" maxLength={EXTRA_LEN} value={x} aria-label={t('cf.extra.n', { n: n + 1 })}
              onChange={(e) => setDrafts(drafts.map((y, m) => (m === n ? e.target.value : y)))} onBlur={() => { if (drafts.join('|') !== extra.join('|')) commit(drafts) }} />
              : <p className="text-sm flex-1 mt-2">{x}</p>}
            {employer && <button type="button" className="btn-ghost text-sm shrink-0" aria-label={t('cf.extra.remove', { n: n + 1 })} onClick={() => { const l = drafts.filter((_, m) => m !== n); setDrafts(l); commit(l) }}><Icon name="close" size={15} /></button>}
          </li>))}</ol>
        {employer && drafts.length < EXTRA_MAX && <button type="button" className="btn-soft text-sm" onClick={() => setDrafts([...drafts, ''])}><Icon name="plus" size={15} />{t('cf.extra.add')}</button>}
      </div>
    </section>
  )
}
