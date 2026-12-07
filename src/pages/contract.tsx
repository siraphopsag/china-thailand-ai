// The middle system: a safe contract (v2 model, owner Nov 2026). Four steps on one page:
//   1. check the contract against the job post and the law of the country of work (domain/match/contract.ts, plus AI wording)
//   2. check the worker's passport against the record (domain/match/mrz.ts)
//   3. optionally send it to a partner law firm in the country of work (sample firms in the prototype)
//   4. sign on screen (bound to a fingerprint of the text) or print and sign on paper (domain/match/sign.ts)
// The draft is in Thai and Chinese side by side. Work in progress is shared by both sides of a real case through the database when
// signed in (shared.ts, SQL 0014: each signs on their own device and sees the other's signature at once); the sample and the local
// demo keep it on this device (contractStore.ts). Not legal advice.
// 29 Nov 2026 (owner: people who know nothing about law could not tell what this page does): step 1 opens with one question — the
// AI reads photos or the pasted text of the contract the worker received (or the site drafts one from the post) — and answers with
// a traffic light, plain words and a ready message to the employer (contract-check.tsx). The other steps appear after that.
import { useEffect, useMemo, useState } from 'react'
import { useI18n } from '../i18n'
import { useMatch } from '../matchData'
import { useSearchParam } from '../store'
import { checkContract, checkExtra, draftFromPost, riskyDraft, termsProblem, type ContractFinding, type ContractTerms } from '../domain/match/contract'
import { demoRead, termsFromRead, type ContractSource, type ReadNote } from '../domain/match/contractRead'
import { tr } from '../i18n/core'
import { identityCheck, parseMrz, type IdRecord } from '../domain/match/mrz'
import { addSignature, reviewNotes, sha256, signBlock, signStatus, type Review, type Side, type SignState } from '../domain/match/sign'
import { minMonthlyWage } from '../domain/match/minwage'
import { localDay } from '../domain/match/logic'
import { ME, MY_EMPLOYER, type Benefit, type Country, type Currency, type Employment, type Salary } from '../domain/match/types'
import { clearContract, cleanContract, loadContract, loadPrivate, saveContract, savePrivate, type ContractSave, type PrivateFill, type SharedId } from '../contractStore'
import { hasContact } from '../domain/contact'
import { isUuid, useRemoteContract } from '../shared'
import { Icon, type IconName } from '../components/icons'
import { Warn } from '../components/ui'
import { Page, useApplicantName, useNames } from './match'
import { useAuth } from '../auth'
import { aiContract, aiContractRead } from '../ai/client'
import type { AiCheck, AiContractRead, AiResponse } from '../ai/spec'
import { AiCheckResult } from './ask'
import { IdentityStep, ReviewStep, SignStep, SAMPLE_FILL, SAMPLE_MRZ, SAMPLE_PRIVATE, SAMPLE_RECORD, badSampleMrz, idHigh } from './contract-steps'
import { ResultView, StartCard, type ReadState } from './contract-check'
import { EXTRA_LEN, EXTRA_MAX, FILL_KEYS, FILL_MAX, MARKED, PRIVATE_FILL, basicContract, paperLines, sharedFill, type ContractFill, type FillKey } from '../domain/match/basicContract'
import { FillPaper } from './contract-fill'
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
/** the sample case's chat (the same id as the chat page's demo) */
const DEMO_ACC = 'acc-demo'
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
  // signed in, the passport lines (record, mrz) are kept on the device that typed them and never sent (owner, 7 Dec 2026: the
  // employer could read them in the shared contract); the other side gets only the name, the nationality and the check's result
  const fresh = () => {
    const local = loadContract(key)
    const s = remote ? { ...cleanContract(doc.data), record: local.record, mrz: local.mrz } : local
    return { idShared: (remote ? s.id ?? null : null) as SharedId | null, terms: s.terms ?? draftFromPost(post), checked: s.checked ?? false, record: s.record ?? (isSample ? SAMPLE_RECORD : emptyRecord(post.country)),
      mrz: s.mrz ?? '', idChecked: !!s.mrz && !!s.record, review: s.review ?? null, sign: s.sign ?? null, fill: s.fill ?? {}, aiVerdict: s.ai ?? null,
      // a contract checked before 29 Nov 2026 has no source: it was typed in by hand
      source: s.source ?? (s.checked ? 'manual' as const : undefined), read: s.read }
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
    const { idChecked: _i, idShared: _s, aiVerdict, record, mrz, ...rest } = patch; void _i; void _s
    if (aiVerdict !== undefined) (rest as Record<string, unknown>).ai = aiVerdict
    const lines = { ...(record !== undefined ? { record } : {}), ...(mrz !== undefined ? { mrz } : {}) }
    if (!remote) { saveContract(key, { ...rest, ...lines } as never); return }
    if (Object.keys(lines).length) saveContract(key, lines) // this device only
    if (Object.keys(rest).length) doc.save(rest as never)
  }
  // the rules check again as soon as a value changes (29 Nov 2026); a day off set by hand is no longer "not written"
  const set = (patch: Partial<ContractTerms>) => {
    save({ terms: { ...w.terms, ...patch }, checked: true, ...(patch.daysOff !== undefined && w.read?.unknown.length ? { read: { ...w.read, unknown: [] } } : {}) }); setAi(null)
  }
  const [reading, setReading] = useState<ReadState>(null)
  const begin = (source: ContractSource, terms: ContractTerms, read?: ReadNote) => {
    // null (not undefined) so the shared contract in the database drops an older reading too
    save({ terms, checked: true, source, read: read ?? null, aiVerdict: null } as never); setW((x) => ({ ...x, read })); setAi(null); setReading(null)
  }
  const fromRead = (source: ContractSource, r: AiContractRead, demo = false) => {
    const { terms, unknown } = termsFromRead(r, post)
    begin(source, terms, { summary: r.summary, concerns: r.concerns, unknown, ...(demo ? { demo: true } : {}) })
  }
  const readContract = async (source: 'photo' | 'text', pages: string[], text: string) => {
    // the local demo and the offline kit send nothing anywhere: a sample reading
    if (mode === 'local') { fromRead(source, demoRead(post, (k, l) => tr(k as never, undefined, l), t('c3.demo.plain')), true); return }
    if (!canAi) { setReading({ err: 'signin' }); return }
    setReading('busy')
    const r = await aiContractRead({ country: post.country, pages, text }, lang)
    if (!r.ok) { setReading({ err: 'fail', why: r.reason }); return }
    if (!r.result.isContract) { setReading({ err: 'notContract' }); return }
    fromRead(source, r.result)
  }

  const findings: ContractFinding[] | null = w.checked && !termsProblem(w.terms) ? [...checkContract(w.terms, post), ...checkExtra(w.fill.extra ?? [], post.country, hasContact)] : null
  const parsed = w.mrz.trim() ? parseMrz(w.mrz, today) : null
  const idFindings = w.idChecked && parsed?.ok ? identityCheck(parsed.value, w.record, post.country, today) : null
  // the device without the passport lines (usually the employer's) goes by the result shared by the device that has them
  const holdsLines = !!w.mrz.trim()
  const idState: 'done' | 'warn' | null = idFindings ? (idHigh(idFindings) ? 'warn' : 'done') : !holdsLines && remote ? w.idShared?.status ?? null : null
  const myId = remote && holdsLines && parsed?.ok ? { name: `${parsed.value.given} ${parsed.value.surname}`.trim(), nat: parsed.value.nationality, status: idState } : null
  const myIdKey = JSON.stringify(myId), sharedIdKey = JSON.stringify(w.idShared ? { name: w.idShared.name, nat: w.idShared.nat, status: w.idShared.status } : null)
  useEffect(() => {
    if (!remote || !holdsLines || myIdKey === sharedIdKey) return
    const v: SharedId | null = myId ? { ...myId, at: new Date().toISOString() } : null
    setW((x) => ({ ...x, idShared: v })); doc.save({ id: v } as never)
  }, [remote, holdsLines, myIdKey, sharedIdKey]) // eslint-disable-line react-hooks/exhaustive-deps
  // contracts saved before 7 Dec 2026 carry the passport lines: the worker's device keeps them, and they are taken out of the shared copy
  useEffect(() => {
    if (!remote || !doc.data) return
    const raw = doc.data as Record<string, unknown>
    if (raw.record == null && raw.mrz == null) return
    const old = cleanContract(raw)
    if (chosen.sides.includes('worker') && !loadContract(key).mrz && old.mrz) {
      saveContract(key, { record: old.record, mrz: old.mrz })
      setW((x) => ({ ...x, record: old.record ?? x.record, mrz: old.mrz ?? '', idChecked: !!old.record }))
    }
    doc.save({ record: null, mrz: null } as never)
  }, [remote, doc.ver]) // eslint-disable-line react-hooks/exhaustive-deps
  const contractHigh = findings ? findings.filter((f) => f.severity === 'high').length : 0

  const name = (s: string) => (s.startsWith('@') ? t(s.slice(1) as never) : s)
  const acc = useMemo(() => { const c = st.cases.find((x) => x.id === key); return c ? st.acceptances.find((a) => a.id === c.accId) : undefined }, [st.cases, st.acceptances, key])
  const workerName = parsed?.ok ? `${parsed.value.given} ${parsed.value.surname}`.trim() : w.idShared?.name || `${w.record.given} ${w.record.surname}`.trim() || (acc ? nameOf(acc) : '')
  const nat = parsed?.ok ? parsed.value.nationality : w.idShared?.nat || w.record.nationality
  const nationality: Country | '' = nat === 'THA' ? 'TH' : nat === 'CHN' ? 'CN' : ''
  // the basic employment contract of the country of work, in Thai and Chinese (owner, 29 Nov 2026); the signatures are bound to its text
  const info = useMemo(() => ({ country: post.country, province: post.province, company: post.company, position: post.position, worker: workerName, nationality, startDate: post.startDate, employment: post.employment, benefits: post.benefits, extras: post.extras }), [post, workerName, nationality])
  // what both sides share, what the AI reads and what the signatures are bound to: without the private blanks
  const shared = useMemo(() => sharedFill(w.fill), [w.fill])
  const papersShared = useMemo(() => ({ th: basicContract(info, w.terms, 'th', shared), zh: basicContract(info, w.terms, 'zh', shared) }), [info, w.terms, shared])
  // what this device shows and prints: with the private blanks typed here
  const papers = useMemo(() => ({ th: basicContract(info, w.terms, 'th', { ...w.fill, ...priv }), zh: basicContract(info, w.terms, 'zh', { ...w.fill, ...priv }) }), [info, w.terms, w.fill, priv])
  const docs = useMemo(() => ({ th: paperLines(papersShared.th), zh: paperLines(papersShared.zh) }), [papersShared])
  // the same contract with a box at each blank, to type in place (owner, 5 Dec 2026)
  const fillAll: ContractFill = useMemo(() => ({ ...w.fill, ...priv }), [w.fill, priv])
  const papersMarked = useMemo(() => { const m = { ...MARKED, extra: w.fill.extra }; return { th: basicContract(info, w.terms, 'th', m), zh: basicContract(info, w.terms, 'zh', m) } }, [info, w.terms, w.fill.extra])
  const fillLabels = useMemo(() => Object.fromEntries(FILL_KEYS.map((k) => [k, k === 'witness1' || k === 'witness2' ? t('cf.witness', { n: k.slice(-1) }) : t(`cf.${k}` as never)])) as Record<FillKey, string>, [t])
  const [hash, setHash] = useState('')
  useEffect(() => { let live = true; void sha256(JSON.stringify(docs)).then((h) => { if (live) setHash(h) }); return () => { live = false } }, [docs])
  const aiHigh = !!w.aiVerdict && w.aiVerdict.hash === hash && w.aiVerdict.verdict === 'high_risk'
  const aiStale = !!w.aiVerdict && !!hash && w.aiVerdict.hash !== hash
  const block = signBlock({ checked: !!findings, contractHigh, idChecked: !!idState, idHigh: idState === 'warn' ? 1 : 0, aiHigh })
  // the rules read the extra clauses again by themselves (29 Nov 2026), so nothing needs checking again by hand
  const setFill = (patch: Partial<ContractFill>) => save({ fill: { ...w.fill, ...patch } })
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
  const restart = () => { if (remote) doc.clear(); clearContract(key); setW({ idShared: null, terms: draftFromPost(post), checked: false, record: isSample ? SAMPLE_RECORD : emptyRecord(post.country), mrz: '', idChecked: false, review: null, sign: null, fill: {}, aiVerdict: null, source: undefined, read: undefined }); setPriv({}); setAi(null); setReading(null); setStep('check') }
  // a new version of the contract: read it again, keeping the passport check, the blanks and the partner review
  const again = () => { save({ checked: false, source: null, read: null, aiVerdict: null } as never); setW((x) => ({ ...x, checked: false, source: undefined, read: undefined, aiVerdict: null })); setAi(null); setReading(null) }
  // one press fills every step of the sample with invented data and opens the signing step, so "Save as PDF" and signing can be
  // tried without typing (owner, 6 Dec 2026): a contract with no risk, the good sample passport, and all 11 blanks
  const fillSample = () => {
    save({ terms: draftFromPost(post), checked: true, source: 'draft', read: null, aiVerdict: null, record: SAMPLE_RECORD, mrz: SAMPLE_MRZ, idChecked: true,
      fill: { ...SAMPLE_FILL, signDate: today }, sign: null } as never)
    setW((x) => ({ ...x, read: undefined })); setPrivate(SAMPLE_PRIVATE); setAi(null); setReading(null); setStep('sign')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const sampleCard = isSample && <SampleFill onFill={fillSample} />
  const chatAcc = isSample ? DEMO_ACC : st.cases.find((c) => c.id === key)?.accId ?? null

  const sStatus = signStatus(w.sign, hash)
  const state: Record<Step, 'done' | 'warn' | 'todo'> = {
    check: findings ? (contractHigh || aiHigh ? 'warn' : 'done') : 'todo',
    id: idState ?? 'todo',
    review: w.review?.status === 'done' ? 'done' : 'todo',
    sign: sStatus === 'signed' || sStatus === 'paperSigned' ? 'done' : sStatus === 'changed' ? 'warn' : 'todo',
  }
  const min = minMonthlyWage(post.country, post.province)
  const cur = (c: Currency) => t(`m.cur.${c}` as never)
  const bad = termsProblem(w.terms)
  const at = STEPS.indexOf(step)

  const started = !!w.source
  // the four steps of the middle system appear once the contract has been checked; on the check itself they come after the answer,
  // so a phone shows the answer first
  const stepList = (cols: string) => (
  <nav aria-label={t('mid.steps')} className="mid-steps">
        <ol className={cols}>{STEPS.map((s, i) => (
          <li key={s}><button type="button" aria-current={step === s ? 'step' : undefined} onClick={() => setStep(s)} className={`mid-step mid-${state[s]} ${step === s ? 'mid-on' : ''}`}>
            <span className="mid-num">{state[s] === 'done' ? <Icon name="check" size={16} /> : state[s] === 'warn' ? <Icon name="warn" size={15} /> : i + 1}</span>
            <span className="min-w-0 text-left"><span className="block text-sm font-semibold leading-tight">{t(`mid.${s}` as never)}</span>
              <span className="block text-[0.6875rem] opacity-80">{t(`mid.st.${s === 'review' && state[s] === 'todo' ? 'optional' : state[s]}` as never)}</span></span>
            <Icon name={STEP_ICON[s]} size={18} className="ml-auto opacity-70 shrink-0" />
          </button></li>))}</ol>
  </nav>
  )
  // phone: the steps as a 2 × 2 grid in the flow; computer (owner, 30 Nov 2026: "use the space"): a column on the left, beside the work
  const stepNav = <div className="lg:hidden">{stepList('grid grid-cols-2 md:grid-cols-4 gap-2')}</div>

  return (
    <Page title={t('c2.title')} sub={t('c3.sub')}>
      {remote && doc.problem && <Warn>{t(doc.problem === 'dbOld' ? 'sh.dbOld' : 'sh.network')}</Warn>}
      {remote && !doc.problem && <p className="text-xs text-muted flex items-center gap-1.5" role="status"><Icon name={doc.data ? 'users' : 'clock'} size={13} />{t(doc.data ? 'sh.contract.shared' : 'c.loading')}</p>}
      <div className="grid gap-3 sm:gap-4 lg:grid-cols-[minmax(0,21rem)_minmax(0,1fr)] lg:items-start">
      <aside className="space-y-3 sm:space-y-4 lg:sticky lg:top-20 min-w-0">
      {/* which job the contract is for, with the post's details folded away */}
      <section className="card space-y-2" aria-labelledby="c2-post">
        <label className="block space-y-1 text-sm"><span id="c2-post" className="font-medium">{t('c3.job')}</span>
          <select className="input w-full" value={chosen.caseId} onChange={(e) => setCaseId(e.target.value)}>
            {choices.map((c) => <option key={c.caseId} value={c.caseId}>{c.caseId === 'sample' ? t('c2.pick.sample') : `${name(c.post.position)} · ${name(c.post.company)}`}</option>)}
          </select></label>
        <details className="text-sm">
          <summary className="cursor-pointer text-muted min-h-[2rem] flex items-center">{t('c3.jobInfo')}</summary>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 pt-1">
            <dt className="text-muted">{t('c2.post.position')}</dt><dd>{name(post.position)}</dd>
            <dt className="text-muted">{t('c2.post.company')}</dt><dd>{name(post.company)}{post.sample && <span className="chip ml-2 bg-surface3 text-muted border-line">{t('c.sample')}</span>}</dd>
            <dt className="text-muted">{t('c2.post.place')}</dt><dd>{N.place(post.country, post.province)}</dd>
            <dt className="text-muted">{t('c2.post.pay')}</dt><dd>{post.salary ? N.money(post.salary) : t('c2.post.noPay')}</dd>
            <dt className="text-muted">{t('c2.post.min')}</dt><dd>{min ? `${fmt(min.monthly)} ${cur(min.currency)}${t('m.perMonth')}` : t('c2.post.noMin')}</dd>
            <dt className="text-muted">{t('c2.post.law')}</dt><dd>{t(post.country === 'CN' ? 'c2.lawOf.CN' : 'c2.lawOf.TH')}</dd>
          </dl>
        </details>
      </section>
      {started && <div className="hidden lg:block">{stepList('grid grid-cols-1 gap-2')}</div>}
      <p className="text-xs text-muted hidden lg:block">{t('c2.note')}</p>
      </aside>

      <div className="space-y-4 min-w-0">
        {/* where you are and what this step is for (user comment via the owner, 5 Dec 2026: "not clear what the steps are") */}
        {started && <p className="cx-now" role="note"><b>{t('cx.now', { n: at + 1 })}</b> · {t(`cx.now.${step}` as never)}</p>}
        {started && step !== 'check' && stepNav}
        {step === 'check' && (!started
          ? <StartCard country={post.country} reading={reading} onRead={(src, pages, text) => void readContract(src, pages, text)}
              onDraft={() => begin('draft', draftFromPost(post))} onSample={() => begin('sample', riskyDraft(post))} onManual={() => begin('manual', draftFromPost(post))} />
          : findings && <ResultView findings={findings} note={w.read ?? undefined} source={w.source!} terms={w.terms} salary={post.salary} country={post.country}
              worker={chosen.sides.includes('worker')} chatAcc={chatAcc} onTerms={set} onNext={() => setStep('id')} onAgain={again} />)}
        {step === 'check' && !started && sampleCard}
        {step === 'check' && started && bad && <p className="text-sm text-danger-fg" role="alert">{t('c2.bad')}</p>}
        {step === 'check' && started && stepNav}
        {/* the other side's device: the passport was checked where it was typed; its lines are not here (owner, 7 Dec 2026) */}
        {step === 'id' && !holdsLines && w.idShared?.status && <p role="status" className={`rounded-xl border p-3 text-sm ${w.idShared.status === 'done' ? 'border-ok-line bg-ok-bg text-ok-fg' : 'border-warn-line bg-warn-bg text-warn-fg'}`}>{t(w.idShared.status === 'done' ? 'id.shared.done' : 'id.shared.warn', { n: w.idShared.name })}</p>}
        {step === 'id' && <IdentityStep record={w.record} mrz={w.mrz} country={post.country} today={today} checked={w.idChecked} sample={isSample}
          onRecord={(record) => save({ record, idChecked: false })} onMrz={(mrz) => save({ mrz, idChecked: false })} onCheck={() => setW((x) => ({ ...x, idChecked: true }))}
          onSample={(isBad) => save({ record: SAMPLE_RECORD, mrz: isBad ? badSampleMrz(today) : SAMPLE_MRZ, idChecked: false })} />}
        {step === 'review' && <ReviewStep country={post.country} review={w.review} canSend={!!findings} onSend={sendReview} onAdvance={advanceReview} />}
        {step === 'sign' && (<>
          {sampleCard}
          {/* what this step asks, in three lines (user comment via the owner, 5 Dec 2026: "hard to see what to do") */}
          <section className="card space-y-2" aria-labelledby="cx-todo">
            <h2 id="cx-todo" className="text-sm font-semibold">{t('cx.todo.h')}</h2>
            <ol className="space-y-1.5 text-sm">{([1, 2, 3] as const).map((n) => <li key={n} className="flex gap-2"><span className="mid-num !w-6 !h-6 !text-xs shrink-0">{n}</span><span>{t(`cx.todo.${n}` as never)}</span></li>)}</ol>
          </section>
          {/* the blanks typed right inside the contract (owner, 5 Dec 2026) */}
          <section className="card space-y-3" aria-labelledby="cfp-h">
            <div className="flex flex-wrap items-center gap-2"><h2 id="cfp-h" className="h2 flex items-center gap-2 flex-1"><Icon name="edit" size={18} className="text-primary" />{t('cfp.h')}</h2>
              <span className="chip bg-surface3 border-line text-xs">{t('cfp.count', { n: FILL_KEYS.filter((k) => !!fillAll[k]?.toString().trim()).length, m: FILL_KEYS.length })}</span></div>
            <p className="text-xs text-muted">{t('cfp.d')}</p>
            <p className="text-xs text-muted flex items-start gap-1.5"><Icon name="lock" size={13} className="mt-0.5 shrink-0" />{t('cfp.lock')}</p>
            {parsed?.ok && <button type="button" className="btn-ghost text-sm" onClick={() => setPrivate({ passport: parsed.value.number, ...(w.record.birth ? { birth: w.record.birth } : {}) })}><Icon name="personCheck" size={15} />{t('cf.fromPassport')}</button>}
            <FillPaper papers={papersMarked} fill={fillAll} labels={fillLabels}
              onFill={(k, v) => { if ((PRIVATE_FILL as readonly string[]).includes(k)) setPrivate({ [k]: v } as PrivateFill); else setFill({ [k]: v }) }} />
          </section>
          <FillCard extraOnly fill={w.fill} priv={priv} onFill={setFill} onPrivate={setPrivate} employer={chosen.sides.includes('employer')} fromPassport={null} />
          {/* the AI reads the whole contract that will be signed (without the worker's private details) */}
          <section className="card space-y-3" aria-labelledby="cf-go">
            <h2 id="cf-go" className="h2 flex items-center gap-2"><Icon name="ai" size={18} className="text-primary" />{t('cf.go.h')}</h2>
            <p className="text-sm text-muted">{t(canAi ? 'cf.go.d' : 'cf.go.dNoAi')}</p>
            <button type="button" className="btn-soft w-full sm:w-auto justify-center" disabled={!!bad || ai === 'busy'} onClick={() => void checkAll()}><Icon name="ok" size={16} />{ai === 'busy' ? t('c2.ai.busy') : t('cf.go')}</button>
            {ai && ai !== 'busy' && (ai.ok ? <div className="space-y-2 border-t border-line pt-3"><p className="text-sm font-semibold flex items-center gap-1.5"><Icon name="ai" size={15} />{t('cf.ai.h')}</p><AiCheckResult res={ai.result} left={ai.left} quoteKey="cf.ai.quote" /></div>
              : <p className="text-sm text-muted">{t('c2.ai.fail', { why: t(`ai.why.${ai.reason}` as never) })}</p>)}
            {!ai && w.aiVerdict && !aiStale && <p className={`text-sm flex items-center gap-1.5 ${aiHigh ? 'text-danger-fg font-semibold' : 'text-muted'}`}><Icon name={aiHigh ? 'alert' : 'ai'} size={15} />{t(`cf.ai.saved.${w.aiVerdict.verdict}` as never)}</p>}
            {aiStale && <p className="text-sm text-warn-fg flex items-center gap-1.5"><Icon name="warn" size={15} />{t('cf.ai.stale')}</p>}
            {aiHigh && <Warn tone="danger">{t('cf.ai.locked')}</Warn>}
          </section>
          <SignStep sign={w.sign} hash={hash} block={block} sides={chosen.sides} docs={docs} papers={papers} companyName={name(post.company)} workerName={workerName}
            onSign={onSign} onMode={onMode} onPaper={onPaper} onGo={(s) => { setStep(s); window.scrollTo({ top: 0, behavior: 'smooth' }) }} hideDoc />
        </>)}
        {started && <div className="flex flex-wrap justify-between gap-2">
          <button type="button" className="btn-ghost" disabled={at === 0} onClick={() => setStep(STEPS[at - 1])}><Icon name="back" size={16} />{t('mid.prev')}</button>
          {at < STEPS.length - 1 && <button type="button" className="btn-soft" onClick={() => setStep(STEPS[at + 1])}>{t('mid.next', { s: t(`mid.${STEPS[at + 1]}` as never) })}<Icon name="next" size={16} /></button>}
        </div>}
        {started && <button type="button" className="btn-ghost text-sm" onClick={restart}><Icon name="renew" size={15} />{t('mid.restart')}</button>}
      </div>
      </div>
      <p className="text-xs text-muted lg:hidden">{t('c2.note')}</p>
    </Page>
  )
}

