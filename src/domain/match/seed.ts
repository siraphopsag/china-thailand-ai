// Synthetic starting data for the matching prototype: invented sample job seekers and invented employer posts at different ages,
// so every release level can be demonstrated. No real people, companies, contacts or documents.
import { DAY_MS, HOUR_MS } from './release'
import { newCase } from './cases'
import { ME, MY_EMPLOYER, type Acceptance, type MatchState, type Pin, type Post, type Seeker } from './types'
import { newMessage, type Chat, type Side } from './chat'
import type { Case } from './cases'

const iso = (t: number) => new Date(t).toISOString()
const day = (t: number) => iso(t).slice(0, 10)
const pin = (id: string, country: 'TH' | 'CN', province: string, industry: Pin['industry'], skills: Pin['skills'], at: number): Pin => ({ id, country, province, industry, skills, at: iso(at) })
const seeker = (id: string, name: string, origin: Seeker['origin'], pins: Pin[]): Seeker => ({ id, name, origin, pins, synthetic: true })
const post = (p: Omit<Post, 'synthetic' | 'releasedAt' | 'verified'>, verified = true): Post => ({ ...p, releasedAt: p.createdAt, verified, sample: true, synthetic: true })

/** a fresh seed relative to `now` (post ages decide which release level they are in). `rich` (the backup demo site and the offline
 *  kit, owner 8 Dec 2026: "the backup site has almost no data inside") adds invented posts, people and applications on every page. */
