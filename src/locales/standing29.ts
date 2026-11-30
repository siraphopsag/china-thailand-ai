// Stars, warnings, appeals, cancelled posts and reported chat messages (owner, 29 Nov 2026: the purple stars of the blueprint;
// "credit like the stars of a food-delivery app, given only by people who worked together"). Every message is [th, zh, en].
import type { Msg } from './common.js'

export const standing29 = {
  /* stars */
  'sd.new': ['ใหม่', '新', 'New'],
  'sd.newN': ['ใหม่ · {n} รีวิว', '新 · {n} 条评价', 'New · {n} reviews'],
  'sd.newHint': ['จะแสดงคะแนนเฉลี่ยเมื่อมีครบ 3 รีวิว', '满 3 条评价后显示平均分', 'The average shows once there are 3 reviews'],
  'sd.blind': ['ดาวมาจากคนที่ทำงานด้วยกันจริงเท่านั้น และแสดงเมื่อทั้งสองฝ่ายรีวิวแล้ว หรือหลังผ่านไป 14 วัน', '星级只来自真正共事过的人，双方都评价后或 14 天后才显示', 'Stars come only from people who really worked together, and show once both sides have reviewed, or after 14 days'],

  /* my standing */
  'sd.h': ['สถานะบัญชีของฉัน', '我的账号状态', 'My account standing'],
  'sd.stars.emp': ['ดาวจากลูกจ้าง', '来自员工的星级', 'Stars from workers'],
  'sd.stars.wrk': ['ดาวจากนายจ้าง', '来自雇主的星级', 'Stars from employers'],
  'sd.warn': ['ใบเตือน', '警告', 'Warnings'],
  'sd.warnN': ['{n} / 3 ใบ ใน 180 วัน', '180 天内 {n} / 3 次', '{n} of 3 in 180 days'],
  'sd.warn.none': ['ยังไม่มีใบเตือน', '暂无警告', 'No warnings'],
  'sd.warn.d': ['ใบเตือนแยกจากดาว ครบ 3 ใบใน 180 วัน ทีมงานจะตรวจบัญชี และอาจระงับบัญชีได้ ไม่มีการระงับอัตโนมัติ', '警告与星级分开计算。180 天内满 3 次，团队会审核账号并可能暂停，系统不会自动暂停', 'Warnings are separate from stars. With 3 in 180 days the team reviews the account and may suspend it; nothing is suspended automatically.'],
  'sd.k.chat_contact': ['ส่งช่องทางติดต่อในแชตจนถูกยกเลิกการจับคู่', '在聊天中发送联系方式导致匹配被取消', 'Contact details in the chat ended a match'],
  'sd.k.post_cancelled': ['ประกาศถูกยกเลิก (แชตผิดกฎครบ 3 การจับคู่)', '招聘信息被取消（3 次匹配因聊天违规结束）', 'A post was cancelled (3 matches ended by chat violations)'],
  'sd.k.post_removed': ['ทีมงานลบประกาศ', '团队删除了招聘信息', 'The team removed a post'],
  'sd.k.chat_illegal': ['ทีมงานยืนยันว่าข้อความในแชตผิดกฎหมาย', '团队确认聊天内容违法', 'The team confirmed a chat message as illegal'],
  'sd.review': ['บัญชีนี้อยู่ในรายการที่ทีมงานกำลังตรวจ คุณชี้แจงได้ด้านล่าง', '此账号正在团队审核名单中，您可以在下方说明', 'This account is on the team’s review list. You can explain below.'],
  'sd.suspended': ['บัญชีถูกระงับ ลงประกาศ ปักหมุด และสมัครงานไม่ได้ ติดต่อทีมงานได้ด้วยคำชี้แจงด้านล่าง', '账号已被暂停，无法发布、标记或申请。可通过下方说明联系团队', 'This account is suspended: no posting, pinning or applying. Send the team an explanation below.'],
  'sd.appeal': ['ชี้แจงต่อทีมงาน', '向团队说明', 'Explain to the team'],
  'sd.appeal.d': ['ถ้าคิดว่าได้ดาวต่ำหรือใบเตือนไม่เป็นธรรม เล่าให้ทีมงานฟัง (10–500 ตัวอักษร ห้ามใส่เบอร์ อีเมล หรือลิงก์)', '如认为星级或警告不公平，请告诉团队（10–500 字，勿填电话、邮箱或链接）', 'If you think a low rating or a warning is unfair, tell the team (10–500 characters, no phone, email or link).'],
  'sd.appeal.send': ['ส่งคำชี้แจง', '提交说明', 'Send'],
  'sd.appeal.sent': ['ส่งคำชี้แจงแล้ว ทีมงานจะอ่านก่อนตัดสินใจ', '已提交，团队会在决定前阅读', 'Sent. The team reads it before deciding.'],
  'sd.appeal.short': ['ช่วยเล่าอย่างน้อย 10 ตัวอักษร', '请至少写 10 个字', 'Please write at least 10 characters'],
  'sd.appeal.contact': ['คำชี้แจงต้องไม่มีเบอร์ อีเมล หรือลิงก์', '说明中不能包含电话、邮箱或链接', 'No phone, email or link, please'],
  'sd.appeal.many': ['มีคำชี้แจงที่รอทีมงานอ่านครบ 3 ข้อแล้ว', '已有 3 条说明等待团队阅读', 'You already have 3 explanations waiting'],
  'sd.appeal.open': ['คำชี้แจงที่รอทีมงานอ่าน: {n}', '等待团队阅读的说明：{n}', 'Explanations waiting: {n}'],

  /* posts */
  'sd.cancelled': ['ยกเลิกแล้ว', '已取消', 'Cancelled'],
  'sd.cancelled.d': ['ประกาศนี้ถูกยกเลิก เพราะแชตผิดกฎจนจบการจับคู่ครบ 3 ครั้ง ทีมงานคืนประกาศให้ได้ถ้าตรวจแล้วไม่มีปัญหา', '由于聊天违规导致 3 次匹配结束，此招聘信息已被取消。团队审核无问题后可恢复', 'This post was cancelled because chat violations ended 3 matches. The team can bring it back if all is well.'],

  /* chat */
  'sd.risk': ['ระวัง: ข้อความนี้อาจผิดกฎหมาย', '注意：此消息可能违法', 'Careful: this message may be illegal'],
  'sd.risk.passport': ['ขอเก็บหรือยึดพาสปอร์ต/บัตร', '要求保管或扣押护照/证件', 'Keeping your passport or ID'],
  'sd.risk.fee': ['เรียกเงิน ค่าหัวคิว เงินประกัน หรือหนี้', '索要中介费、押金或让人背债', 'Asking for fees, a deposit or a debt'],
  'sd.risk.confine': ['ห้ามออกจากที่พักหรือที่ทำงาน', '不准离开住处或工作场所', 'Not letting you leave'],
  'sd.risk.scam': ['งานสแกมเมอร์ พนันออนไลน์ หรือหลอกลวง', '诈骗、网络赌博类工作', 'Scam or online-gambling work'],
  'sd.risk.threat': ['ข่มขู่หรือบังคับ', '威胁或强迫', 'Threats or force'],
  'sd.risk.other': ['อื่น ๆ', '其他', 'Other'],
  'sd.risk.do': ['อย่าส่งเงินหรือเอกสาร และรายงานให้ทีมงานดู', '不要转账或交出证件，并向团队举报', 'Do not send money or papers; report it to the team'],
  'sd.report': ['รายงานข้อความนี้', '举报此消息', 'Report this message'],
  'sd.reported': ['รายงานแล้ว ทีมงานจะตรวจ', '已举报，团队会审核', 'Reported — the team will check'],
  'sd.report.d': ['ข้อความนี้จะถูกส่งให้ทีมงานอ่าน (ปกติทีมงานอ่านแชตไม่ได้)', '此消息将发送给团队阅读（团队平时无法阅读聊天）', 'This message will be sent to the team (the team cannot read chats otherwise)'],

  /* back office */
  'm.adm.tab.standing': ['บัญชีและแชต', '账号与聊天', 'Accounts & chats'],
  'sd.adm.tab': ['บัญชีที่ต้องตรวจ', '待审核账号', 'Accounts to check'],
  'sd.adm.d': ['บัญชีที่มีใบเตือนครบ 3 ใบใน 180 วัน ดาวเฉลี่ยต่ำกว่า 2.5 (ตั้งแต่ 3 รีวิว) หรือส่งคำชี้แจงมา ระบบไม่ระงับเอง ทีมงานเป็นคนตัดสิน', '180 天内有 3 次警告、平均星级低于 2.5（至少 3 条评价）或提交了说明的账号。系统不自动暂停，由团队决定', 'Accounts with 3 warnings in 180 days, an average under 2.5 (from 3 reviews) or an explanation waiting. Nothing is automatic: the team decides.'],
  'sd.adm.none': ['ยังไม่มีบัญชีที่ต้องตรวจ', '暂无待审核账号', 'No accounts to check'],
  'sd.adm.seen': ['อ่านคำชี้แจงแล้ว', '已阅读说明', 'Explanation read'],
  'sd.adm.suspend': ['ระงับบัญชี', '暂停账号', 'Suspend'],
  'sd.adm.restore': ['คืนสถานะบัญชี', '恢复账号', 'Restore'],
  'sd.adm.suspended': ['ถูกระงับอยู่', '已暂停', 'Suspended'],
  'sd.adm.suspend.confirm': ['ระงับบัญชีนี้ไหม? ลงประกาศ ปักหมุด และสมัครงานไม่ได้ ประกาศของบัญชีนี้จะถูกซ่อน บัญชียังอยู่ในรายการนี้ และกด "คืนสถานะบัญชี" ได้ทุกเมื่อ', '要暂停此账号吗？将无法发布、标记或申请，其招聘信息会被隐藏。账号仍留在此列表中，可随时点“恢复账号”。', 'Suspend this account? It cannot post, pin or apply, and its posts are hidden. It stays on this list and can be restored at any time.'],
  'sd.adm.restore.confirm': ['คืนสถานะบัญชีนี้ไหม? ใช้งานได้ตามปกติ และประกาศที่ซ่อนเพราะการระงับจะกลับมา (ยกเว้นประกาศที่รอทีมตรวจ ถูกยกเลิก หรือมีรายงานค้าง)', '要恢复此账号吗？将恢复正常使用，因暂停而隐藏的招聘信息会重新显示（待审核、已取消或仍有举报的除外）。', 'Restore this account? It works as usual again, and posts hidden by the suspension come back (except those held for review, cancelled or still reported).'],
  'sd.adm.reports': ['ข้อความแชตที่ถูกรายงาน', '被举报的聊天消息', 'Reported chat messages'],
  'sd.adm.reports.none': ['ยังไม่มีข้อความที่ถูกรายงาน', '暂无被举报的消息', 'No reported messages'],
  'sd.adm.uphold': ['ผิดจริง (ให้ใบเตือน)', '确认违规（警告）', 'Illegal (give a warning)'],
  'sd.adm.dismiss': ['ไม่ผิด', '未违规', 'Not illegal'],
  'sd.adm.ai': ['ให้ AI ช่วยอ่าน', '让 AI 协助阅读', 'Ask the AI to read it'],
  'sd.ai.strong': ['AI: น่าจะผิดกฎหมายชัดเจน', 'AI：很可能明显违法', 'AI: likely clearly illegal'],
  'sd.ai.mixed': ['AI: อาจผิด ควรถามเพิ่ม', 'AI：可能违法，建议进一步了解', 'AI: possibly; worth asking more'],
  'sd.ai.weak': ['AI: ไม่ชัดว่าผิด', 'AI：不明显违法', 'AI: not clearly illegal'],
  'sd.adm.demo': ['ในเวอร์ชันสาธิต รายการนี้มาจากข้อมูลในเบราว์เซอร์นี้เท่านั้น', '在演示版中，此列表仅来自本浏览器的数据', 'In the demo this list comes from this browser only'],
  'sd.adm.who': ['{name} · {role}', '{name} · {role}', '{name} · {role}'],
} as const satisfies Record<string, Msg>
