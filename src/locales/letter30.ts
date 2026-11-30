// The team's letter to an agency when a complaint is passed on (29 Nov 2026: "forwarded" was only a status). The letter keys are
// read in the agency's language (Thai or Chinese); the button keys in the reader's. Every message is [th, zh, en].
import type { Msg } from './common.js'

export const letter30 = {
  /* the team's buttons */
  'lt.btn': ['หนังสือส่งหน่วยงาน', '转交机构函', 'Letter to the agency'],
  'lt.d': ['ระบบไม่ส่งให้เอง: ทีมคัดลอกหรือบันทึกหนังสือนี้ ส่งทางช่องทางของหน่วยงาน (อีเมล เว็บร้องเรียน หรือยื่นที่สำนักงาน) แล้วจึงกด "ส่งต่อหน่วยงาน" หนังสือไม่มีชื่อหรือช่องทางติดต่อของลูกจ้าง จะส่งเพิ่มเมื่อลูกจ้างยินยอมเท่านั้น', '系统不会自动发送：团队复制或保存此函，通过机构自己的渠道（邮件、投诉网站或到办公室）提交，然后再点“转交机构”。函中不含员工姓名或联系方式，仅在员工同意后另行提供', 'Nothing is sent by the system: the team copies or saves this letter, sends it through the agency’s own channel (email, complaint website or in person), then presses “Pass to the agency”. The letter does not include the worker’s name or contact details; those go only with the worker’s consent.'],
  'lt.for': ['ถึง', '致', 'To'],
  'lt.copy': ['คัดลอก', '复制', 'Copy'],
  'lt.copied': ['คัดลอกแล้ว', '已复制', 'Copied'],
  'lt.save': ['บันทึกเป็นไฟล์', '保存为文件', 'Save as a file'],
  'lt.inLang': ['ภาษาของหน่วยงาน: {l}', '机构语言：{l}', 'In the agency’s language: {l}'],

  /* the letter (read in the agency's language) */
  'lt.title': ['หนังสือแจ้งเรื่องร้องเรียนด้านแรงงาน', '劳动投诉转交函', 'Labour complaint referral'],
  'lt.to': ['เรียน {agency} ({province})', '致：{agency}（{province}）', 'To: {agency} ({province})'],
  'lt.from': ['จาก ทีมดูแลผู้ใช้ C.A.L.L. แพลตฟอร์มจัดหางานไทย–จีน', '发件人：C.A.L.L. 用户支持团队（泰中招聘平台）', 'From: the C.A.L.L. user care team (Thai–Chinese job platform)'],
  'lt.date': ['วันที่ {d}', '日期：{d}', 'Date: {d}'],
  'lt.ref': ['เลขอ้างอิง {ref}', '编号：{ref}', 'Reference: {ref}'],
  'lt.urgent': ['เรื่องเร่งด่วน: อาจมีอันตรายต่อชีวิตหรือเสรีภาพของลูกจ้าง ขอให้ดำเนินการโดยเร็ว', '紧急：员工的生命或人身自由可能受到威胁，请尽快处理', 'Urgent: the worker’s life or freedom may be at risk; please act quickly.'],
  'lt.body': ['C.A.L.L. ได้รับเรื่องร้องเรียนจากลูกจ้างที่หางานผ่านแพลตฟอร์ม ตามรายละเอียดด้านล่าง จึงขอส่งเรื่องให้ท่านพิจารณาตรวจสอบตามอำนาจหน้าที่', 'C.A.L.L. 收到一名通过本平台求职的员工的投诉，详情如下，特转交贵单位依职权核查处理。', 'C.A.L.L. received the complaint below from a worker who found the job through the platform, and refers it to you to look into within your powers.'],
  'lt.problem': ['เรื่อง', '事项', 'Matter'],
  'lt.when': ['วันที่แจ้ง', '投诉日期', 'Reported on'],
  'lt.where': ['พื้นที่', '地区', 'Area'],
  'lt.loc': ['พิกัดที่ลูกจ้างแชร์', '员工分享的位置', 'Location the worker shared'],
  'lt.evidence': ['หลักฐานที่ลูกจ้างมี', '员工持有的证据', 'Evidence the worker has'],
  'lt.evidence.none': ['ยังไม่มีหลักฐานเป็นเอกสาร', '暂无书面证据', 'No documents yet'],
  'lt.note': ['คำบอกเล่าของลูกจ้าง', '员工陈述', 'The worker’s account'],
  'lt.score': ['ระดับความน่าเชื่อจากข้อมูลในระบบ (หลักฐาน เคส การรายงานตัว): {n}/100', '依据平台记录（证据、个案、回访）评估的可信度：{n}/100', 'Credibility from the platform’s records (evidence, case, check-ins): {n}/100'],
  'lt.contact': ['ข้อมูลติดต่อของผู้ร้องและสำเนาหลักฐาน: ทีม C.A.L.L. จะส่งให้เมื่อผู้ร้องยินยอม ท่านติดต่อกลับทีมได้ทางช่องทางที่ได้รับหนังสือนี้', '投诉人的联系方式及证据副本：经投诉人同意后，C.A.L.L. 团队将另行提供。贵单位可通过收到本函的渠道联系团队。', 'The worker’s contact details and copies of the evidence: the C.A.L.L. team sends them once the worker agrees. You can reach the team through the channel this letter came by.'],
  'lt.line': ['สายด่วนของหน่วยงาน (ให้ลูกจ้างโทรเองได้): {n}', '机构热线（员工也可自行拨打）：{n}', 'The agency’s hotline (the worker can also call it): {n}'],
  'lt.sign': ['ขอแสดงความนับถือ\nทีมดูแลผู้ใช้ C.A.L.L.', '此致\nC.A.L.L. 用户支持团队', 'Yours faithfully,\nThe C.A.L.L. user care team'],
} as const satisfies Record<string, Msg>
