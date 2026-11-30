// Reports made on purpose to harm (29 Nov 2026: the blueprint's "false report / harassment" had no consequence; SQL 0029).
// Every message is [th, zh, en].
import type { Msg } from './common.js'

export const false30 = {
  'sd.k.false_report': ['ทีมงานยืนยันว่าตั้งใจแจ้งเท็จเพื่อกลั่นแกล้ง', '团队确认为故意虚假举报', 'The team confirmed a report was deliberately false, made to harm someone'],
  'fr.btn': ['ตั้งใจแจ้งเท็จ (ให้ใบเตือน)', '故意虚假举报（警告）', 'Deliberately false (warning)'],
  'fr.d': ['ใช้เฉพาะเมื่อมีหลักฐานว่าผู้แจ้งตั้งใจกลั่นแกล้ง ถ้าแค่หลักฐานไม่พอหรือยังไม่แน่ใจ ให้ปิดเรื่องตามปกติ ผู้แจ้งจะไม่เสียอะไร คนที่เดือดร้อนจริงต้องไม่กลัวที่จะแจ้ง', '仅在有证据表明举报人故意骚扰时使用。如只是证据不足或不确定，请按正常方式结案，举报人不受影响。真正受害的人不应害怕举报。', 'Use this only when there is evidence the reporter meant to harm. If the evidence is just not enough, or you are unsure, close it the usual way: the reporter loses nothing. People in real trouble must never be afraid to report.'],
  'fr.confirm': ['ยืนยันไหม: ผู้แจ้งจะได้ใบเตือน 1 ใบ และชี้แจงต่อทีมได้', '确定吗？举报人将收到 1 次警告，并可向团队说明', 'Confirm: the reporter gets 1 warning and can explain to the team'],
  'fr.yes': ['ยืนยัน ให้ใบเตือน', '确认，给予警告', 'Confirm, give a warning'],
  'fr.no': ['ยกเลิก', '取消', 'Cancel'],
  'fr.fail': ['บันทึกไม่ได้: ต้องรัน SQL 0029 ก่อน หรือรายงานนี้ถูกตัดสินไปแล้ว', '无法保存：需先运行 SQL 0029，或此举报已处理', 'Could not save: SQL 0029 must be run first, or this report was already decided'],
  'fr.each': ['รายงานแต่ละรายการ', '逐条举报', 'Each report'],
  'fr.from.post': ['จากรายงานประกาศ', '来自招聘信息举报', 'from a post report'],
  'fr.from.chat': ['จากรายงานแชต', '来自聊天举报', 'from a chat report'],
  'fr.from.complaint': ['จากเรื่องร้องเรียน', '来自投诉', 'from a complaint'],
  'fr.marked': ['ตั้งใจแจ้งเท็จ', '故意虚假', 'Deliberately false'],
  'cr.st.false': ['แจ้งเท็จโดยเจตนา', '故意虚假', 'Deliberately false'],
  'cr.say.false': ['ทีมงานตรวจแล้วพบว่าเรื่องนี้แจ้งเท็จโดยเจตนา บัญชีได้รับใบเตือน 1 ใบ ถ้าไม่เห็นด้วย ชี้แจงได้ที่หน้าโปรไฟล์', '团队核查后认定此投诉为故意虚假，账号收到 1 次警告。如有异议，可在个人资料页说明。', 'The team found this complaint was deliberately false; the account got 1 warning. If you disagree, explain on your profile page.'],
} as const satisfies Record<string, Msg>
