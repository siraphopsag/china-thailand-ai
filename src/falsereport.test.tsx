// Reports made on purpose to harm (29 Nov 2026: the blueprint's "false report / harassment" had no consequence; SQL 0029)
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { LanguageProvider } from './i18n'
import { tr } from './i18n/core'
import { actComplaint, fileComplaint, jobClosed } from './domain/match/aftercare'
import { reportQueue } from './domain/match/remote'
import { FalseButton } from './pages/aftercare'
import { false30 } from './locales/false30'

const T = (k: string) => tr(k as never, undefined, 'th')
const sql = readFileSync('supabase/migrations/0029_false_reports.sql', 'utf8')
const base = { id: 'cm-1', caseId: 'case-1', note: '', evidence: [], at: '2026-11-28T09:00:00.000Z', hasCase: true, arrived: true, flags: [], country: 'TH' as const, province: 'TH-10' }

describe('a complaint made on purpose to harm', () => {
  it('the team can mark it only while it is being checked, never an urgent one; it then closes', () => {
    const c = fileComplaint({ ...base, problem: 'unpaid' })
    const f = actComplaint(c, { kind: 'markFalse' }, '2026-11-29T00:00:00.000Z')
    expect(f?.status).toBe('false')
    expect(f?.history[f.history.length - 1]?.status).toBe('false')
    expect(actComplaint(f!, { kind: 'markFalse' }, '2026-11-29T00:00:00.000Z')).toBeNull()
    const more = actComplaint(c, { kind: 'askMore' }, '2026-11-29T00:00:00.000Z')!
    expect(actComplaint(more, { kind: 'markFalse' }, '2026-11-29T00:00:00.000Z')?.status).toBe('false')
    const urgent = fileComplaint({ ...base, problem: 'forced' })
    expect(actComplaint(urgent, { kind: 'markFalse' }, '2026-11-29T00:00:00.000Z')).toBeNull()
    const fwd = actComplaint(c, { kind: 'forward' }, '2026-11-29T00:00:00.000Z')!
    expect(actComplaint(fwd, { kind: 'markFalse' }, '2026-11-29T00:00:00.000Z')).toBeNull()
    expect(jobClosed([{ day: 30 } as never], [f!])).toBe(true)
  })
})

describe('the database: one warning per report, the team decides, counted with the other warnings', () => {
  it('adds the kind and the outcome, and gives one warning to the reporter', () => {
    expect(sql).toContain("check (kind in ('chat_contact', 'post_cancelled', 'post_removed', 'chat_illegal', 'false_report'))")
    expect(sql).toContain("create unique index if not exists account_warnings_false_once on public.account_warnings (ref_key) where kind = 'false_report';")
    expect(sql).toContain("check (status in ('open', 'dismissed', 'upheld', 'false'))")
    expect(sql).toContain("if not public.is_admin() then raise exception 'not_admin'")
    expect(sql).toContain("insert into public.account_warnings (user_id, kind, ref_key) values (who, 'false_report', k);")
    expect(sql).toContain("where a.seeker_id = p_user and c ->> 'id' = p_id")
    expect(sql).not.toMatch(/suspended\s*=\s*true/) // nothing suspends by itself
  })
  it('the warning shows on the person’s standing card, and the team queue carries each report’s id', () => {
    expect(readFileSync('src/standingStore.ts', 'utf8')).toContain("const KINDS: WarningKind[] = ['chat_contact', 'post_cancelled', 'post_removed', 'chat_illegal', 'false_report']")
    expect(T('sd.k.false_report')).not.toBe('sd.k.false_report')
    const q = reportQueue([{ id: 'r1', post_id: 'p1', reporter_id: 'u1', reason: 'fee', note: 'x', status: 'open', created_at: '2026-11-28T00:00:00Z' } as never])
    expect(q[0].items).toEqual([{ id: 'r1', reason: 'fee', note: 'x', at: '2026-11-28T00:00:00.000Z' }])
  })
})

