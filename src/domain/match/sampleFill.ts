// Sample answers for one step of the post form (owner, 1 Dec 2026: "many employers leave before filling it in — add a special
// button that fills in random data; on the next step, with the ticks, the same button; but not everything at once, people should
// still look inside"). Each call fills one step only. Every name is invented and says it is a sample; no real company or person.
import type { Currency, Edu, Employment, Industry, LanguageSkill, Skill } from './types'
import type { PostExtras } from './postExtras'

export type Rand = () => number
const pick = <T,>(r: Rand, xs: readonly T[]): T => xs[Math.floor(r() * xs.length) % xs.length]
const between = (r: Rand, lo: number, hi: number, step = 1) => lo + Math.floor(r() * ((hi - lo) / step + 1)) * step

/** a job that makes sense as a whole: the field, the title and the skills it needs */
const JOBS: { industry: Industry; position: string; skills: Skill[] }[] = [
  { industry: 'logistics', position: 'พนักงานคลังสินค้า', skills: ['warehouse_operations', 'supply_chain'] },
  { industry: 'logistics', position: 'ผู้ประสานงานขนส่งไทย–จีน', skills: ['supply_chain', 'customs_brokerage', 'thai_chinese_translation'] },
  { industry: 'hospitality', position: 'พนักงานต้อนรับโรงแรม (ภาษาจีน)', skills: ['hospitality_management', 'customer_service', 'thai_chinese_translation'] },
  { industry: 'food_service', position: 'ผู้ช่วยเชฟอาหารจีน', skills: ['culinary_arts'] },
  { industry: 'manufacturing', position: 'ช่างเชื่อม CNC', skills: ['welding_cnc', 'quality_control'] },
  { industry: 'manufacturing', position: 'พนักงานตรวจสอบคุณภาพ', skills: ['quality_control', 'mechanical_engineering'] },
  { industry: 'automotive_ev', position: 'ช่างไฟฟ้ารถยนต์ไฟฟ้า', skills: ['electrical_technician', 'electrical_engineering'] },
  { industry: 'retail_ecommerce', position: 'พนักงานขายออนไลน์และไลฟ์สด', skills: ['livestream_sales', 'cross_border_ecommerce', 'marketing'] },
  { industry: 'education', position: 'ครูสอนภาษาจีน', skills: ['teaching_chinese'] },
  { industry: 'trade', position: 'ล่ามและผู้ประสานงานการค้า', skills: ['thai_chinese_translation', 'sales_bizdev'] },
  { industry: 'technology', position: 'เจ้าหน้าที่ไอทีซัพพอร์ต', skills: ['it_support', 'cybersecurity'] },
  { industry: 'finance', position: 'พนักงานบัญชี', skills: ['accounting_finance', 'hr_payroll'] },
]
const COMPANIES = ['บริษัท สยามเฟรท (ตัวอย่าง) จำกัด', 'บริษัท มังกรทองเทรดดิ้ง (ตัวอย่าง) จำกัด', 'โรงแรมริมโขง (ตัวอย่าง)', 'บริษัท ไทยจีนอีวี (ตัวอย่าง) จำกัด', 'ร้านอาหารหลานจู (ตัวอย่าง)']
const AREAS = ['นิคมอุตสาหกรรม (ตัวอย่าง)', 'ย่านใจกลางเมือง', 'ใกล้สถานีรถไฟฟ้า', 'เขตอุตสาหกรรมชานเมือง', 'ย่านท่องเที่ยว']
const DETAILS = [
  'งานประจำในทีมเล็ก มีพี่เลี้ยงสอนงานช่วงแรก ทำงานเป็นกะตามตาราง แจ้งล่วงหน้าทุกสัปดาห์',
  'รับผิดชอบงานประจำวันตามที่หัวหน้ามอบหมาย มีการอบรมก่อนเริ่มงาน และประเมินผลหลังทดลองงาน',
  'ทำงานร่วมกับทีมไทยและจีน ใช้ภาษาจีนสื่อสารเป็นหลัก มีชุดยูนิฟอร์มให้',
]

export type SampleStep = 'job' | 'skills' | 'lang' | 'pay' | 'hours' | 'contract' | 'place'
export interface SampleOut {
  company?: string; position?: string; industry?: Industry; headcount?: string; employment?: Employment; years?: string
  skills?: Skill[]; langs?: LanguageSkill[]; edu?: Edu
  salMin?: string; salMax?: string; currency?: Currency; benefitsAdd?: ('insurance' | 'workDocs' | 'housing' | 'meals')[]
  hFrom?: string; hTo?: string; extras?: Partial<PostExtras>; startPlusDays?: number; details?: string
}

/** the answers for one step; `now` keeps the job, skills and pay consistent with what is already there */
export function sampleFor(step: SampleStep, now: { position: string; company: string; country: 'TH' | 'CN' | null }, r: Rand = Math.random): SampleOut {
  const job = JOBS.find((j) => j.position === now.position) ?? pick(r, JOBS)
  switch (step) {
    case 'job': {
      const j = pick(r, JOBS)
      return { company: now.company.trim() ? undefined : pick(r, COMPANIES), position: j.position, industry: j.industry, headcount: String(between(r, 1, 5)),
        employment: pick(r, ['permanent', 'permanent', 'contract'] as const), years: String(between(r, 0, 3)) }
    }
    case 'skills': return { skills: [...job.skills] }
    case 'lang': return { langs: [{ lang: 'th', level: pick(r, ['conversational', 'professional'] as const) }, { lang: 'zh', level: pick(r, ['basic', 'conversational', 'professional'] as const) }], edu: pick(r, ['secondary', 'vocational', 'high_vocational', 'bachelor'] as const) }
    case 'pay': {
      const cny = now.country === 'CN'
      const min = cny ? between(r, 4000, 7000, 500) : between(r, 13000, 22000, 500)
      return { salMin: String(min), salMax: String(min + (cny ? between(r, 500, 2000, 500) : between(r, 2000, 6000, 500))), currency: cny ? 'CNY' : 'THB',
        extras: { pay: pick(r, ['monthly', 'monthly', 'twice'] as const) }, benefitsAdd: r() < 0.7 ? ['insurance'] : [] }
    }
    case 'hours': {
      const [hFrom, hTo] = pick(r, [['08:00', '17:00'], ['09:00', '18:00'], ['08:30', '17:30']] as const)
      const housing = r() < 0.6, meals = r() < 0.5
      return { hFrom, hTo, extras: { days: pick(r, [5, 6, 6] as const), ot: 'paid', ...(housing ? { housing: pick(r, ['free', 'paid'] as const), room: pick(r, [2, 4] as const) } : {}), ...(meals ? { meals: pick(r, [1, 2] as const) } : {}) },
        benefitsAdd: [...(housing ? ['housing' as const] : []), ...(meals ? ['meals' as const] : [])] }
    }
    case 'contract': return { startPlusDays: between(r, 14, 60, 7), extras: { contract: pick(r, [12, 12, 24, 6] as const), probation: pick(r, [0, 2, 3] as const) } }
    case 'place': return { extras: { area: pick(r, AREAS), shuttle: r() < 0.5 || undefined, transit: r() < 0.5 || undefined }, details: pick(r, DETAILS) }
  }
}
