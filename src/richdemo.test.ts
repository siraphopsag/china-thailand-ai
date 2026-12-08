// The rich demo (owner, 8 Dec 2026: "the backup site has almost no data inside"): the backup site and the offline kit start with
// invented posts, people, applications, chats and saved posts on every page; the ordinary local demo keeps the small seed.
import { describe, expect, it } from 'vitest'
import { richChats, richSaved, seedState } from './domain/match/seed'
import { parseState } from './domain/match/logic'
import { ME, MY_EMPLOYER } from './domain/match/types'
import { closedBy, strikesOf } from './domain/match/chat'

const now = Date.parse('2026-12-08T12:00:00Z')
describe('rich demo seed', () => {
  const st = seedState(now, true)
  it('keeps the small seed for the ordinary local demo', () => {
    const small = seedState(now)
    expect(small.posts).toHaveLength(4); expect(small.seekers).toHaveLength(6); expect(small.acceptances).toHaveLength(2); expect(small.myCompany).toBe('')
  })
  it('fills every page', () => {
    expect(st.posts.length).toBeGreaterThanOrEqual(20)
    expect(st.seekers.length).toBeGreaterThanOrEqual(14)
    const mine = st.acceptances.filter((a) => a.seekerId === ME).map((a) => a.status)
    for (const s of ['accepted', 'confirmed', 'rejected', 'reserved', 'forwarded'] as const) expect(mine).toContain(s)
    expect(st.posts.filter((p) => p.employerId === MY_EMPLOYER)).toHaveLength(2)
    expect(st.employerVerify?.status).toBe('verified')
  })
  it('survives a reload (the saved state parses back the same)', () => {
    const back = parseState(JSON.parse(JSON.stringify(st)))
    expect(back).not.toBeNull()
    expect(back!.posts).toHaveLength(st.posts.length); expect(back!.acceptances).toHaveLength(st.acceptances.length); expect(back!.seekers).toHaveLength(st.seekers.length)
  })
  it('has no held post from another employer (it would show on the board after a reload)', () => {
    expect(st.posts.some((p) => p.held && p.employerId !== MY_EMPLOYER)).toBe(false)
  })
  it('every id is unique and every application points at a post and a person', () => {
    const ids = (xs: { id: string }[]) => new Set(xs.map((x) => x.id)).size === xs.length
    expect(ids(st.posts)).toBe(true); expect(ids(st.acceptances)).toBe(true); expect(ids(st.seekers)).toBe(true)
    const people = new Set([ME, ...st.seekers.map((s) => s.id)]), posts = new Set(st.posts.map((p) => p.id))
    for (const a of st.acceptances) { expect(posts.has(a.postId)).toBe(true); expect(people.has(a.seekerId)).toBe(true) }
  })
  it('chats belong to confirmed matches; the typed LINE id is hidden, one strike, the chat stays open', () => {
    const chats = richChats(now)
    for (const [acc, c] of Object.entries(chats)) {
      const a = st.acceptances.find((x) => x.id === acc)!
      expect(a.status).toBe('confirmed'); expect(c.postId).toBe(a.postId); expect(c.msgs.every((m) => !('typed' in m))).toBe(true)
    }
    const m1 = chats['acc-m1']
    expect(JSON.stringify(m1)).not.toContain('nok.chef99')
    expect(strikesOf(m1, 'seeker')).toBe(1); expect(closedBy(m1)).toBeNull()
    expect(chats['acc-r1'].interview?.slots).toHaveLength(3)
    expect(chats['acc-m1'].interview?.chosen).toBeTruthy()
  })
  it('saved posts point at posts that exist', () => {
    const posts = new Set(st.posts.map((p) => p.id))
    for (const s of richSaved(now)) expect(posts.has(s.postId)).toBe(true)
  })
  it('no real-looking personal data: company numbers are zeros, no e-mail, no phone number', () => {
    const all = JSON.stringify({ st, c: richChats(now) })
    expect(st.employerVerify?.regNo).toMatch(/^0+$/)
    expect(all).not.toMatch(/[\w.+-]+@[\w-]+\.\w+/)
    expect(all).not.toMatch(/\b0\d{8,9}\b/)
  })
})
