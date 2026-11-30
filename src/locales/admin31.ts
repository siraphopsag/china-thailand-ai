// The back office made easier (owner, 29 Nov 2026: "make the admin pages easier to use"): everything the team must decide in one
// list, urgent first, with the decision buttons on each card; four tabs plus the demo tools. Every message is [th, zh, en].
import type { Msg } from './common.js'

export const admin31 = {
  'ad.sub': ['ทุกเรื่องที่ทีมต้องตัดสินรวมอยู่ในแท็บแรก เรื่องด่วนอยู่บนสุด', '团队需要处理的事项都在第一个标签页，紧急的排在最前', 'Everything the team must decide is in the first tab, urgent first'],
  'ad.tab.todo': ['งานที่ต้องทำ', '待办事项', 'To do'],
  'ad.tab.accounts': ['บัญชีผู้ใช้', '用户账号', 'Accounts'],
  'ad.tab.tools': ['เครื่องมือสาธิต', '演示工具', 'Demo tools'],
  'ad.urgent': ['ด่วน — ดูก่อน', '紧急——请先处理', 'Urgent — look first'],
  'ad.decide': ['รอตัดสิน', '待决定', 'Waiting for a decision'],
  'ad.none': ['ไม่มีงานค้าง ทุกเรื่องตัดสินแล้ว', '没有待办事项，所有事情都已处理', 'Nothing waiting: everything has been decided'],
  'ad.loading': ['กำลังโหลดงานของทีม…', '正在加载团队事项……', 'Loading the team’s work…'],

  /* what each card is */
  'ad.k.complaint': ['เรื่องร้องเรียน', '投诉', 'Complaint'],
  'ad.k.complaintUrgent': ['ร้องเรียน · ด่วน', '投诉 · 紧急', 'Complaint · urgent'],
  'ad.k.alert': ['เช็กอิน', '回访', 'Check-in'],
  'ad.k.postReport': ['รายงานประกาศ', '招聘信息举报', 'Post report'],
  'ad.k.held': ['ประกาศที่ AI พักไว้', 'AI 暂扣的招聘信息', 'Post held by the AI'],
  'ad.k.verify': ['ยืนยันนายจ้าง', '雇主认证', 'Employer verification'],
  'ad.k.account': ['บัญชีที่ต้องตรวจ', '需要检查的账号', 'Account to check'],
  'ad.k.chatReport': ['แชตที่ถูกรายงาน', '被举报的聊天', 'Reported chat message'],
  'ad.k.idPhoto': ['รูปบัตรประชาชน', '身份证照片', 'Thai ID card photo'],

  /* why the team should look, in one line */
  'ad.why.complaint': ['ลูกจ้างร้องเรียนผ่านระบบ อ่านแล้วเลือกส่งต่อหน่วยงาน ขอข้อมูลเพิ่ม หรือรับทราบ', '劳动者通过系统投诉：阅读后选择转交机构、要求补充信息或确认收到', 'A worker complained: read it, then pass it on, ask for more or acknowledge it'],
  'ad.why.missed': ['ลูกจ้างไม่ได้เช็กอินตามกำหนด ควรติดต่อเพื่อดูว่าปลอดภัย', '劳动者没有按时完成回访，请联系确认其是否安全', 'The worker missed a check-in: get in touch to make sure they are safe'],
  'ad.why.flag': ['ลูกจ้างตอบในเช็กอินว่ามีปัญหา เปิดเคสเพื่อดูรายละเอียด', '劳动者在回访中反映了问题，请打开个案查看', 'The worker reported a problem in a check-in: open the case'],
  'ad.why.silent': ['ลูกจ้างพิมพ์คำรหัส แปลว่าขอความช่วยเหลือโดยไม่ให้ใครรู้ ติดต่อทันที', '劳动者输入了暗语，表示在不被发现的情况下求助，请立即联系', 'The worker typed the secret word: a silent call for help. Act now'],
  'ad.why.postReport': ['มีคนรายงานว่าประกาศนี้น่าสงสัย ดูเหตุผลแล้วตัดสิน', '有人举报这条招聘信息可疑，查看原因后决定', 'People reported this post as suspicious: read why, then decide'],
  'ad.why.held': ['AI พักประกาศนี้ไว้ก่อนแสดง ดูแล้วเลือกแสดงหรือลบ', 'AI 在发布前暂扣了这条招聘信息，查看后放行或删除', 'The AI held this post before it went out: release or remove it'],
  'ad.why.verify': ['ตรวจเลขทะเบียนกับเว็บของรัฐก่อนอนุมัติ', '批准前请在政府网站核对注册号', 'Check the registration number on the government site before approving'],
  'ad.why.account': ['ใบเตือนครบ ดาวต่ำ หรือส่งคำชี้แจงมา อ่านคำชี้แจงก่อนตัดสิน', '警告已满、星级低或提交了说明，请先阅读说明再决定', 'Too many warnings, low stars or an explanation sent: read it before deciding'],
  'ad.why.chatReport': ['มีคนรายงานข้อความนี้ในแชต ดูว่าผิดจริงไหม', '有人举报了这条聊天消息，请判断是否确实违规', 'Someone reported this chat message: decide whether it breaks the rules'],
  'ad.why.idPhoto': ['ดูว่าเป็นบัตรจริงและ 4 ตัวท้ายตรงกัน ตัดสินแล้วรูปถูกลบทันที', '核对是否为真证件、后4位是否一致；决定后照片立即删除', 'Check the card is real and the last 4 digits match; the photo is deleted once you decide'],

  /* card lines and buttons */
  'ad.inCase': ['เคส: {job}', '个案：{job}', 'Case: {job}'],
  'ad.openCase': ['เปิดเคส', '打开个案', 'Open the case'],
  'ad.decideHere': ['อ่านเรื่องและตัดสิน', '阅读并决定', 'Read and decide'],
  'ad.seen': ['ดูแล้ว ซ่อนเรื่องนี้', '已查看，隐藏', 'Seen, hide it'],
  'ad.seenNote': ['"ดูแล้ว" ซ่อนเฉพาะในเครื่องนี้', '“已查看”只在这台设备上隐藏', '“Seen” hides it on this device only'],
  'ad.goAccounts': ['ไปตัดสินในแท็บบัญชีผู้ใช้', '到“用户账号”中决定', 'Decide in the Accounts tab'],
  'ad.appeals': ['ส่งคำชี้แจง {n} ข้อความ', '提交了 {n} 条说明', '{n} explanation(s) sent'],
  'ad.warnings': ['ใบเตือน {n} ใบ', '{n} 次警告', '{n} warning(s)'],
  'ad.saveFail': ['บันทึกไม่สำเร็จ ลองอีกครั้ง', '保存失败，请重试', 'Could not save: try again'],
  'ad.caseFlags': ['ร้องเรียน {c} · เตือน {a}', '投诉 {c} · 提醒 {a}', '{c} complaint(s) · {a} alert(s)'],
  'ad.tools.d': ['สถิติ นาฬิกาสาธิต และข้อมูลจำลอง สำหรับนำเสนอและทดสอบ ไม่ใช่งานประจำวันของทีม', '统计、演示时钟和模拟数据，用于展示和测试，不是团队的日常工作', 'Figures, the demo clock and simulated data for demos and tests, not the team’s daily work'],
} as const satisfies Record<string, Msg>