export function seedState(now = Date.now(), rich = false): MatchState {
  const base = baseSeed(now)
  if (!rich) return base
  const x = richExtras(now)
  return { ...base, me: { ...base.me, pins: x.mePins }, myCompany: x.myCompany, employerVerify: x.employerVerify, seekers: [...base.seekers, ...x.seekers], posts: [...base.posts, ...x.posts], acceptances: [...base.acceptances, ...x.acceptances] }
}
function baseSeed(now: number): MatchState {
  const t = now - DAY_MS * 3
  return {
    version: 2, role: null, clockHours: 0, myCompany: '', member: false, memberUntil: null, credits: [], employerVerify: null, reports: [],
    me: seeker(ME, 'you', null, []),
    seekers: [
      // pins made at different hours: they form separate level-1 groups (earliest first)
      seeker('seeker-a', 'Ploy', { country: 'TH', province: 'TH-10' }, [pin('pa1', 'CN', 'CN-SH', 'hospitality', ['hospitality_management'], t), pin('pa2', 'CN', 'CN-GD', 'hospitality', ['thai_chinese_translation'], t + HOUR_MS)]),
      seeker('seeker-b', 'Narin', { country: 'TH', province: 'TH-50' }, [pin('pb1', 'CN', 'CN-SH', 'manufacturing', ['quality_control'], t + 2 * HOUR_MS)]),
      seeker('seeker-c', 'Mali', { country: 'TH', province: 'TH-40' }, [pin('pc1', 'CN', 'CN-JS', 'manufacturing', ['mechanical_engineering', 'quality_control'], t + 3 * HOUR_MS)]),
      seeker('seeker-d', 'Krit', { country: 'TH', province: 'TH-20' }, [pin('pd1', 'CN', 'CN-ZJ', 'technology', ['software_engineering'], t + 4 * HOUR_MS), pin('pd2', 'TH', 'TH-10', 'technology', ['data_analysis'], t + 4 * HOUR_MS)]),
      seeker('seeker-e', 'Fah', { country: 'TH', province: 'TH-83' }, [pin('pe1', 'TH', 'TH-83', 'food_service', ['culinary_arts'], t + 5 * HOUR_MS)]),
      seeker('seeker-f', 'Ton', { country: 'TH', province: 'TH-30' }, [pin('pf1', 'CN', 'CN-JS', 'manufacturing', ['quality_control'], t + 6 * HOUR_MS)]),
    ],
    posts: [
      post({ id: 'post-s1', employerId: 'employer:sample-1', company: 'Sample Riverside Hotels', position: 'Front Office Manager', industry: 'hospitality', skills: ['hospitality_management'], minYears: 3,
        details: 'Sample post for the prototype. Thai and Chinese guests; shift work.', country: 'CN', province: 'CN-SH', createdAt: iso(now - DAY_MS * 1.2),
        translations: { src: 'en', th: { position: 'ผู้จัดการแผนกต้อนรับ', details: 'ประกาศตัวอย่างสำหรับต้นแบบ ดูแลแขกชาวไทยและจีน ทำงานเป็นกะ' }, zh: { position: '前台经理', details: '原型示例招聘信息。接待泰国和中国客人，轮班工作。' } },
        headcount: 2, employment: 'permanent', salary: { min: 9000, max: 12000, currency: 'CNY' }, startDate: day(now + DAY_MS * 30),
        languages: [{ lang: 'zh', level: 'professional' }, { lang: 'th', level: 'native' }], education: 'bachelor', benefits: ['housing', 'meals', 'insurance'] }),
      post({ id: 'post-s2', employerId: 'employer:sample-2', company: 'Example Precision Parts', position: 'Quality Control Engineer', industry: 'manufacturing', skills: ['quality_control'], minYears: 2,
        details: 'Sample post for the prototype. Automotive parts line.', country: 'CN', province: 'CN-JS', createdAt: iso(now - HOUR_MS * 0.5),
        translations: { src: 'en', th: { position: 'วิศวกรควบคุมคุณภาพ', details: 'ประกาศตัวอย่างสำหรับต้นแบบ สายการผลิตชิ้นส่วนยานยนต์' }, zh: { position: '质量控制工程师', details: '原型示例招聘信息。汽车零部件生产线。' } },
        headcount: 3, employment: 'contract', salary: null, startDate: day(now + DAY_MS * 45),
        languages: [{ lang: 'zh', level: 'conversational' }], education: 'vocational', benefits: ['housing', 'workDocs'] }, false), // not verified yet: stops at level 2, with a warning
      // nobody took it for over a month: it has reached level 5 (international) and sinks under newer posts
      post({ id: 'post-s3', employerId: 'employer:sample-3', company: 'Sample Eastern Logistics', position: 'Warehouse Coordinator', industry: 'logistics', skills: ['project_management'], minYears: 1,
        details: 'Sample post for the prototype. Cross-border shipments.', country: 'TH', province: 'TH-20', createdAt: iso(now - DAY_MS * 40),
        translations: { src: 'en', th: { position: 'ผู้ประสานงานคลังสินค้า', details: 'ประกาศตัวอย่างสำหรับต้นแบบ ดูแลการขนส่งข้ามพรมแดน' }, zh: { position: '仓库协调员', details: '原型示例招聘信息。负责跨境货运。' } },
        headcount: 1, employment: 'permanent', salary: { min: 18000, max: 25000, currency: 'THB' }, startDate: day(now + DAY_MS * 20),
        languages: [{ lang: 'th', level: 'conversational' }, { lang: 'zh', level: 'basic' }], education: 'secondary', benefits: ['insurance'] }),
      // the sample case's job (24 Nov 2026): an invented Bangkok hotel looking for a Chinese-speaking guest relations officer
      post({ id: 'post-s4', employerId: 'employer:sample-4', company: 'Sample Riverside Hotel Bangkok', position: 'Guest Relations Officer (Chinese-speaking)', industry: 'hospitality', skills: ['hospitality_management', 'thai_chinese_translation'], minYears: 1,
        details: 'Sample post for the prototype. Looks after Chinese-speaking hotel guests at the front desk.', country: 'TH', province: 'TH-10', createdAt: iso(now - DAY_MS * 2),
        translations: { src: 'en', th: { position: 'พนักงานลูกค้าสัมพันธ์ภาษาจีน', details: 'ประกาศตัวอย่างสำหรับต้นแบบ ดูแลแขกที่พูดภาษาจีนที่แผนกต้อนรับของโรงแรม' }, zh: { position: '中文宾客关系专员', details: '原型示例招聘：在酒店前台接待讲中文的客人。' } },
        headcount: 1, employment: 'contract', salary: { min: 36000, max: 36000, currency: 'THB' }, startDate: day(now + DAY_MS * 30),
        languages: [{ lang: 'zh', level: 'native' }, { lang: 'en', level: 'conversational' }], education: 'bachelor', benefits: ['insurance', 'workDocs', 'meals'] }),
    ],
    acceptances: [
      { id: 'acc-s1', postId: 'post-s1', seekerId: 'seeker-a', at: iso(now - DAY_MS * 1.1), status: 'accepted', intro: 'Sample application for the prototype.', availableFrom: day(now + DAY_MS * 30) },
      // a sample case: "you" applied to the logistics post, the employer confirmed, and the agency is at the training step
      { id: 'acc-me', postId: 'post-s3', seekerId: ME, at: iso(now - DAY_MS * 30), status: 'forwarded', intro: 'Sample application for the prototype.', availableFrom: day(now + DAY_MS * 20), decidedAt: iso(now - DAY_MS * 28), forwardedAt: iso(now - DAY_MS * 28) },
    ],
    cases: [sampleCase(now)],
  }
}
/** the sample case, part way: documents and tests done, two of four courses done */
function sampleCase(now: number): Case {
  const c = newCase('case-s1', { id: 'acc-me', postId: 'post-s3', seekerId: ME }, iso(now - DAY_MS * 28), true)
  return { ...c, steps: { ...c.steps, accepted: iso(now - DAY_MS * 27), documents: iso(now - DAY_MS * 20), tests: iso(now - DAY_MS * 12) },
    docs: { passport: true, health: true, contract: true }, tests: { language: true, skill: true },
    trainings: c.trainings.map((x, i) => ({ ...x, done: i < 2, ...(i >= 2 ? { date: day(now + DAY_MS * (i === 2 ? 3 : 8)) } : {}) })), note: 'Sample case for the prototype.',
    dates: { start: day(now + DAY_MS * 45) } }
}