/** the sample only: fill every step with invented data in one press (owner, 6 Dec 2026) */
function SampleFill({ onFill }: { onFill: () => void }) {
  const { t } = useI18n()
  return (
    <section className="card space-y-2 border-dashed" aria-labelledby="sf-h">
      <h2 id="sf-h" className="text-sm font-semibold flex items-center gap-2"><Icon name="sim" size={16} className="text-primary" />{t('sf.h')}</h2>
      <p className="text-xs text-muted">{t('sf.d')}</p>
      <button type="button" className="btn-soft text-sm" onClick={onFill}><Icon name="sim" size={15} />{t('sf.go')}</button>
    </section>
  )
}

const flagVars = (f: ContractFinding, t: (k: never) => string) => Object.fromEntries(Object.entries(f.vars ?? {}).map(([k, v]) => [k, k === 'cur' ? t(`m.cur.${v}` as never) : typeof v === 'number' ? fmt(v) : v])) as never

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
function FillCard({ fill, priv, onFill, onPrivate, employer, fromPassport, extraOnly }: { fill: ContractFill; priv: PrivateFill; onFill: (p: Partial<ContractFill>, recheck?: boolean) => void
  onPrivate: (p: PrivateFill) => void; employer: boolean; fromPassport: { passport: string; birth: string } | null
  /** only the employer's own clauses (the blanks are typed inside the contract instead) */ extraOnly?: boolean }) {
  const { t } = useI18n()
  const extra = fill.extra ?? []
  const [drafts, setDrafts] = useState<string[]>(extra)
  useEffect(() => { setDrafts(fill.extra ?? []) }, [fill.extra])
  const commit = (list: string[]) => onFill({ extra: list.map((x) => x.slice(0, EXTRA_LEN)) }, true)
  if (extraOnly && !employer && drafts.length === 0) return null
  return (
    <section className="card space-y-4" aria-labelledby="cf-h">
      {!extraOnly && <>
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
      </>}
      <div className="space-y-2">
        {extraOnly ? <h2 id="cf-h" className="h2 flex items-center gap-2"><Icon name="plus" size={18} className="text-primary" />{t('cf.extra.h')}</h2> : <p className="text-sm font-semibold">{t('cf.extra.h')}</p>}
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
