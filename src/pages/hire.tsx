import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useI18n } from '../i18n'
import { NavLink, go, useSearchParam } from '../store'
import { useMatch } from '../matchData'
import { canPost, caseBlocksDelete, employerLevel, isCountry, localDay, memberActive, mustStayDomestic, postIssues, postQuota, type PostField, type PostInput, type Problem } from '../domain/match/logic'
import { guessLang } from '../domain/match/postText'
import { scheduleOf, stageAt, capStage } from '../domain/match/release'
import { holdByRules, precheck, type LawRule, type Precheck } from '../domain/match/precheck'
import { spamCheck } from '../domain/match/spam'
import { useAuth } from '../auth'
import { aiCheck } from '../ai/client'
import type { AiCheck, AiResponse } from '../ai/spec'
import { AiCheckResult } from './ask'
import { ThinkingOrb } from '../components/morph-orb'
import { useLite } from '../theme'
import { CURRENCIES, EDU, EMPLOYMENT, LANGS, LANG_LEVELS, MY_EMPLOYER, type Benefit, type Currency, type Edu, type Employment, type Industry, type LanguageSkill, type Post, type Skill } from '../domain/match/types'
import type { GeoCode } from '../geo'
import { GeoMap } from '../components/geomap'
import { Modal } from '../components/modal'
import { useConfirm } from '../components/confirm'
import { Icon } from '../components/icons'
import { MoneyInput } from '../components/money-input'
import { Clamp, Warn } from '../components/ui'
import { Empty, IndustrySelect, MAP_SIZE_FORM, MapLayout, NeedRole, Page, PanelTabs, PlaceFields, PostCard, QuotaBar, Req, SkillPicker, Steps, Toast, useFieldError, useGate, useNames, useRel } from './match'
import { VerifyOverview } from './dataMap'
import { VerifyCard } from './case'
import { LevelChip } from './seeker-verify'
import { EndlessEnd, useEndless, useFit } from '../components/pager'
import { postToInput } from '../domain/match/remote'
import { PlanGrid } from './member'
import { sampleFor } from '../domain/match/sampleFill'
import { Completeness, POST_STEPS, PostPreview, STEP_META, STEP_OF_FIELD, StepPart, StepRow, missingSteps, type PostStep, type PreviewData } from './postWizard'
import { PinPicker } from '../components/workplaceMap'
import { DatePick, ShiftChips, TimeSelect } from '../components/timeDate'
import { vaguePosition } from '../domain/match/positionCheck'
import { useMyBusiness } from '../profileStore'
import { usePinSaver, usePostPin } from '../postLocation'
import type { Point } from '../domain/mapLinks'
import { AREA_MAX, HOUSING, PAY_CYCLES, cleanExtras, hasExtras, hoursADay, type PostExtras } from '../domain/match/postExtras'

/**
 * Employer flow (owner, Oct 2026): place on the map → company and needs (4 groups) → "Check and post" → pre-check (the real AI when
 * signed in and switched on — scam/trafficking signs, labour law, missing details; otherwise the basic rules) →
 * "Post this job?" → "Your post is live" with [View the post] [Post another]. 3 free posts per weekly cycle (new or renewed); after
 * that the membership package window (10 per cycle; planned price shown struck through, free in the prototype — no payment).
 * Editing (owner, Oct 2026): "Edit" on one of my posts (or hire?edit=<id>) fills the same form; saving keeps the posting date.
 * High risk (owner, Oct 2026): when the AI rates a post high risk it is saved but held — hidden, marked "awaiting review" in my
 * posts — until an administrator releases it (SQL 0012). The basic rules hold a
 * post only when fake-job wording and unusually high pay come together (owner, 24 Nov 2026), even when the AI sees no problem.
 */
type Stage = null | 'check' | 'confirm' | 'done' | 'package' | 'joined'
const NO_EXTRAS: PostExtras = {}
const today = (now: number) => localDay(new Date(now).toISOString())
const plusDays = (now: number, d: number) => localDay(new Date(now + d * 86_400_000).toISOString())
/** which field each problem belongs to: [error group, control to focus] */
const FIELD: Partial<Record<Problem, [string, string]>> = {
  company: ['emp-company', 'emp-company'], position: ['emp-position', 'emp-position'], years: ['emp-years', 'emp-years'],
  details: ['emp-details', 'emp-details'], contact: ['emp-details', 'emp-details'], skills: ['emp-skills', 'emp-skills-0'],
  headcount: ['emp-headcount', 'emp-headcount'], belowHeld: ['emp-headcount', 'emp-headcount'], employment: ['emp-employment', 'emp-employment'], salary: ['emp-salary', 'emp-salary-min'],
  startDate: ['emp-start', 'emp-start'], languages: ['emp-langs', 'emp-langs-th'], education: ['emp-edu', 'emp-edu'],
}
/** the same by form field (a contact-like text is marked on the field where it was typed) */
const AT: Record<PostField, [string, string] | undefined> = {
  place: undefined, company: FIELD.company, position: FIELD.position, details: FIELD.details, industry: undefined, skills: FIELD.skills, minYears: FIELD.years,
  headcount: FIELD.headcount, employment: FIELD.employment, salary: FIELD.salary, startDate: FIELD.startDate, languages: FIELD.languages, education: FIELD.education, benefits: undefined,
  area: ['emp-area', 'emp-area'],
}

