// The position field (owner, 29 Nov 2026: someone posted the position "ไม่บอก" — "not telling"). A job seeker cannot decide on a
// post whose position says nothing, so words that are not a position at all stop the form at the first step. Long, real titles
// that merely contain such a word ("พนักงานทดสอบระบบ") pass.
const VAGUE = new Set([
  'ไม่บอก', 'ไม่ระบุ', 'ไม่รู้', 'ไม่มี', 'อะไรก็ได้', 'ทั่วไป', 'งาน', 'งานทั่วไป', 'พนักงาน', 'คนงาน', 'ลูกจ้าง', 'ทุกตำแหน่ง', 'หลายตำแหน่ง', 'สอบถาม', 'ติดต่อ',
  'ทดสอบ', 'ลอง', 'เทส', 'ตำแหน่ง', 'รับสมัคร', 'รับสมัครงาน', 'ด่วน',
  'test', 'testing', 'xxx', 'asdf', 'abc', 'job', 'jobs', 'worker', 'workers', 'staff', 'any', 'anything', 'n/a', 'na', 'none', 'position', 'secret', 'tbd', 'todo',
  '不知道', '不说', '保密', '任意', '工作', '员工', '工人', '测试', '无', '岗位', '招聘', '急招',
])
export function vaguePosition(raw: string): boolean {
  const s = raw.trim().toLowerCase().replace(/\s+/g, ' ')
  if (s.length < 2) return false // too short has its own message (2–80 characters)
  if (VAGUE.has(s) || VAGUE.has(s.replace(/[\s.!?。！？-]+$/u, ''))) return true
  if (/^[\p{N}\p{P}\p{S}\s]+$/u.test(s)) return true // only numbers or symbols: "123", "---", "???"
  if (/(.)\1{3,}/u.test(s.replace(/\s/g, ''))) return true // "aaaa", "ๆๆๆๆ", "xxxx"
  return false
}