/* ---------- the rich demo (backup site and offline kit, owner 8 Dec 2026) ----------
 * Everything below is invented for the prototype: companies called "Sample …" / "Example …", nicknames, no contact details, no
 * documents. Company numbers are all zeros. No held post: in this browser only the viewer's own posts can be held (logic.ts parseState), so the post check is shown
 * when the viewer posts a risky job themselves. */
type Tx = [th: string, zh: string]
const rp = (id: string, employerId: string, company: string, position: string, tx: { th: Tx; zh: Tx }, place: [Post['country'], string], industry: Post['industry'], skills: Post['skills'],
  createdAt: string, o: Partial<Post> = {}): Post => post({ id, employerId, company, position, industry, skills, minYears: 1, details: 'Sample post for the prototype.', country: place[0], province: place[1], createdAt,
  translations: { src: 'en', th: { position: tx.th[0], details: tx.th[1] }, zh: { position: tx.zh[0], details: tx.zh[1] } },
  headcount: 2, employment: 'permanent', salary: null, startDate: null, languages: [], education: 'none', benefits: [], ...o } as Omit<Post, 'synthetic' | 'releasedAt' | 'verified'>, o.verified ?? true)
export const RICH_COMPANY = 'Your Sample Company'
export function richExtras(now: number): Pick<MatchState, 'seekers' | 'posts' | 'acceptances' | 'myCompany' | 'employerVerify'> & { mePins: Pin[] } {
  const ago = (d: number) => iso(now - DAY_MS * d), soon = (d: number) => day(now + DAY_MS * d), t = now - DAY_MS * 2
  const cny = (min: number, max: number) => ({ min, max, currency: 'CNY' as const }), thb = (min: number, max: number) => ({ min, max, currency: 'THB' as const })
  const seekers: Seeker[] = [
    seeker('seeker-g', 'Beam', { country: 'TH', province: 'TH-83' }, [pin('pg1', 'TH', 'TH-83', 'beauty_wellness', ['customer_service'], t)]),
    seeker('seeker-h', 'Nok', { country: 'TH', province: 'TH-10' }, [pin('ph1', 'TH', 'TH-10', 'food_service', ['culinary_arts', 'customer_service'], t + HOUR_MS)]),
    seeker('seeker-i', 'Jay', { country: 'TH', province: 'TH-21' }, [pin('pi1', 'TH', 'TH-10', 'food_service', ['customer_service'], t + 2 * HOUR_MS)]),
    seeker('seeker-j', 'Mint', { country: 'TH', province: 'TH-20' }, [pin('pj1', 'TH', 'TH-20', 'logistics', ['warehouse_operations'], t + 3 * HOUR_MS)]),
    seeker('seeker-k', 'Bank', { country: 'TH', province: 'TH-90' }, [pin('pk1', 'CN', 'CN-SC', 'energy', ['welding_cnc'], t + 4 * HOUR_MS)]),
    seeker('seeker-l', 'Pim', { country: 'TH', province: 'TH-50' }, [pin('pl1', 'CN', 'CN-GX', 'education', ['teaching_thai'], t + 5 * HOUR_MS)]),
    seeker('seeker-m', 'Wei', { country: 'CN', province: 'CN-YN' }, [pin('pm1', 'TH', 'TH-10', 'healthcare', ['thai_chinese_translation', 'customer_service'], t + 6 * HOUR_MS)]),
    seeker('seeker-n', 'Lin', { country: 'CN', province: 'CN-GD' }, [pin('pn1', 'TH', 'TH-50', 'technology', ['software_engineering'], t + 7 * HOUR_MS)]),
  ]
  const posts: Post[] = [
    rp('post-r1', 'employer:sample-5', 'Sample Golden Mekong Foods', 'Thai Cuisine Line Cook', { th: ['พ่อครัวอาหารไทย', 'ประกาศตัวอย่างสำหรับต้นแบบ ร้านอาหารไทยในกว่างโจว'], zh: ['泰餐厨师', '原型示例招聘信息。广州泰国餐厅。'] },
      ['CN', 'CN-GD'], 'food_service', ['culinary_arts'], ago(1.5), { salary: cny(7000, 9000), startDate: soon(40), languages: [{ lang: 'th', level: 'native' }], benefits: ['housing', 'meals', 'workDocs'], headcount: 3 }),
    rp('post-r2', 'employer:sample-6', 'Example Lanna Software', 'Junior Frontend Developer', { th: ['นักพัฒนาเว็บระดับต้น', 'ประกาศตัวอย่างสำหรับต้นแบบ ทีมพัฒนาเว็บในเชียงใหม่'], zh: ['初级前端开发', '原型示例招聘信息。清迈网页开发团队。'] },
      ['TH', 'TH-50'], 'technology', ['software_engineering'], ago(4), { salary: thb(25000, 35000), startDate: soon(30), languages: [{ lang: 'en', level: 'conversational' }], education: 'bachelor', benefits: ['insurance'] }),
    rp('post-r3', 'employer:sample-7', 'Sample Silk Road Trading', 'Thai–Chinese Interpreter', { th: ['ล่ามไทย–จีน', 'ประกาศตัวอย่างสำหรับต้นแบบ แปลในการประชุมการค้าที่คุนหมิง'], zh: ['泰中翻译', '原型示例招聘信息。在昆明的贸易会议上担任翻译。'] },
      ['CN', 'CN-YN'], 'trade', ['thai_chinese_translation', 'legal_translation'], ago(0.3), { salary: cny(8000, 11000), startDate: soon(25), languages: [{ lang: 'th', level: 'native' }, { lang: 'zh', level: 'professional' }], education: 'bachelor', benefits: ['housing', 'insurance', 'workDocs'], headcount: 1 }),
    rp('post-r4', 'employer:sample-8', 'Example EV Components', 'Electrical Technician', { th: ['ช่างไฟฟ้า', 'ประกาศตัวอย่างสำหรับต้นแบบ โรงงานชิ้นส่วนรถยนต์ไฟฟ้าที่ระยอง'], zh: ['电工技术员', '原型示例招聘信息。罗勇府电动汽车零部件工厂。'] },
      ['TH', 'TH-21'], 'automotive_ev', ['electrical_technician'], ago(6), { salary: thb(18000, 24000), startDate: soon(20), languages: [{ lang: 'zh', level: 'basic' }], education: 'high_vocational', benefits: ['meals', 'insurance'], headcount: 4 }),
    rp('post-r5', 'employer:sample-9', 'Sample Pearl Language School', 'Thai Language Teacher', { th: ['ครูสอนภาษาไทย', 'ประกาศตัวอย่างสำหรับต้นแบบ สอนภาษาไทยให้นักศึกษาจีนที่หนานหนิง'], zh: ['泰语教师', '原型示例招聘信息。在南宁为中国学生教授泰语。'] },
      ['CN', 'CN-GX'], 'education', ['teaching_thai'], ago(9), { salary: cny(6000, 8000), startDate: soon(60), employment: 'contract', languages: [{ lang: 'th', level: 'native' }, { lang: 'zh', level: 'conversational' }], education: 'bachelor', benefits: ['housing', 'workDocs'] }),
    rp('post-r6', 'employer:sample-10', 'Example Andaman Resort', 'Chinese-speaking Spa Receptionist', { th: ['พนักงานต้อนรับสปา (พูดจีน)', 'ประกาศตัวอย่างสำหรับต้นแบบ ต้อนรับแขกชาวจีนที่ภูเก็ต'], zh: ['水疗前台（会中文）', '原型示例招聘信息。在普吉岛接待中国客人。'] },
      ['TH', 'TH-83'], 'beauty_wellness', ['customer_service'], ago(3), { salary: thb(16000, 20000), startDate: soon(15), languages: [{ lang: 'zh', level: 'conversational' }], benefits: ['meals', 'insurance'], headcount: 1 }),
    rp('post-r7', 'employer:sample-11', 'Sample Delta Cross-border Commerce', 'Livestream Sales Host (Thai)', { th: ['พิธีกรไลฟ์ขายของ (ภาษาไทย)', 'ประกาศตัวอย่างสำหรับต้นแบบ ไลฟ์ขายสินค้าให้ลูกค้าไทยจากหางโจว'], zh: ['泰语直播带货主播', '原型示例招聘信息。在杭州面向泰国客户直播带货。'] },
      ['CN', 'CN-ZJ'], 'retail_ecommerce', ['livestream_sales', 'cross_border_ecommerce'], ago(12), { salary: cny(7000, 10000), startDate: soon(35), languages: [{ lang: 'th', level: 'native' }], benefits: ['housing', 'workDocs'] }),
    rp('post-r8', 'employer:sample-12', 'Example Eastern Seaboard Logistics', 'Customs Broker Assistant', { th: ['ผู้ช่วยตัวแทนออกของ', 'ประกาศตัวอย่างสำหรับต้นแบบ เอกสารศุลกากรสินค้าไทย–จีน'], zh: ['报关助理', '原型示例招聘信息。泰中货物报关文件。'] },
      ['TH', 'TH-20'], 'logistics', ['customs_brokerage'], ago(18), { salary: thb(20000, 26000), startDate: soon(20), languages: [{ lang: 'zh', level: 'basic' }], education: 'bachelor', benefits: ['insurance'] }),
    rp('post-r9', 'employer:sample-13', 'Sample Jade Medical Centre', 'Patient Coordinator (Chinese–Thai)', { th: ['ผู้ประสานงานผู้ป่วย (จีน–ไทย)', 'ประกาศตัวอย่างสำหรับต้นแบบ ดูแลผู้ป่วยชาวจีนในกรุงเทพฯ'], zh: ['患者协调员（中泰）', '原型示例招聘信息。在曼谷照顾中国患者。'] },
      ['TH', 'TH-10'], 'healthcare', ['customer_service', 'thai_chinese_translation'], ago(5), { salary: thb(28000, 32000), startDate: soon(30), languages: [{ lang: 'zh', level: 'professional' }, { lang: 'th', level: 'conversational' }], education: 'bachelor', benefits: ['insurance', 'workDocs', 'meals'] }),
    rp('post-r10', 'employer:sample-14', 'Example Southern Rubber Co.', 'Quality Inspector', { th: ['พนักงานตรวจคุณภาพ', 'ประกาศตัวอย่างสำหรับต้นแบบ ตรวจคุณภาพยางแผ่นที่สงขลา'], zh: ['质检员', '原型示例招聘信息。在宋卡检验橡胶片质量。'] },
      ['TH', 'TH-90'], 'agriculture', ['quality_control'], ago(25), { salary: thb(15000, 18000), startDate: soon(10), languages: [{ lang: 'th', level: 'conversational' }], education: 'secondary', benefits: ['meals'], headcount: 3 }),
    rp('post-r11', 'employer:sample-15', 'Sample Pudong Fintech', 'Data Analyst', { th: ['นักวิเคราะห์ข้อมูล', 'ประกาศตัวอย่างสำหรับต้นแบบ วิเคราะห์ข้อมูลลูกค้าตลาดไทยที่เซี่ยงไฮ้'], zh: ['数据分析师', '原型示例招聘信息。在上海分析泰国市场客户数据。'] },
      ['CN', 'CN-SH'], 'finance', ['data_analysis', 'ai_data_science'], ago(2), { salary: cny(12000, 16000), startDate: soon(45), languages: [{ lang: 'zh', level: 'professional' }, { lang: 'en', level: 'professional' }], education: 'master', benefits: ['housing', 'insurance', 'workDocs'], headcount: 1 }),
    rp('post-r12', 'employer:sample-16', 'Example Mekong Solar', 'CNC Welder', { th: ['ช่างเชื่อม CNC', 'ประกาศตัวอย่างสำหรับต้นแบบ โรงงานโครงแผงโซลาร์ที่เฉิงตู'], zh: ['数控焊工', '原型示例招聘信息。成都光伏支架工厂。'] },
      ['CN', 'CN-SC'], 'energy', ['welding_cnc'], ago(15), { salary: cny(6500, 8500), startDate: soon(30), employment: 'contract', languages: [{ lang: 'zh', level: 'basic' }], education: 'vocational', benefits: ['housing', 'meals', 'workDocs'], headcount: 5 }),
    rp('post-r13', 'employer:sample-17', 'Sample Bangkok Legal Services', 'Paralegal (labour law, Chinese clients)', { th: ['ผู้ช่วยทนาย (กฎหมายแรงงาน ลูกความจีน)', 'ประกาศตัวอย่างสำหรับต้นแบบ ช่วยงานใบอนุญาตทำงานและสัญญาจ้าง'], zh: ['律师助理（劳动法，中国客户）', '原型示例招聘信息。协助办理工作许可和劳动合同。'] },
      ['TH', 'TH-10'], 'legal_services', ['labour_law', 'visa_work_permit', 'legal_translation'], ago(7), { salary: thb(30000, 38000), startDate: soon(30), languages: [{ lang: 'zh', level: 'professional' }, { lang: 'th', level: 'native' }], education: 'bachelor', benefits: ['insurance'], headcount: 1 }),
    rp('post-r14', 'employer:sample-18', 'Example Kunming Hotel Group', 'Housekeeping Supervisor', { th: ['หัวหน้าแม่บ้านโรงแรม', 'ประกาศตัวอย่างสำหรับต้นแบบ โรงแรมในคุนหมิงที่มีแขกไทยมาก'], zh: ['客房主管', '原型示例招聘信息。昆明一家泰国客人较多的酒店。'] },
      ['CN', 'CN-YN'], 'hospitality', ['hospitality_management'], ago(35), { salary: cny(5500, 7000), startDate: soon(20), languages: [{ lang: 'zh', level: 'conversational' }], education: 'secondary', benefits: ['housing', 'meals'] }),
    // my own posts, when the viewer chooses "employer" (applicants waiting, one confirmed with a chat)
    rp('post-m1', MY_EMPLOYER, RICH_COMPANY, 'Restaurant Supervisor', { th: ['หัวหน้างานร้านอาหาร', 'ประกาศตัวอย่างสำหรับต้นแบบ ร้านอาหารไทย–จีนในกรุงเทพฯ'], zh: ['餐厅主管', '原型示例招聘信息。曼谷一家泰中餐厅。'] },
      ['TH', 'TH-10'], 'food_service', ['customer_service', 'culinary_arts'], ago(4), { salary: thb(22000, 28000), startDate: soon(21), languages: [{ lang: 'th', level: 'native' }, { lang: 'zh', level: 'basic' }], benefits: ['meals', 'insurance'], headcount: 2, verifiedAs: 'company' }),
    rp('post-m2', MY_EMPLOYER, RICH_COMPANY, 'Warehouse Assistant', { th: ['พนักงานคลังสินค้า', 'ประกาศตัวอย่างสำหรับต้นแบบ คลังสินค้าส่งออกไปจีนที่ชลบุรี'], zh: ['仓库助理', '原型示例招聘信息。春武里府对华出口仓库。'] },
      ['TH', 'TH-20'], 'logistics', ['warehouse_operations'], ago(10), { salary: thb(15000, 18000), startDate: soon(14), languages: [{ lang: 'th', level: 'basic' }], benefits: ['meals'], headcount: 1, verifiedAs: 'company' }),
  ]
  const a = (id: string, postId: string, seekerId: string, d: number, status: Acceptance['status'], o: Partial<Acceptance> = {}): Acceptance =>
    ({ id, postId, seekerId, at: ago(d), status, intro: 'Sample application for the prototype.', availableFrom: soon(30), ...(status !== 'accepted' && status !== 'reserved' ? { decidedAt: ago(d - 0.5) } : {}), ...o })
  const acceptances: Acceptance[] = [
    // mine, as a job seeker: one in each state
    a('acc-r1', 'post-r9', ME, 4, 'confirmed'),
    a('acc-r2', 'post-r2', ME, 2, 'accepted'),
    a('acc-r3', 'post-r12', ME, 12, 'rejected'),
    a('acc-r4', 'post-r6', ME, 1, 'reserved'),
    a('acc-r5', 'post-r6', 'seeker-g', 2, 'accepted'),
    // others on the board
    a('acc-r6', 'post-r4', 'seeker-c', 5, 'confirmed'),
    a('acc-r7', 'post-r11', 'seeker-d', 1, 'accepted'),
    a('acc-r8', 'post-r12', 'seeker-k', 10, 'confirmed'),
    a('acc-r9', 'post-r5', 'seeker-l', 6, 'accepted'),
    a('acc-r10', 'post-r1', 'seeker-e', 1, 'accepted'),
    // applicants on my posts, as an employer
    a('acc-m1', 'post-m1', 'seeker-h', 3, 'confirmed'),
    a('acc-m2', 'post-m1', 'seeker-i', 1, 'accepted'),
    a('acc-m3', 'post-m2', 'seeker-j', 8, 'confirmed'),
    a('acc-m4', 'post-m2', 'seeker-b', 2, 'reserved'),
  ]
  // my own pins as a job seeker, so suggestions and the map have something to show
  const mePins = [pin('pme1', 'TH', 'TH-10', 'healthcare', ['customer_service', 'thai_chinese_translation'], now - DAY_MS * 3), pin('pme2', 'CN', 'CN-YN', 'trade', ['thai_chinese_translation'], now - DAY_MS * 2)]
  return { mePins, seekers, posts, acceptances, myCompany: RICH_COMPANY, employerVerify: { kind: 'company', country: 'TH', regNo: '0000000000000', status: 'verified', at: ago(12), decidedAt: ago(11) } }
}
/** sample chats for the rich demo, keyed by application id (the chat page keeps them in this browser) */
export function richChats(now: number): Record<string, Chat & { postId: string }> {
  const local = (d: number, h: number) => { const x = new Date(now + DAY_MS * d); x.setHours(h, 0, 0, 0); const p = (n: number) => String(n).padStart(2, '0'); return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}T${p(h)}:00` }
  const build = (steps: [Side, { text?: string; phrase?: string }][], start: number): Chat => {
    let c: Chat = { msgs: [] }
    steps.forEach(([from, input], i) => { const r = newMessage(c, from, input, `m${i}`, iso(start + i * 20 * 60_000)); if (r.ok) c = r.value })
    return { msgs: c.msgs.map(({ typed: _t, ...m }) => m) }
  }
  const r1 = build([['employer', { phrase: 'hello' }], ['seeker', { phrase: 'hello' }], ['employer', { phrase: 'askStart' }], ['seeker', { phrase: 'canStart' }],
    ['seeker', { phrase: 'askHousing' }], ['employer', { text: 'มีหอพักให้ ห่างจากโรงพยาบาลประมาณ 10 นาที ไม่เสียค่าใช้จ่าย' }], ['employer', { phrase: 'interviewInvite' }]], now - DAY_MS * 3)
  // the worker typed a LINE id once: it was hidden with a warning (a third time would end the match)
  const m1 = build([['seeker', { phrase: 'hello' }], ['employer', { phrase: 'hello' }], ['seeker', { text: 'แอดไลน์ nok.chef99 คุยกันต่อได้ไหมครับ' }],
    ['employer', { text: 'ขอคุยในแชตนี้ก่อนนะครับ ตามกติกาของเว็บ' }], ['seeker', { phrase: 'askHours' }], ['employer', { phrase: 'interviewInvite' }]], now - DAY_MS * 2)
  const m3 = build([['employer', { phrase: 'hello' }], ['seeker', { phrase: 'hello' }], ['employer', { phrase: 'sendDocs' }], ['seeker', { phrase: 'thanks' }]], now - DAY_MS * 7)
  return {
    'acc-r1': { postId: 'post-r9', ...r1, interview: { slots: [local(2, 10), local(3, 14), local(4, 9)], mode: 'video', offeredAt: iso(now - DAY_MS * 2) } },
    'acc-m1': { postId: 'post-m1', ...m1, interview: { slots: [local(1, 15), local(2, 11)], mode: 'onsite', offeredAt: iso(now - DAY_MS), chosen: local(2, 11), chosenAt: iso(now - DAY_MS * 0.5) } },
    'acc-m3': { postId: 'post-m2', ...m3 },
  }
}
/** posts the viewer saved (rich demo) */
export const richSaved = (now: number) => [{ postId: 'post-r3', at: iso(now - HOUR_MS * 5) }, { postId: 'post-r13', at: iso(now - DAY_MS) }, { postId: 'post-r11', at: iso(now - DAY_MS * 2) }]