export function HirePage() {
  const { t, lang } = useI18n()
  const { status, online } = useAuth()
  const N = useNames()
  const { st, now, limitNow, pool, post, editPost, deletePost, renew } = useMatch()
  const { isAdmin } = useAuth()
  // owner's blueprint (24 Nov 2026): nothing verified yet → no posts (the database checks it too, SQL 0016); administrators add sample data
  const empLv = employerLevel(st.employerVerify)
  const [joinedUntil, setJoinedUntil] = useState<string | null>(null)
  const { until } = useRel()
  const editId = useSearchParam('edit')
  const [editing, setEditing] = useState<Post | null>(null)
  const [saving, setSaving] = useState(false)
  const [c, setC] = useState<GeoCode | null>(null), [p, setP] = useState<string | null>(null)
  const [form, setForm] = useState(false)
  const tabAsked = useSearchParam('tab') // the board's "waiting for you" chip opens my posts
  const [side, setSide] = useState<'new' | 'mine' | 'verify'>(tabAsked === 'mine' || tabAsked === 'verify' ? tabAsked : 'new')
  const fit = useFit()
  const [company, setCompany] = useState(st.myCompany), [position, setPosition] = useState('')
  const [industry, setIndustry] = useState<Industry>('manufacturing'), [skills, setSkills] = useState<Skill[]>([])
  const [years, setYears] = useState('0'), [details, setDetails] = useState('')
  const [headcount, setHeadcount] = useState('1'), [employment, setEmployment] = useState<Employment>('permanent')
  const [salMin, setSalMin] = useState(''), [salMax, setSalMax] = useState(''), [currency, setCurrency] = useState<Currency>('THB')
  const [start, setStart] = useState(''), [langs, setLangs] = useState<LanguageSkill[]>([]), [edu, setEdu] = useState<Edu>('none'), [benefits, setBenefits] = useState<Benefit[]>([])
  // owner, Oct 2026: keep the post in this country · only people who already have the right to work here
  const [domestic, setDomestic] = useState(false), [workRight, setWorkRight] = useState(false)
  // more about the job (owner, 28 Nov 2026): hours, housing and meals, contract, place and travel
  const [ex, setEx] = useState<PostExtras>({}), [hFrom, setHFrom] = useState(''), [hTo, setHTo] = useState('')
  const ux = (patch: Partial<PostExtras>) => setEx((x) => ({ ...x, ...patch }))
  // the exact workplace pin (owner, 28 Nov 2026; SQL 0027): seen only by matched workers; an edited post loads its pin once
  const [pin, setPin] = useState<Point | null>(null)
  // the form one step at a time (owner, 29 Nov 2026)
  const [stepK, setStepK] = useState<PostStep>('job')
  const [visited, setVisited] = useState<Set<PostStep>>(() => new Set<PostStep>(['job']))
  const [stepErr, setStepErr] = useState(false)
  // owner, 29 Nov 2026 ("pull the profile into the post, so employers post more easily"): start from one of my earlier posts, and
  // the company's profile gives the type of business and its introduction
  const [copyId, setCopyId] = useState('')
  const [biz] = useMyBusiness()
  useEffect(() => { if (!editing && biz.industry) setIndustry((x) => (x === 'manufacturing' ? biz.industry as Industry : x)) }, [biz.industry, editing])
  const editPin = usePostPin(editing?.id ?? null)
  const pinLoaded = useRef<string | null>(null)
  useEffect(() => { if (editing && editPin.pin && pinLoaded.current !== editing.id) { pinLoaded.current = editing.id; setPin(editPin.pin) } }, [editing, editPin.pin])
  const savePin = usePinSaver()
  const deletedAsked = useSearchParam('deleted') === '1' // the post page deleted a post and came back here
  const [msg, setMsg] = useState<{ tone: 'info' | 'danger'; text: string } | null>(() => (deletedAsked ? { tone: 'info', text: t('m.post.deleted') } : null))
  useEffect(() => { if (deletedAsked) go('hire?tab=mine', { replace: true }) }, [deletedAsked])
  const [stage, setStage] = useState<Stage>(null)
  const [check, setCheck] = useState<Precheck | null>(null)
  // the AI check (null = not asked; 'busy' = waiting); a high-risk result holds the post for an administrator (owner, Oct 2026)
  const [aiRes, setAiRes] = useState<AiResponse<AiCheck> | 'busy' | null>(null)
  const aiRun = useRef(0)
  const lite = useLite()
  const [shown, setShown] = useState(false) // the orb has turned green: show the result
  const [pending, setPending] = useState<PostInput | null>(null)
  const [posted, setPosted] = useState<Post | null>(null)
  const fe = useFieldError()
  const [ask, askDialog] = useConfirm()
  const [deleting, setDeleting] = useState<string | null>(null), [renewing, setRenewing] = useState<string | null>(null)
  const gate = useGate('hire')
  const startEdit = (x: Post) => {
    setSide('new')
    const i = postToInput(x)
    setEditing(x); setC(i.place.country); setP(i.place.province); setCompany(i.company); setPosition(i.position); setIndustry(i.industry); setSkills(i.skills)
    setYears(String(i.minYears)); setDetails(i.details); setHeadcount(String(i.headcount)); setEmployment(i.employment)
    setSalMin(i.salary ? String(i.salary.min) : ''); setSalMax(i.salary ? String(i.salary.max) : ''); setCurrency(i.salary?.currency ?? 'THB')
    setStart(i.startDate); setLangs(i.languages); setEdu(i.education); setBenefits(i.benefits); setDomestic(!!i.domesticOnly); setWorkRight(!!i.workRight); setEx(i.extras ?? {}); setHFrom(i.extras?.hours?.from ?? ''); setHTo(i.extras?.hours?.to ?? ''); setForm(true); setMsg(null); fe.clear(); setStepK('job'); setVisited(new Set<PostStep>(POST_STEPS)); setStepErr(false)
    window.scrollTo(0, 0); focusHead.current = true
  }
  // move focus to the form heading after the edit form has rendered
  const focusHead = useRef(false)
  useEffect(() => { if (focusHead.current) { focusHead.current = false; document.getElementById('e2h')?.focus() } })
  // the company name arrives with the account data: fill it in once, unless the employer already typed something
  useEffect(() => { if (!company && st.myCompany && !editing) setCompany(st.myCompany) }, [st.myCompany]) // eslint-disable-line react-hooks/exhaustive-deps
  // opened as hire?edit=<id> (from the post page): start editing once that post has loaded
  const editOpened = useRef(false)
  useEffect(() => {
    if (editOpened.current || !editId) return
    const x = st.posts.find((q) => q.id === editId && q.employerId === MY_EMPLOYER); if (!x) return
    editOpened.current = true; startEdit(x)
  })
  // one pin per province with how many of my posts are there (owner, 29 Nov 2026: 563 posts meant 563 pins, redrawn on every
  // frame of the map's zoom and on every tab switch — slow on a phone), and callbacks that stay the same between renders
  const minePins = useMemo(() => {
    const by = new Map<string, { country: 'TH' | 'CN'; province: string; n: number }>()
    for (const x of st.posts) if (x.employerId === MY_EMPLOYER) { const k = `${x.country}|${x.province}`; const e = by.get(k); if (e) e.n++; else by.set(k, { country: x.country, province: x.province, n: 1 }) }
    return [...by.values()].map((e) => ({ country: e.country, province: e.province, label: `${N.place(e.country, e.province)} · ${t('pv.jobs.n', { n: e.n })}`, tone: 'post' as const }))
  }, [st.posts]) // eslint-disable-line react-hooks/exhaustive-deps
  // my posts that are still live, 20 at a time as the list is scrolled (owner, 29 Nov 2026: 563 posts were all drawn at once —
  // 3.4 s to open the tab and 0.4 s on every switch, much slower on a phone)
  const myLive = useMemo(() => st.posts.filter((x) => x.employerId === MY_EMPLOYER).flatMap((x) => { const sc = scheduleOf(x, pool, now), stage = capStage(stageAt(sc, now), x); return stage === 'expired' ? [] : [{ x, sc, stage }] }), [st.posts, pool, now])
  const myPaged = useEndless(myLive, 20, null, side)
  const pickCountry = useCallback((x: GeoCode) => { setC(x); setP(null); setForm(false) }, [])
  const pickProvince = useCallback((x: string | null) => { setP(x); setForm(false) }, [])
  if (gate) return <Page title={t('m.emp.title')}>{gate}</Page>
  if (st.role !== 'employer') return <Page title={t('m.emp.title')}><NeedRole role="employer" /></Page>
  const mine = st.posts.filter((x) => x.employerId === MY_EMPLOYER)
  const q = postQuota(st, limitNow), used = q.used, limit = q.limit
  const clear = (k: string) => fe.clearOne(k)
  const showProblem = (pr: Problem) => { const f = FIELD[pr]; if (f) { goStep(STEP_OF_FIELD[f[0]] ?? 'job'); requestAnimationFrame(() => fe.set(f[0], f[1], N.problem(pr))) } else setMsg({ tone: 'danger', text: N.problem(pr) }) }

  // nothing new → not sent (works before SQL 0024); an edited post that had details and now has none clears them
  const extrasOrClear = (e: PostExtras) => (hasExtras(e) ? e : hasExtras(editing?.extras) ? null : undefined)
  const input = (): PostInput | null => {
    if (!isCountry(c) || !p) return null
    const hasSalary = salMin.trim() !== '' || salMax.trim() !== ''
    return { place: { country: c, province: p }, company: company.trim(), position: position.trim(), industry, skills, minYears: Number(years), details: details.trim(),
      headcount: Number(headcount), employment, salary: hasSalary ? { min: Number(salMin), max: Number(salMax), currency } : null, startDate: start, languages: langs, education: edu, benefits, domesticOnly: domestic, workRight,
      extras: extrasOrClear(cleanExtras({ ...ex, ...(hFrom && hTo ? { hours: { from: hFrom, to: hTo } } : { hours: undefined }), ...(benefits.includes('housing') ? {} : { housing: undefined, room: undefined }), ...(benefits.includes('meals') ? {} : { meals: undefined }) })) }
  }
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setMsg(null); fe.clear()
    if (stepK !== 'review') { next(); return }
    if (missing.length) { goStep(missing[0]); setStepErr(true); return }
    const i = input(); if (!i) { setMsg({ tone: 'danger', text: N.problem('place') }); return }
    if (!editing && !canPost(st, limitNow)) { setStage('package'); return }
    // editing without changing the start date: it is checked against the posting day, so a post whose start has passed can still be fixed
    const at = editing && editing.startDate && i.startDate === editing.startDate ? editing.createdAt : new Date(now).toISOString()
    // QA, Oct 2026: every field problem at once, under its field (it used to take one try per problem); focus goes to the first
    const issues = postIssues(i, at)
    if (issues.length) {
      const marked = issues.flatMap((x) => { const f = AT[x.field]; return f ? [{ key: f[0], focus: f[1], text: N.problem(x.problem) }] : [] })
      const other = issues.find((x) => !AT[x.field])
      if (marked[0]) goStep(STEP_OF_FIELD[marked[0].key] ?? 'job')
      requestAnimationFrame(() => fe.setMany(marked))
      setMsg(other ? { tone: 'danger', text: N.problem(other.problem) } : { tone: 'danger', text: t('m.err.fields', { n: new Set(marked.map((x) => x.key)).size }) })
      return
    }
    // anti-spam (v2, owner Nov 2026): copies, too many posts a day and scam-compound work stop the post; lures are a warning
    const sp = spamCheck(i, at, st.posts.filter((x) => x.employerId === MY_EMPLOYER), st.posts.filter((x) => x.employerId !== MY_EMPLOYER && !x.hidden), editing?.id)
    const r0 = precheck(i, at)
    const r = { ...r0, errors: [...r0.errors, ...sp.errors], warnings: sp.lure ? [...r0.warnings, 'lure' as const] : r0.warnings, laws: sp.errors.length ? [] : r0.laws }
    setPending(i); setCheck(r); setAiRes(null); setShown(false)
    // rule errors (e.g. a phone number in the details) must be fixed first; otherwise the AI reads the post when it can
    // local development only (?orbdemo): try the AI check without an account or an AI key — not in the built site
    const demo = import.meta.env.DEV && new URLSearchParams(location.search).has('orbdemo')
    if (!r.errors.length && ((status === 'signedIn' && online !== false) || demo)) {
      const run = ++aiRun.current
      setAiRes('busy'); setStage('check')
      const res: AiResponse<AiCheck> = demo ? await new Promise((ok) => setTimeout(() => ok({ ok: true, left: 18, result: { verdict: 'review', summary: 'ประกาศนี้ยังขาดข้อมูลบางส่วน', flags: [{ category: 'missing_info', severity: 'low', quote: '', explanation: 'ยังไม่ระบุเวลาทำงานและประเภทสัญญาจ้าง', suggestion: 'เพิ่มเวลาทำงานต่อวันและวันหยุด', lawIds: [] }] } }), 6000)) : await aiCheck(i, lang)
      if (run === aiRun.current) setAiRes(res)
      return
    }
    setStage(r.errors.length || r.warnings.length || r.laws.length ? 'check' : 'confirm')
  }
  const closeCheck = () => { aiRun.current++; setStage(null); if (check?.errors[0]) showProblem(check.errors[0]) }
  const aiOk = aiRes && aiRes !== 'busy' && aiRes.ok && shown ? aiRes : null
  const orbOn = aiRes === 'busy' || (aiRes !== null && aiRes.ok && !shown) // still reading, or turning green
  const ruleHeld = !!check && holdByRules(check) // fake-job wording and unusually high pay together
  const held = aiOk?.result.verdict === 'high_risk' || (ruleHeld && !orbOn)
  // what is saved: the AI's translations (or none — an edit without them clears the old ones) and the in-country rule
  const finalInput = (i: PostInput): PostInput => {
    const ai = aiOk?.result
    return { ...i, domesticOnly: !!i.domesticOnly || !!ai?.closedToForeigners || mustStayDomestic(i),
      translations: ai?.translations ? { ...ai.translations, src: guessLang(`${i.position} ${i.details}`) } : {}, ...(held ? { held: true } : {}) }
  }
  const confirm = async () => {
    if (!pending || saving) return
    setSaving(true)
    const out = finalInput(pending)
    const r = editing ? await editPost(editing.id, out) : await post(out)
    setSaving(false)
    if (r.ok) {
      // the pin goes with the post (new id when posting); a removed pin is deleted
      if (pin || editPin.pin) { const pr = await savePin(r.value.id, pin); if (pr) setMsg({ tone: 'danger', text: t(pr === 'dbOld' ? 'mp.dbOld' : 'mp.saveFail') }) }
      setPosted(r.value); setStage('done'); return
    }
    if (r.problem === 'quota') { setStage('package'); return }
    setStage(null); showProblem(r.problem)
  }
  const another = () => {
    setStage(null); setPosted(null); setPending(null); setCheck(null); setAiRes(null); setEditing(null)
    setPosition(''); setSkills([]); setDetails(''); setYears('0'); setHeadcount('1'); setEmployment('permanent'); setSalMin(''); setSalMax(''); setStart(''); setLangs([]); setEdu('none'); setBenefits([]); setDomestic(false); setWorkRight(false); setEx(NO_EXTRAS); setHFrom(''); setHTo(''); setPin(null); pinLoaded.current = null; setStepK('job'); setVisited(new Set<PostStep>(['job'])); setStepErr(false)
    setForm(false); setC(null); setP(null)
    if (editId) go('hire', { replace: true })
    // the form unmounts, so keyboard focus would fall back to the page: put it on the country field to start the next post
    requestAnimationFrame(() => document.getElementById('emp-prov-c')?.focus())
  }
  const remove = async (x: Post) => {
    if (caseBlocksDelete(st, x.id)) { setMsg({ tone: 'danger', text: N.problem('caseStarted') }); return }
    if (!(await ask(t('m.post.delete.confirm'), { yes: t('m.post.delete'), danger: true }))) return
    setDeleting(x.id)
    const ok = await deletePost(x.id)
    setDeleting(null)
    if (ok && editing?.id === x.id) another()
    setMsg(ok ? { tone: 'info', text: t('m.post.deleted') } : { tone: 'danger', text: t('m.post.delete.fail') })
  }
  const renewIt = async (x: Post) => {
    if (!(await ask(t('m.em.renew.confirm'), { yes: t('m.em.renew') }))) return
    setRenewing(x.id)
    const r = await renew(x.id)
    setRenewing(null)
    if (r.ok) setMsg({ tone: 'info', text: t('m.em.renewed') })
    else if (r.problem === 'quota') setStage('package')
    else setMsg({ tone: 'danger', text: N.problem(r.problem) })
  }
  const copyFrom = (x: Post) => {
    const i = postToInput(x), samePlace = i.place.country === c && i.place.province === p
    setCompany(i.company); setPosition(i.position); setIndustry(i.industry); setSkills(i.skills); setYears(String(i.minYears)); setDetails(i.details)
    setHeadcount(String(i.headcount)); setEmployment(i.employment); setSalMin(i.salary ? String(i.salary.min) : ''); setSalMax(i.salary ? String(i.salary.max) : ''); setCurrency(i.salary?.currency ?? 'THB')
    setStart(''); setLangs(i.languages); setEdu(i.education); setBenefits(i.benefits); setDomestic(!!i.domesticOnly); setWorkRight(!!i.workRight)
    const e = i.extras ?? {}; setEx(samePlace ? e : { ...e, area: undefined }); setHFrom(e.hours?.from ?? ''); setHTo(e.hours?.to ?? '')
    fe.clear(); setVisited(new Set<PostStep>(POST_STEPS)); setStepErr(false); setMsg({ tone: 'info', text: t('cp.done') })
  }
  const toggleLang = (l: LanguageSkill['lang']) => { setLangs((xs) => (xs.some((x) => x.lang === l) ? xs.filter((x) => x.lang !== l) : [...xs, { lang: l, level: 'conversational' }])); clear('emp-langs') }
  const setLevel = (l: LanguageSkill['lang'], level: LanguageSkill['level']) => setLangs((xs) => xs.map((x) => (x.lang === l ? { ...x, level } : x)))
  // sample answers, one step at a time (owner, 1 Dec 2026: "many leave before filling it in; not everything at once — people
  // should still look inside"): only the open step is filled; the person still goes through each step and posts by hand
  const sample = (k: PostStep) => {
    if (k === 'review') return
    const o = sampleFor(k, { position, company, country: c === 'TH' || c === 'CN' ? c : null })
    if (o.company !== undefined) setCompany(o.company)
    if (o.position !== undefined) setPosition(o.position)
    if (o.industry) setIndustry(o.industry)
    if (o.headcount) setHeadcount(o.headcount)
    if (o.employment) setEmployment(o.employment)
    if (o.years) setYears(o.years)
    if (o.skills) setSkills(o.skills)
    if (o.langs) setLangs(o.langs)
    if (o.edu) setEdu(o.edu)
    if (o.salMin) setSalMin(o.salMin)
    if (o.salMax) setSalMax(o.salMax)
    if (o.currency) setCurrency(o.currency)
    if (o.hFrom) setHFrom(o.hFrom)
    if (o.hTo) setHTo(o.hTo)
    if (o.benefitsAdd?.length) setBenefits((xs) => [...new Set([...xs, ...o.benefitsAdd!])])
    if (o.extras) ux(o.extras)
    if (o.startPlusDays) setStart(plusDays(now, o.startPlusDays))
    if (o.details !== undefined) setDetails(o.details)
    fe.clear(); setStepErr(false); setMsg({ tone: 'info', text: t('sf.done') })
  }
  const toggleBenefit = (b: Benefit) => setBenefits((xs) => (xs.includes(b) ? xs.filter((x) => x !== b) : [...xs, b]))
  const perDay = hFrom && hTo && hFrom !== hTo ? hoursADay({ from: hFrom, to: hTo }) : null
  // the same start and end time, or under an hour, is not a working day (user feedback, 5 Dec 2026: it passed the check)
  const hoursBad = !!hFrom && !!hTo && (hFrom === hTo || (perDay !== null && perDay < 1))
  // what each step still needs (pay and working hours are required since 29 Nov 2026), and moving between steps
  const vague = vaguePosition(position)
  const need: Partial<Record<PostStep, boolean>> = {
    job: company.trim().length < 2 || position.trim().length < 2 || vague || !(Number(headcount) >= 1), skills: skills.length === 0, lang: langs.length === 0,
    pay: salMin.trim() === '' || salMax.trim() === '', hours: !hFrom || !hTo || !ex.days || hoursBad, contract: !start,
  }
  const missing = missingSteps(need)
  const stepI = POST_STEPS.indexOf(stepK)
  const goStep = (k: PostStep) => {
    setStepK(k); setStepErr(false); setVisited((v) => new Set<PostStep>([...v, stepK, k]))
    requestAnimationFrame(() => document.getElementById('e2h')?.scrollIntoView({ block: 'start', behavior: 'smooth' }))
  }
  const next = () => { if (need[stepK]) { setStepErr(true); setVisited((v) => new Set<PostStep>([...v, stepK])); return } goStep(POST_STEPS[stepI + 1]) }
  const money = (v: string) => (v.trim() === '' ? '…' : Number(v).toLocaleString('en-US'))
  const preview: PreviewData = {
    position: position.trim(), company: company.trim(), place: c && p ? N.place(c, p) : '—',
    pay: salMin || salMax ? `${money(salMin)}–${money(salMax)} ${t(`m.cur.${currency}` as never)}${t('m.perMonth')}` : null,
    hours: hFrom && hTo ? `${hFrom}–${hTo}` : null, days: ex.days ? t('pf.days.n', { n: ex.days }) : null,
    start: start ? N.day(start) : null, langs: langs.map((l) => N.lang(l.lang)),
    chips: [...benefits.map((b) => N.benefit(b)), ...(ex.contract !== undefined ? [ex.contract === 0 ? t('pf.contract.open') : t('pf.contract.m', { n: ex.contract })] : [])],
    people: `${t('pf.people', { n: headcount || '1' })} · ${N.employment(employment)}`,
  }
  const lockedHome = isCountry(c) && mustStayDomestic({ place: { country: c, province: p ?? '' }, position, details })

  return (
    <Page title={t('m.emp.title')} fit>
      <MapLayout hideMap={form && fit && side === 'new'} map={<>
        <GeoMap className={MAP_SIZE_FORM} label={t('m.mapLabel')} country={c} province={p} pins={minePins} onPickCountry={pickCountry} onPickProvince={pickProvince} />
        <p className="text-xs text-muted">{t('m.mapHint')}</p></>}>
      {st.suspended && <Warn tone="danger">{t('m.rpt.suspended')}</Warn>}
      <PanelTabs label={t('m.emp.title')} value={side} onChange={setSide} tabs={[{ k: 'new', text: t(editing ? 'm.edit.title' : 'm.emp.tab.new') }, { k: 'mine', text: t('m.posts'), n: mine.length }, { k: 'verify', text: t('m.vf.title') }]} />
      <Toast msg={msg} />
      {side === 'new' && !editing && empLv === 'none' && !isAdmin && <div className="space-y-3"><Warn tone="info"><Clamp>{t('vl.need.emp')}</Clamp></Warn><VerifyCard /></div>}
      {side === 'new' && (editing || empLv !== 'none' || isAdmin) && (<>
      {/* the form has its own row of steps (29 Nov 2026): this row shows only while the place is being chosen */}
      {!form && <Steps items={[t('m.emp.s1'), t('m.emp.s2')]} at={0} />}
      {!form ? (
        <section className="card space-y-3" aria-labelledby="e1h">
          <h2 id="e1h" className="h2">{t('m.emp.s1')}</h2>
          <PlaceFields idp="emp-prov" fe={fe} country={c} province={p} onCountry={(x) => { setC(x); setP(null) }} onProvince={setP} />
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn-primary" disabled={!isCountry(c) || !p} onClick={() => { setForm(true); setMsg(null); focusHead.current = true }}><Icon name="posts" size={16} />{t('m.emp.fill')}</button>
            {/* a sample place too (owner, 1 Dec 2026) */}
            <button type="button" className="pw-sample" onClick={() => { const list = N.provList('TH'); setC('TH'); setP(list[Math.floor(Math.random() * list.length)] ?? null) }}><Icon name="wand" size={15} /><span>{t('sf.go')}</span></button>
          </div>
        </section>
      ) : (
        <form className="card space-y-4 fit:!py-4" onSubmit={submit} aria-labelledby="e2h" noValidate autoComplete="off">
          {/* owner, 19 Oct 2026: autoComplete off — no list of what was typed in earlier posts under the fields (form history) */}
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 id="e2h" tabIndex={-1} className="h2 outline-none">{t(editing ? 'm.edit.title' : 'm.emp.s2')}</h2><p className="text-sm text-muted">{c && p && N.place(c, p)} <button type="button" className="underline text-primary min-h-[24px]" onClick={() => { setForm(false); requestAnimationFrame(() => document.getElementById('emp-prov')?.focus()) }}>{t('m.edit')}</button></p></div>

          {/* owner, 29 Nov 2026 ("everything is piled on one side, and people skip the job details — they fill in the company and the
              position, scroll down and post"): one step at a time, Next waits for the required fields; beside it what job seekers will
              see and how complete the post is. Pay and working hours are required now. */}
          <StepRow at={stepK} need={need} visited={visited} onGo={goStep} />
          <div className="grid lg:grid-cols-[minmax(0,1fr)_20rem] gap-4 items-start">
            <div className="space-y-4 min-w-0">
          {stepK === 'job' && <StepPart k="job" onSample={() => sample('job')}>
            {!editing && mine.length > 0 && (
              <div className="rounded-xl border border-dashed border-primary/50 bg-primary/5 p-3 flex flex-wrap items-end gap-2">
                <label className="flex-1 min-w-[14rem] space-y-1"><span className="label flex items-center gap-1.5"><Icon name="renew" size={15} />{t('cp.h')}</span>
                  <select id="emp-copy" className="input" value={copyId} onChange={(e) => setCopyId(e.target.value)}><option value="">{t('cp.pick')}</option>
                    {[...mine].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 50).map((x) => <option key={x.id} value={x.id}>{x.position} · {N.place(x.country, x.province)} · {N.day(localDay(x.createdAt))}</option>)}</select></label>
                <button type="button" className="btn-soft" disabled={!copyId} onClick={() => { const x = mine.find((y) => y.id === copyId); if (x) copyFrom(x) }}><Icon name="check" size={15} />{t('cp.go')}</button>
                <p className="basis-full text-xs text-muted">{t('cp.d')}</p>
              </div>)}
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
              <div><label className="block"><span className="label">{t('m.emp.company')}<Req /></span><input id="emp-company" className="input" maxLength={80} aria-required="true" aria-invalid={fe.invalid('emp-company')} aria-describedby={fe.describe('emp-company', 'emp-company-hint')} value={company} onChange={(e) => { setCompany(e.target.value); clear('emp-company') }} /></label>
                <span id="emp-company-hint" className="block text-xs text-muted mt-1">{t('m.hint.company')}</span>{fe.msg('emp-company')}</div>
              <IndustrySelect value={industry} onChange={setIndustry} label={t('jb.field.industry')} />
              <div><label className="block"><span className="label">{t('m.emp.position')}<Req /></span><input id="emp-position" className="input" maxLength={80} aria-required="true" aria-invalid={fe.invalid('emp-position')} aria-describedby={fe.describe('emp-position', 'emp-position-hint')} value={position} onChange={(e) => { setPosition(e.target.value); clear('emp-position') }} /></label>
                <span id="emp-position-hint" className="block text-xs text-muted mt-1">{t('m.hint.position')}</span>{fe.msg('emp-position')}
                {/* owner, 29 Nov 2026: a "position" such as "ไม่บอก" (not telling) is caught before the next step */}
                {vague && <p className="text-sm text-danger-fg mt-1 flex items-start gap-1.5" role="alert"><Icon name="warn" size={14} className="mt-0.5 shrink-0" />{t('pw.vague')}</p>}</div>
              <div><label className="block"><span className="label">{t('m.f.headcount')}<Req /></span><input id="emp-headcount" className="input" type="number" min={1} max={99} step={1} aria-required="true" aria-invalid={fe.invalid('emp-headcount')} aria-describedby={fe.describe('emp-headcount')} value={headcount} onChange={(e) => { setHeadcount(e.target.value); clear('emp-headcount') }} /></label>{fe.msg('emp-headcount')}</div>
              <div><label className="block"><span className="label">{t('m.f.employment')}<Req /></span><select id="emp-employment" className="input" value={employment} onChange={(e) => setEmployment(e.target.value as Employment)}>{EMPLOYMENT.map((x) => <option key={x} value={x}>{N.employment(x)}</option>)}</select></label>{fe.msg('emp-employment')}</div>
              <div><label className="block"><span className="label">{t('m.emp.years')}</span><input id="emp-years" className="input" type="number" min={0} max={40} step={1} aria-invalid={fe.invalid('emp-years')} aria-describedby={fe.describe('emp-years')} value={years} onChange={(e) => { setYears(e.target.value); clear('emp-years') }} /></label>{fe.msg('emp-years')}</div>
            </div>
          </StepPart>}
          {stepK === 'skills' && <StepPart k="skills" onSample={() => sample('skills')}>
            <SkillPicker idp="emp-skills" fe={fe} skills={skills} onChange={(x) => { setSkills(x); clear('emp-skills') }} />
          </StepPart>}
          {stepK === 'lang' && <StepPart k="lang" onSample={() => sample('lang')}>
            <fieldset aria-describedby={fe.describe('emp-langs', 'emp-langs-hint')}><legend className="label">{t('m.f.languages')}<Req /></legend>
              <div className="grid sm:grid-cols-3 gap-2 items-start">{LANGS.map((l) => { const on = langs.find((x) => x.lang === l); return (
                <div key={l} className="space-y-1.5">
                  <label className="chip-check chip-auto"><input id={`emp-langs-${l}`} type="checkbox" className="sr-only" aria-invalid={fe.invalid('emp-langs')} aria-describedby={l === LANGS[0] ? fe.describe('emp-langs', 'emp-langs-hint') : undefined} checked={!!on} onChange={() => toggleLang(l)} /><span className="chip-box" aria-hidden><Icon name="check" size={14} /></span>{N.lang(l)}</label>
                  {on && <label className="block"><span className="block text-xs text-muted mb-1">{t('m.f.level')}</span><select className="input" aria-label={`${N.lang(l)} — ${t('m.f.level')}`} value={on.level} onChange={(e) => setLevel(l, e.target.value as LanguageSkill['level'])}>{LANG_LEVELS.map((x) => <option key={x} value={x}>{N.level(x)}</option>)}</select></label>}
                </div>) })}</div>
              <span id="emp-langs-hint" className="block text-xs text-muted mt-1">{t('m.f.languagesHint')}</span>{fe.msg('emp-langs')}
            </fieldset>
            <label className="block"><span className="label">{t('m.f.education')} <span className="font-normal text-muted">({t('m.opt')})</span></span><select id="emp-edu" className="input" value={edu} onChange={(e) => setEdu(e.target.value as Edu)}>{EDU.map((x) => <option key={x} value={x}>{N.edu(x)}</option>)}</select></label>
          </StepPart>}
          {stepK === 'pay' && <StepPart k="pay" onSample={() => sample('pay')}>
            <fieldset aria-describedby={fe.describe('emp-salary', 'emp-salary-hint')}><legend className="label">{t('m.f.salary')}<Req /></legend>
              <div className="grid grid-cols-[1fr_1fr_auto] gap-2 items-center">
                <MoneyInput id="emp-salary-min" className="input" aria-label={t('m.f.salaryMin')} placeholder={t('m.f.salaryMin')} aria-invalid={fe.invalid('emp-salary')} aria-describedby={fe.describe('emp-salary', 'emp-salary-hint')} value={salMin} onValue={(v) => { setSalMin(v); clear('emp-salary') }} />
                <MoneyInput className="input" aria-label={t('m.f.salaryMax')} placeholder={t('m.f.salaryMax')} aria-invalid={fe.invalid('emp-salary')} aria-describedby={fe.describe('emp-salary', 'emp-salary-hint')} value={salMax} onValue={(v) => { setSalMax(v); clear('emp-salary') }} />
                <select className="input !w-auto" aria-label={t('m.f.currency')} value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>{CURRENCIES.map((x) => <option key={x} value={x}>{t(`m.cur.${x}` as never)}</option>)}</select>
              </div>
              <span id="emp-salary-hint" className="block text-xs text-muted mt-1">{t('m.f.salaryHint')}</span>{fe.msg('emp-salary')}
            </fieldset>
            <div className="grid lg:grid-cols-2 gap-3 items-start">
            <label className="block"><span className="label">{t('pf.pay')}</span><select className="input" value={ex.pay ?? ''} onChange={(e) => ux({ pay: (e.target.value || undefined) as PostExtras['pay'] })}><option value="">{t('pf.notSaid')}</option>{PAY_CYCLES.map((x) => <option key={x} value={x}>{t(`pf.pay.${x}` as never)}</option>)}</select></label>
            <fieldset><legend className="label">{t('m.f.benefits')}</legend>
              <div className="grid grid-cols-2 auto-rows-fr gap-2">{(['insurance', 'workDocs'] as const).map((b) => (
                <label key={b} className="chip-check"><input type="checkbox" className="sr-only" checked={benefits.includes(b)} onChange={() => toggleBenefit(b)} /><span className="chip-box" aria-hidden><Icon name="check" size={14} /></span>{N.benefit(b)}</label>))}</div>
            </fieldset>
            </div>
          </StepPart>}
          {stepK === 'hours' && <StepPart k="hours" onSample={() => sample('hours')}>
            {/* owner, 29 Nov 2026: 24-hour times (no am/pm), the usual shifts one tap away */}
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
              <label className="block"><span className="label">{t('pf.h.from')}<Req /></span><TimeSelect id="emp-hours" label={t('pf.h.from')} value={hFrom} onChange={setHFrom} /></label>
              <label className="block"><span className="label">{t('pf.h.to')}<Req /></span><TimeSelect label={t('pf.h.to')} value={hTo} onChange={setHTo} /></label>
              <label className="block"><span className="label">{t('pf.days')}<Req /></span><select className="input" value={ex.days ?? ''} onChange={(e) => ux({ days: e.target.value ? Number(e.target.value) : undefined })}><option value="">{t('pf.notSaid')}</option>{[5, 6, 7, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{t('pf.days.n', { n })}</option>)}</select></label>
              <label className="block"><span className="label">{t('pf.ot')}</span><select className="input" value={ex.ot ?? ''} onChange={(e) => ux({ ot: (e.target.value || undefined) as PostExtras['ot'] })}><option value="">{t('pf.notSaid')}</option><option value="paid">{t('pf.ot.paid')}</option><option value="none">{t('pf.ot.none')}</option></select></label>
            </div>
            <ShiftChips from={hFrom} to={hTo} onPick={(a, b) => { setHFrom(a); setHTo(b) }} />
            {hoursBad && <p role="alert" className="text-sm text-danger-fg font-medium">{t(hFrom === hTo ? 'pf.h.same' : 'pf.h.short')}</p>}
            {perDay !== null && !hoursBad && <p className="text-sm text-muted">{t('pf.h.perDay', { h: perDay })}</p>}
            {perDay !== null && !hoursBad && perDay < 4 && <Warn tone="info">{t('pf.h.few')}</Warn>}
            {perDay !== null && perDay > 9 && <Warn tone="info">{t('pf.h.long')}</Warn>}
            {ex.days === 7 && <Warn>{t('pf.days.seven')}</Warn>}
            {ex.days === 1 && <Warn tone="info">{t('pf.days.one')}</Warn>}
            <h4 className="font-semibold text-sm border-t border-line pt-3 flex items-center gap-1.5"><Icon name="home" size={15} />{t('pf.g.live')} <span className="fold-req">{t('pw.optional')}</span></h4>
            <div className="grid lg:grid-cols-2 gap-3 items-start"><div className="space-y-2">
            <label className="chip-check chip-auto"><input type="checkbox" className="sr-only" checked={benefits.includes('housing')} onChange={() => toggleBenefit('housing')} /><span className="chip-box" aria-hidden><Icon name="check" size={14} /></span>{t('pf.housing')}</label>
            {benefits.includes('housing') && (
              <div className="grid sm:grid-cols-2 gap-3 pl-2 border-l-2 border-primary/40">
                <label className="block"><span className="label">{t('pf.housing')}</span><select className="input" value={ex.housing ?? ''} onChange={(e) => ux({ housing: (e.target.value || undefined) as PostExtras['housing'] })}><option value="">{t('pf.notSaid')}</option>{HOUSING.map((x) => <option key={x} value={x}>{t(`pf.housing.${x}` as never)}</option>)}</select></label>
                <label className="block"><span className="label">{t('pf.room')}</span><select className="input" value={ex.room ?? ''} onChange={(e) => ux({ room: e.target.value ? Number(e.target.value) : undefined })}><option value="">{t('pf.notSaid')}</option>{[1, 2, 3, 4, 6, 8, 10, 12].map((n) => <option key={n} value={n}>{t('pf.people', { n })}</option>)}</select></label>
              </div>)}
            </div><div className="space-y-2">
            <label className="chip-check chip-auto"><input type="checkbox" className="sr-only" checked={benefits.includes('meals')} onChange={() => toggleBenefit('meals')} /><span className="chip-box" aria-hidden><Icon name="check" size={14} /></span>{t('pf.meals')}</label>
            {benefits.includes('meals') && (
              <div className="pl-2 border-l-2 border-primary/40">
                <label className="block"><span className="label">{t('pf.meals')}</span><select className="input" value={ex.meals ?? ''} onChange={(e) => ux({ meals: e.target.value ? Number(e.target.value) : undefined })}><option value="">{t('pf.notSaid')}</option>{[1, 2, 3].map((n) => <option key={n} value={n}>{t('pf.meals.n', { n })}</option>)}</select></label>
              </div>)}
            </div></div>
          </StepPart>}
          {stepK === 'contract' && <StepPart k="contract" onSample={() => sample('contract')}>
            {/* owner, 29 Nov 2026: day · month by name · year (B.E. in Thai) and quick picks, instead of the browser's mm/dd/yyyy box */}
            <div className="grid lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-3 items-start">
            <div><span className="label" id="emp-start-l">{t('m.f.start')}<Req /></span><DatePick id="emp-start" now={now} min={editing?.startDate && editing.startDate < today(now) ? editing.startDate : today(now)} max={plusDays(now, 730)} invalid={fe.invalid('emp-start')} describedBy={fe.describe('emp-start')} value={start} onChange={(v) => { setStart(v); clear('emp-start') }} />{fe.msg('emp-start')}</div>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block"><span className="label">{t('pf.contract')}</span><select className="input" value={ex.contract ?? ''} onChange={(e) => ux({ contract: e.target.value === '' ? undefined : Number(e.target.value) })}><option value="">{t('pf.notSaid')}</option><option value="0">{t('pf.contract.open')}</option>{[3, 6, 12, 24, 36].map((n) => <option key={n} value={n}>{t('pf.contract.m', { n })}</option>)}</select></label>
              <label className="block"><span className="label">{t('pf.probation')}</span><select className="input" value={ex.probation ?? ''} onChange={(e) => ux({ probation: e.target.value === '' ? undefined : Number(e.target.value) })}><option value="">{t('pf.notSaid')}</option><option value="0">{t('pf.probation.none')}</option>{[1, 2, 3, 4, 6].map((n) => <option key={n} value={n}>{t('pf.contract.m', { n })}</option>)}</select></label>
            </div>
            </div>
          </StepPart>}
          {stepK === 'place' && <StepPart k="place" onSample={() => sample('place')}>
            <div className="grid lg:grid-cols-2 gap-4 items-start"><div className="space-y-3 min-w-0">
            <div><label className="block"><span className="label">{t('pf.area')}</span><input id="emp-area" className="input" maxLength={AREA_MAX} aria-invalid={fe.invalid('emp-area')} aria-describedby={fe.describe('emp-area', 'emp-area-hint')} value={ex.area ?? ''} onChange={(e) => { ux({ area: e.target.value || undefined }); clear('emp-area') }} /></label>
              <span id="emp-area-hint" className="block text-xs text-muted mt-1">{t('pf.area.hint')}</span>{fe.msg('emp-area')}</div>
            <div className="grid sm:grid-cols-2 gap-2">
              <label className="chip-check"><input type="checkbox" className="sr-only" checked={!!ex.shuttle} onChange={(e) => ux({ shuttle: e.target.checked || undefined })} /><span className="chip-box" aria-hidden><Icon name="check" size={14} /></span>{t('pf.shuttle')}</label>
              <label className="chip-check"><input type="checkbox" className="sr-only" checked={!!ex.transit} onChange={(e) => ux({ transit: e.target.checked || undefined })} /><span className="chip-box" aria-hidden><Icon name="check" size={14} /></span>{t('pf.transit')}</label>
            </div>
            <h4 className="font-semibold text-sm border-t border-line pt-3 flex items-center gap-1.5"><Icon name="info" size={15} />{t('pf.g.more')}</h4>
            <div><label className="block"><span className="label [@media(min-width:1024px)_and_(max-height:900px)]:sr-only">{t('m.emp.details')}</span><textarea id="emp-details" className="input min-h-[96px] [@media(max-height:900px)]:min-h-[60px]" rows={2} maxLength={600} aria-invalid={fe.invalid('emp-details')} aria-describedby={fe.describe('emp-details', 'det-hint')} value={details} onChange={(e) => { setDetails(e.target.value); clear('emp-details') }} /></label>
              <span id="det-hint" className="block text-xs text-muted mt-1">{t('m.emp.detailsHint')}</span>{fe.msg('emp-details')}
              {biz.about.trim() && !details.includes(biz.about.trim()) && <button type="button" className="btn-ghost text-sm mt-1.5" onClick={() => { setDetails((d) => [d.trim(), biz.about.trim()].filter(Boolean).join('\n\n').slice(0, 600)); clear('emp-details') }}><Icon name="business" size={15} />{t('cp.about')}</button>}</div>
            </div><div className="min-w-0">
            <PinPicker value={pin} onChange={setPin} province={p} mapClass="h-56 lg:h-60 [@media(max-height:900px)]:!h-36" />
            </div></div>
          </StepPart>}
          {stepK === 'review' && <StepPart k="review">
            {missing.length > 0 && <div className="rounded-xl border border-warn-line bg-warn-bg text-warn-fg p-3 text-sm space-y-2" role="alert"><p>{t('pw.missing', { list: missing.map((k) => t(STEP_META[k].title as never)).join(' · ') })}</p>
              <p className="flex flex-wrap gap-2">{missing.map((k) => <button key={k} type="button" className="btn-ghost text-sm" onClick={() => goStep(k)}>{t(STEP_META[k].title as never)}</button>)}</p></div>}
              <h4 className="font-semibold text-sm border-t border-line pt-3 flex items-center gap-1.5"><Icon name="globe" size={15} />{t('pf.final.h')}</h4>
              <p className="text-sm font-medium">{t('pf.final.lead')}</p>
              <label className="flex items-start gap-2.5 text-sm"><input type="checkbox" className="mt-1 w-5 h-5 shrink-0" checked={domestic || lockedHome} disabled={lockedHome} onChange={(e) => setDomestic(e.target.checked)} />
                <span><span className="font-medium">{t('m.f.domestic')}</span><span className="block text-xs text-muted">{t(lockedHome ? 'm.f.domestic.locked' : 'm.f.domestic.d')}</span></span></label>
              <label className="flex items-start gap-2.5 text-sm"><input type="checkbox" className="mt-1 w-5 h-5 shrink-0" checked={workRight} onChange={(e) => setWorkRight(e.target.checked)} />
                <span><span className="font-medium">{t('m.f.workRight')}</span><span className="block text-xs text-muted">{t('m.f.workRight.d')}</span></span></label>
          </StepPart>}
          {stepErr && <p className="text-sm text-danger-fg" role="alert">{t('pw.need')}</p>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button type="button" className="btn-ghost" disabled={stepI === 0} onClick={() => goStep(POST_STEPS[stepI - 1])}><Icon name="back" size={16} />{t('pw.prev')}</button>
            {stepK !== 'review'
              ? <button type="button" className="btn-primary" onClick={next}>{t('pw.next', { s: t(STEP_META[POST_STEPS[stepI + 1]].title as never) })}<Icon name="next" size={16} /></button>
              : <div className="flex flex-wrap items-center gap-3">
                {editing ? <button type="button" className="btn-ghost" onClick={another}>{t('m.edit.cancel')}</button> : <QuotaNote used={used} limit={limit} member={memberActive(st, limitNow)} />}
            <button type="submit" className="btn-primary"><Icon name="ai" size={16} />{t(editing ? 'm.edit.save' : 'm.emp.post')}</button>
              </div>}
          </div>
            </div>
            <aside className="space-y-3 lg:sticky lg:top-2 min-w-0" aria-label={t('pw.preview.h')}>
              <PostPreview d={preview} />
              <Completeness need={need} onGo={goStep} />
            </aside>
          </div>
        </form>
      )}
      </>)}
      {side === 'verify' && <><div><LevelChip level={empLv} /></div><VerifyCard /><VerifyOverview side="emp" /></>}
      {side === 'mine' && (
      <section className="space-y-2" aria-labelledby="myposts-h">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 id="myposts-h" className="h2">{t('m.posts')}</h2><NavLink to="board" className="text-sm font-medium text-primary inline-flex items-center gap-1 min-h-[24px]">{t('m.board')}<Icon name="next" size={14} /></NavLink></div>
        <QuotaBar q={q} kind="post" />
        {!mine.length ? <Empty icon="posts" text={t('m.posts.none')} action={t('m.emp.tab.new')} onAction={() => setSide('new')} /> : (
          <><ul className="space-y-2">{myPaged.items.map(({ x, sc, stage }) => (
            
            <PostCard key={x.id} post={x} level={stage} reached>
              {now >= sc.warnAt && <p className="text-sm text-warn-fg flex items-center gap-1.5"><Icon name="hourglass" size={15} />{t('m.em.expiring', { t: until(sc.expiresAt) })}</p>}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <NavLink to={`post?id=${x.id}`} className="inline-flex items-center gap-1 text-sm font-medium text-primary min-h-[24px]">{t('m.pp.view')}<Icon name="next" size={14} /></NavLink>
                <button type="button" className="inline-flex items-center gap-1 text-sm font-medium min-h-[24px] hover:underline underline-offset-4" onClick={() => startEdit(x)} aria-label={`${t('m.post.edit')}: ${x.position}`}><Icon name="edit" size={14} />{t('m.post.edit')}</button>
                {/* a held post cannot reach anyone yet: renewing would only use up a post */}
                {!x.held && !x.cancelledAt && <button type="button" className="inline-flex items-center gap-1 text-sm font-medium min-h-[24px] hover:underline underline-offset-4" onClick={() => renewIt(x)} disabled={renewing === x.id} aria-label={`${t('m.em.renew')}: ${x.position}`}><Icon name="renew" size={14} />{renewing === x.id ? t('m.ask.busy') : t('m.em.renew')}</button>}
                <button type="button" className="inline-flex items-center gap-1 text-sm font-medium text-danger-fg min-h-[24px] hover:underline underline-offset-4" onClick={() => remove(x)} disabled={deleting === x.id} aria-label={`${t('m.post.delete')}: ${x.position}`}><Icon name="trash" size={14} />{deleting === x.id ? t('m.ask.busy') : t('m.post.delete')}</button>
              </div>
            </PostCard>))}</ul>
          <EndlessEnd e={myPaged} /></>)}
      </section>)}
      </MapLayout>

      {askDialog}
      {/* 1) pre-check: the real AI when available, otherwise the basic rules (labelled as such) */}
      <Modal open={stage === 'check'} onClose={closeCheck} wide="xl">{(id) => check && (<>
        <div className="flex flex-wrap items-center gap-2"><h2 id={id} className="h2">{t('m.chk.title')}</h2><span className="chip bg-info-bg text-info-fg border-info-line"><Icon name="ai" size={12} />{t(aiRes && (aiRes === 'busy' || aiRes.ok) ? 'ai.chk.by' : 'm.chk.sim')}</span></div>
        {orbOn ? <><ThinkingOrb lite={lite} done={aiRes !== 'busy'} onDone={() => setShown(true)} chips={[t('ai.cat.scam'), t('ai.cat.trafficking'), t('ai.cat.labour_law'), t('ai.cat.discrimination'), t('ai.cat.missing_info')]} label={(c) => t('ai.chk.now', { c })} doneText={t('ai.chk.allDone')} summing={t('ai.chk.summing')} /><p className="text-xs text-muted text-center">{t('ai.chk.wait')}</p></>
          : aiOk ? <><p className="mo-checked"><span className="mo-checked-ball" aria-hidden="true" />{t('ai.chk.allDone')}</p><AiCheckResult res={aiOk.result} left={aiOk.left} cols /></>
          : <p className="text-xs text-muted">{aiRes && !aiRes.ok ? t('ai.chk.fallback', { why: t(`ai.why.${aiRes.reason}` as never) }) : t('m.chk.simNote')}</p>}
        {!aiOk && !orbOn && check.errors.length === 0 && check.warnings.length === 0 && check.laws.length === 0 && <p className="text-sm text-ok-fg flex items-center gap-1.5"><Icon name="ok" size={16} />{t('m.chk.ok')}</p>}
        {held && <HoldNotice />}
        {ruleHeld && !orbOn && <p className="text-sm text-danger-fg">{t('m.hold.rule')}</p>}
        {!orbOn && check.laws.length > 0 && <LawRulesBox laws={check.laws} />}
        {!aiOk && !orbOn && check.errors.length > 0 && <div className="space-y-1.5"><p className="text-sm font-semibold text-danger-fg flex items-center gap-1.5"><Icon name="alert" size={16} />{t('m.chk.errors')}</p>
          <ul className="list-disc pl-6 text-sm space-y-1">{check.errors.map((e) => <li key={e}>{N.problem(e)}</li>)}</ul></div>}
        {!aiOk && !orbOn && check.warnings.length > 0 && <div className="space-y-1.5"><p className="text-sm font-semibold text-warn-fg flex items-center gap-1.5"><Icon name="warn" size={16} />{t('m.chk.warnings')}</p>
          <ul className="list-disc pl-6 text-sm space-y-1">{check.warnings.map((w) => <li key={w}>{t(`m.chk.w.${w}` as never)}</li>)}</ul></div>}
        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <button type="button" className="btn-ghost" onClick={closeCheck}>{t('m.chk.fix')}</button>
          {check.errors.length === 0 && !orbOn && !check.laws.some((l) => l.block) && <button type="button" className="btn-primary" onClick={() => setStage('confirm')}>{t('m.chk.continue')}<Icon name="next" size={16} /></button>}
        </div></>)}</Modal>

      {/* 2) are you sure? */}
      <Modal open={stage === 'confirm'} onClose={() => setStage(null)}>{(id) => pending && (<>
        <h2 id={id} className="h2">{t(editing ? 'm.edit.cf.title' : 'm.cf.title')}</h2>
        {aiOk ? (aiOk.result.verdict === 'ok' && <p className="text-sm text-ok-fg flex items-center gap-1.5"><Icon name="ok" size={16} />{t('ai.chk.v.ok')} <span className="text-muted">({t('ai.chk.by')})</span></p>)
          : check && check.warnings.length === 0 && check.errors.length === 0 && check.laws.length === 0 && <p className="text-sm text-ok-fg flex items-center gap-1.5"><Icon name="ok" size={16} />{t('m.chk.ok')} <span className="text-muted">({t('m.chk.sim')})</span></p>}
        {held && <HoldNotice />}
        <div className="card-i space-y-1 text-sm"><p className="font-semibold">{pending.position} · {pending.company}</p><p className="text-muted">{N.place(pending.place.country, pending.place.province)} · {t('m.people', { n: pending.headcount })} · {N.employment(pending.employment)}</p></div>
        {(() => { const f = finalInput(pending); return <>
          {f.domesticOnly && <p className="text-sm flex items-start gap-1.5"><Icon name="home" size={16} className="mt-0.5 shrink-0 text-primary" />{t('m.cf.domestic')}</p>}
          {f.translations && Object.keys(f.translations).some((k) => k !== 'src') && <p className="text-sm flex items-start gap-1.5"><Icon name="language" size={16} className="mt-0.5 shrink-0 text-primary" />{t('m.cf.translated')}</p>}
        </> })()}
        <p className="text-xs text-muted">{editing ? t('m.edit.note') : t('m.cf.quota', { n: used + 1, max: limit })}</p>
        <div className="flex flex-wrap justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setStage(null)}>{t('m.cf.back')}</button><button type="button" className="btn-primary" disabled={saving} onClick={confirm}><Icon name="send" size={16} />{held ? t('ai.hold.yes') : t(editing ? 'm.edit.cf.yes' : 'm.cf.yes')}</button></div></>)}</Modal>

      {/* 3) posted */}
      <Modal open={stage === 'done'} onClose={another}>{(id) => posted && (<>
        <div className="flex items-center gap-3"><span className="glass-drop w-11 h-11 shrink-0"><Icon name={posted.held ? 'hourglass' : 'check'} size={22} /></span><h2 id={id} className="h2">{posted.held ? t('m.hold.done') : t(editing ? 'm.edit.done' : 'm.dn.title')}</h2></div>
        <p className="text-sm text-muted">{posted.held ? t('m.hold.doneText') : t(editing ? 'm.edit.note' : 'm.dn.text')}</p>
        <div className="grid sm:grid-cols-2 gap-2"><button type="button" className="btn-primary" onClick={() => { const pid = posted.id; another(); go(`post?id=${pid}`) }}><Icon name="posts" size={16} />{t('m.dn.view')}</button>
          <button type="button" className="btn-ghost" onClick={another}><Icon name={editing ? 'back' : 'plus'} size={16} />{t(editing ? 'm.pk.ok' : 'm.dn.more')}</button></div></>)}</Modal>

      {/* 4) weekly allowance reached → membership package (simulated, no payment) */}
      <Modal open={stage === 'package' || stage === 'joined'} onClose={() => setStage(null)}>{(id) => stage === 'joined' ? (<>
        <div className="flex items-center gap-3"><span className="glass-drop w-11 h-11 shrink-0"><Icon name="ok" size={22} /></span><h2 id={id} className="h2">{t('m.plan.done', { d: joinedUntil ? N.day(joinedUntil) : '' })}</h2></div>
        <div className="flex justify-end"><button type="button" className="btn-primary" onClick={() => setStage(null)}>{t('m.pk.ok')}</button></div></>) : (<>
        <h2 id={id} className="h2">{t('m.pk.title')}</h2>
        <p className="text-sm text-muted">{t('m.pk.lead', { max: limit })}</p>
        <PlanGrid compact onJoined={(until) => { setJoinedUntil(until); setStage('joined') }} />
        <div className="flex flex-wrap justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setStage(null)}>{t('m.pk.later')}</button></div></>)}</Modal>
    </Page>
  )
}

/** the AI rated the post high risk: it is saved but held until an administrator has checked it (owner, Oct 2026) */
/** the fixed legal rules (minimum wage, jobs closed to foreigners): shown with or without the AI, each with its law */
export function LawRulesBox({ laws }: { laws: LawRule[] }) {
  const { t } = useI18n()
  const fmt = (n: number) => n.toLocaleString('en-US')
  return (
    <div className="space-y-1.5" role="group" aria-labelledby="law-rules-h">
      <p id="law-rules-h" className="text-sm font-semibold flex items-center gap-1.5"><Icon name="alert" size={16} />{t('wg.rules')}</p>
      <ul className="space-y-2">{laws.map((l) => (
        <li key={l.rule} className={`rounded-lg border p-3 text-sm space-y-1 ${l.block ? 'border-danger-line bg-danger-bg text-danger-fg' : 'border-warn-line bg-warn-bg text-warn-fg'}`}>
          <p className="font-medium">{l.rule === 'closedJob' ? t('wg.closedJob') : t(l.block ? 'wg.belowMin.block' : `wg.${l.rule}.warn` as never, { min: fmt(l.min.monthly), cur: l.min.currency })}</p>
          <p className="text-xs">{l.rule === 'closedJob' ? t('wg.law.closedJob') : <>{l.min.source}{l.min.daily ? ` · ${t('wg.daily', { daily: l.min.daily })}` : ''}</>}</p>
        </li>))}</ul>
    </div>
  )
}

export function HoldNotice() {
  const { t } = useI18n()
  return <p role="note" className="flex items-start gap-2 text-sm font-medium rounded-lg border border-danger-line bg-danger-bg text-danger-fg p-3"><Icon name="eyeOff" size={16} className="mt-0.5 shrink-0" />{t('ai.hold.notice')}</p>
}

function QuotaNote({ used, limit, member }: { used: number; limit: number; member: boolean }) {
  const { t } = useI18n()
  return <span className="text-xs text-muted inline-flex items-center gap-2">{t('m.q.count', { n: used, max: limit })}<span className={`chip ${member ? 'bg-ok-bg text-ok-fg border-ok-line' : 'bg-surface3 text-muted border-line'}`}>{member ? t('m.q.member') : t('m.q.free')}</span></span>
}