describe('the team’s button', () => {
  it('asks first and says when not to use it; it is on post reports, chat reports and complaints', () => {
    const g = globalThis as { document?: unknown }
    g.document = { documentElement: { getAttribute: () => null, setAttribute: () => {}, removeAttribute: () => {}, lang: 'th' } }
    try { expect(renderToStaticMarkup(<LanguageProvider><FalseButton onConfirm={() => {}} /></LanguageProvider>)).toContain(T('fr.btn')) } finally { delete g.document }
    const v = readFileSync('src/pages/aftercare.tsx', 'utf8')
    expect(v).toContain("{t('fr.d')}"); expect(v).toContain("{t('fr.confirm')}")
    expect(v).toContain("{(cm.status === 'checking' || cm.status === 'needMore') && !cm.urgent && <FalseButton")
    expect(readFileSync('src/pages/standingView.tsx', 'utf8')).toContain('<FalseButton onConfirm={async () => setFalseFail(!(await markFalse(r.id)))} />')
    expect(readFileSync('src/pages/match.tsx', 'utf8')).toContain('const ok = await markReportFalse(id)'); expect(readFileSync('src/pages/adminInbox.tsx', 'utf8')).toContain('<FalseButton small onConfirm={() => onReportFalse(r.id)} />')
  })
  it('every message has Thai, Chinese and English', () => {
    for (const [k, v] of Object.entries(false30)) { expect(v.length, k).toBe(3); for (const x of v) expect(x.trim().length, k).toBeGreaterThan(0) }
  })
})

describe('the team reads before deciding (found while testing with two demo accounts, 29 Nov 2026)', () => {
  it('the list of accounts shows what the person wrote and why each warning was given', () => {
    const s = readFileSync('src/standingStore.ts', 'utf8'), v = readFileSync('src/pages/standingView.tsx', 'utf8')
    expect(s).toContain("sb.from('standing_appeals').select('user_id, body, at').in('user_id', ids).eq('status', 'open')")
    expect(s).toContain("sb.from('account_warnings').select('user_id, kind, at, ref_key').in('user_id', ids)")
    expect(v).toContain('{r.appealTexts.map((a, i) => <blockquote')
    expect(v).toContain('recentWarnings(r.warningList, limitNow)')
  })
})

describe('stars: no average under 3 reviews anywhere a person sees them (found testing with two demo accounts, 29 Nov 2026)', () => {
  it('the post page and profile pages say "new" below 3 reviews, as the rating chips do', () => {
    for (const f of ['src/pages/postView.tsx', 'src/pages/profileView.tsx']) {
      const v = readFileSync(f, 'utf8')
      expect(v.match(/s\.n < MIN_REVIEWS \? t\('sd\.new'\) : s\.avg\.toFixed\(1\)/g)?.length, f).toBe(2)
      expect(v).not.toMatch(/\{s\.avg\.toFixed\(1\)\}/)
    }
  })
})

describe('suspend and restore (found testing with two demo accounts, 29 Nov 2026)', () => {
  const sql30 = readFileSync('supabase/migrations/0030_suspend_restore.sql', 'utf8')
  it('a suspended account stays on the team list, and restoring shows its posts again (not held, cancelled or reported ones)', () => {
    expect(sql30).toContain('where s.susp or s.warn >= 3')
    expect(sql30).toContain('and not coalesce(po.held, false) and po.cancelled_at is null')
    expect(sql30).toContain("(select count(distinct r.reporter_id) from public.reports r where r.post_id = po.id and r.status = 'open') < 3")
  })
  it('the team confirms before suspending or restoring; the message fits job seekers too', () => {
    const v = readFileSync('src/pages/standingView.tsx', 'utf8')
    expect(v).toContain("ask(t(suspend ? 'sd.adm.suspend.confirm' : 'sd.adm.restore.confirm')")
    expect(v).toContain('onClick={() => void suspendOrRestore(r.userId, !r.suspended)}')
    expect(T('m.err.suspended')).toContain('ปักหมุด')
    expect(T('m.err.suspended')).not.toContain('นายจ้าง')
  })
})

describe('the team sees which report each false-report warning came from (found testing, 29 Nov 2026)', () => {
  it('reads it from the warning reference', async () => {
    const { warningFrom } = await import('./domain/match/standing')
    expect(warningFrom('post:abc')).toBe('post'); expect(warningFrom('chat:x')).toBe('chat'); expect(warningFrom('complaint:cm-1')).toBe('complaint')
    expect(warningFrom(null)).toBeUndefined(); expect(warningFrom('other:1')).toBeUndefined()
    expect(readFileSync('src/standingStore.ts', 'utf8')).toContain("select('user_id, kind, at, ref_key')")
  })
})

describe('red buttons have the full button style (found in the manual screenshots, 29 Nov 2026)', () => {
  it('every btn-danger button also has btn or btn-primary, so its icon and label sit on one line', () => {
    for (const f of ['src/pages/chat.tsx', 'src/pages/aftercare.tsx', 'src/pages/standingView.tsx']) {
      const v = readFileSync(f, 'utf8')
      expect(v.match(/['"` ]btn-danger/g)?.length ?? 0, f).toBe((v.match(/(btn|btn-primary) btn-danger/g) ?? []).length)
    }
  })
})
