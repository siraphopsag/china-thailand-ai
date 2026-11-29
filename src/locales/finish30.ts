// Finishing what was left of the blueprint (owner, 29 Nov 2026: "cut everything that costs money; finish the rest"): the AI's
// check of received chat messages, the team's check of the Thai ID card photo, the agencies' official channels and passing on a
// complaint without evidence. Every message is [th, zh, en].
import type { Msg } from './common.js'

export const finish30 = {
  /* e-mail confirmation */
  'em.resend': ['ส่งอีเมลยืนยันอีกครั้ง', '重新发送确认邮件', 'Send the confirmation e-mail again'],
  'em.resent': ['ส่งอีเมลยืนยันแล้ว ดูในกล่องจดหมาย (และจดหมายขยะ)', '确认邮件已发送，请查看收件箱（及垃圾邮件）', 'Sent — check your inbox (and spam)'],

  /* the AI reads a received message with risk signals */
  'cc.strong': ['AI: ข้อความนี้น่าจะไม่ปลอดภัย', 'AI：此消息很可能不安全', 'AI: this message is likely unsafe'],
  'cc.mixed': ['AI: ข้อความนี้อาจไม่ปลอดภัย ควรถามให้ชัด', 'AI：此消息可能不安全，请问清楚', 'AI: this message may be unsafe; ask to be sure'],
  'cc.note': ['เป็นความเห็นของ AI ไม่ใช่คำตัดสิน ถ้าไม่แน่ใจ รายงานให้ทีมดู', '这是 AI 的看法，不是结论。如不确定，请举报给团队', 'This is the AI’s view, not a verdict. If unsure, report it to the team.'],

  /* Thai ID card photo checked by a person on the team */
  'tidr.send': ['ส่งรูปบัตรให้ทีมตรวจ', '把证件照片交给团队核查', 'Send the card photo to the team'],
  'tidr.send.d': ['ไม่บังคับ: ทีม C.A.L.L. ดูรูปด้านหน้าบัตรเพื่อยืนยันว่าเป็นบัตรจริง แล้วลบรูปทันทีที่ตรวจเสร็จ (เก็บไม่เกิน 30 วัน) ปิดเลขบัตรส่วนที่ไม่ใช่ 4 ตัวท้ายได้ก่อนส่ง', '可选：C.A.L.L. 团队查看证件正面以确认是真证件，核查完成后立即删除照片（最多保存 30 天）。发送前可遮住后 4 位以外的号码', 'Optional: a person on the C.A.L.L. team looks at the front of the card to confirm it is real, then deletes the photo as soon as the check is done (30 days at most). You may cover all but the last 4 digits first.'],
  'tidr.pick': ['เลือกรูปบัตร', '选择证件照片', 'Choose the card photo'],
  'tidr.pending': ['ส่งรูปแล้ว รอทีมตรวจ', '已发送，等待团队核查', 'Sent — waiting for the team'],
  'tidr.approved': ['ทีมตรวจรูปบัตรแล้ว: ผ่าน (ลบรูปแล้ว)', '团队已核查证件：通过（照片已删除）', 'Checked by the team: passed (photo deleted)'],
  'tidr.rejected': ['ทีมตรวจรูปบัตรแล้ว: ไม่ผ่าน ส่งรูปใหม่ได้ (ลบรูปเดิมแล้ว)', '团队已核查证件：未通过，可重新发送（原照片已删除）', 'Checked by the team: not passed — you can send a new photo (the old one was deleted)'],
  'tidr.fail': ['ส่งรูปไม่ได้ ลองอีกครั้ง (ต้องรัน SQL 0031 ก่อน)', '发送失败，请重试（需先运行 SQL 0031）', 'Could not send; try again (SQL 0031 must be run first)'],
  'tidr.demo': ['ในเวอร์ชันสาธิต รูปไม่ถูกส่งไปไหน', '演示版中照片不会发送到任何地方', 'In the demo the photo is not sent anywhere'],
  'tidr.adm.h': ['รูปบัตรประชาชนรอตรวจ', '待核查的身份证照片', 'Thai ID card photos to check'],
  'tidr.adm.d': ['ดูว่าเป็นบัตรจริง 4 ตัวท้ายตรงกับที่ผู้ใช้กรอก และรูปบนบัตรไม่ถูกแก้ ตัดสินแล้วรูปจะถูกลบทันที', '确认为真证件、后 4 位与填写一致、照片未被修改。作出决定后照片会立即删除', 'Check the card is real, the last 4 digits match what the person typed, and the photo is not edited. The photo is deleted as soon as you decide.'],
  'tidr.adm.none': ['ไม่มีรูปบัตรรอตรวจ', '暂无待核查的证件照片', 'No card photos to check'],
  'tidr.adm.last4': ['4 ตัวท้ายที่กรอก: {n}', '填写的后 4 位：{n}', 'Last 4 typed: {n}'],
  'tidr.adm.ok': ['ผ่าน', '通过', 'Pass'],
  'tidr.adm.no': ['ไม่ผ่าน', '不通过', 'Not pass'],

  /* the agency's own channel for the team's letter */
  'ag.channel': ['ช่องทางทางการของหน่วยงาน', '机构官方渠道', 'The agency’s official channel'],
  'ag.web': ['เว็บไซต์ทางการ', '官方网站', 'Official website'],
  'ag.call': ['โทร {n}', '拨打 {n}', 'Call {n}'],
  'ag.onlineOnly': ['เว็บแจ้งความออนไลน์รับเฉพาะคดีออนไลน์และการหลอกลวงทางเทคโนโลยี เรื่องอื่นต้องแจ้งที่สถานีตำรวจ', '网上报案仅受理网络及技术诈骗案件，其他案件须到派出所报案', 'The online police site takes only online and fraud cases; others go to the police station'],
  'ag.copyOpen': ['คัดลอกหนังสือและเปิดช่องทาง', '复制函件并打开渠道', 'Copy the letter and open the channel'],

  /* passing a complaint on when the worker cannot send evidence */
  'cr.team.noEvidence': ['ส่งต่อแม้ไม่มีหลักฐาน', '无证据也转交', 'Pass on without evidence'],
  'cr.team.noEvidence.d': ['ใช้เมื่อลูกจ้างส่งหลักฐานไม่ได้ (ถูกยึดโทรศัพท์ ไม่กล้าถ่าย ฯลฯ) หนังสือจะขอให้หน่วยงานเข้าตรวจและเก็บหลักฐานเอง', '用于员工无法提供证据时（手机被收走、不敢拍照等），函件会请机构上门核查并自行取证', 'For when the worker cannot send evidence (phone taken, afraid to take photos…): the letter asks the agency to inspect and collect evidence itself.'],
  'lt.noEvidence': ['ลูกจ้างไม่สามารถส่งหลักฐานได้อย่างปลอดภัย จึงขอให้ท่านเข้าตรวจสถานที่ทำงานและเก็บหลักฐานตามอำนาจหน้าที่', '员工无法安全地提供证据，特请贵单位依职权到工作场所核查并收集证据。', 'The worker cannot send evidence safely; we ask you to inspect the workplace and collect evidence within your powers.'],
  'cr.st.noEvidence': ['ส่งต่อโดยไม่มีหลักฐาน', '无证据转交', 'Passed on without evidence'],
} as const satisfies Record<string, Msg>
