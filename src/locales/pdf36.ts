// Saving as PDF (owner, 7 Dec 2026): the report form in two languages, the agency's and the worker's, saved as a PDF or printed;
// the contract's PDF and Word buttons work at every step, marked as a draft until the checks pass. Every message is [th, zh, en].
import type { Msg } from './common.js'

export const pdf36 = {
  'pd.draft': ['ร่าง: ยังไม่ผ่านการตรวจ ห้ามเซ็น', '草稿：尚未通过核查，请勿签署', 'Draft: not yet checked, do not sign'],
  'pd.draftNote': ['สัญญายังไม่ผ่านการตรวจ ไฟล์จึงมีคำว่า "ร่าง" กำกับ ใช้เก็บไว้ปรึกษาหรือเป็นหลักฐานได้ ต้องผ่านการตรวจก่อนจึงจะเซ็นได้', '合同尚未通过核查，文件会标注“草稿”，可留作咨询或证据；须通过核查后才能签署', 'The contract has not passed the checks, so the file is marked "Draft". Keep it for advice or as evidence; it can be signed only after the checks pass.'],
  'pd.inApp': ['แอปแชต (LINE, WeChat, Facebook) มักบันทึก PDF ไม่ได้ ให้กดเมนู ⋯ แล้วเลือกเปิดในเบราว์เซอร์ (Chrome หรือ Safari)', '聊天应用（LINE、微信、Facebook）内通常无法保存 PDF，请点击 ⋯ 菜单，选择在浏览器中打开（Chrome 或 Safari）', 'Chat apps (LINE, WeChat, Facebook) often cannot save PDFs: tap the ⋯ menu and choose to open the page in your browser (Chrome or Safari).'],
  'pd.lang.th': ['ภาษาไทย', '泰文', 'Thai'],
  'pd.lang.zh': ['ภาษาจีน', '中文', 'Chinese'],
  'pd.lang.en': ['ภาษาอังกฤษ', '英文', 'English'],

  'rp.pdf': ['บันทึกเป็น PDF หรือพิมพ์', '保存为 PDF 或打印', 'Save as PDF or print'],
  'rp.pdf.langs': ['ใบแจ้งเรื่องมี 2 ภาษา: {a} สำหรับหน่วยงาน และ {b} สำหรับคุณ ในหน้าต่างพิมพ์ เลือกเครื่องพิมพ์เป็น "บันทึกเป็น PDF"', '登记表有两种语言：{a}供部门阅读，{b}供您阅读。在打印窗口中选择“另存为 PDF”', 'The form is in two languages: {a} for the agency and {b} for you. In the print window, choose "Save as PDF" as the printer.'],
  'rp.doc.title': ['แบบแจ้งเรื่องร้องเรียนของแรงงาน', '劳动者投诉登记表', 'Worker complaint form'],
  'rp.doc.sub': ['จัดทำด้วย C.A.L.L. ในเครื่องของผู้แจ้ง เพื่อนำไปยื่นต่อหน่วยงาน', '由举报人使用 C.A.L.L. 在本人设备上制作，用于向部门提交', 'Made with C.A.L.L. on the reporter’s device, to hand to the agency'],
  'rp.doc.hotline': ['สายด่วน', '热线', 'Hotline'],
  'rp.doc.loc': ['ตำแหน่งที่ผู้แจ้งแชร์', '举报人共享的位置', 'Location shared by the reporter'],
  'rp.doc.have': ['☑ = ผู้แจ้งมีหลักฐานนี้แล้ว', '☑ = 举报人已有此证据', '☑ = the reporter already has this'],
  'rp.doc.noteOrig': ['ข้อความของผู้แจ้ง (ต้นฉบับ)', '举报人原文', 'The reporter’s own words (original)'],
  'rp.doc.noteTx': ['คำแปลโดย AI ให้ยึดต้นฉบับเป็นหลัก', 'AI 译文，以原文为准', 'AI translation; the original prevails'],
  'rp.doc.sign': ['ลงชื่อผู้แจ้ง', '举报人签名', 'Reporter’s signature'],
  'rp.doc.date': ['วันที่', '日期', 'Date'],
  'rp.tx.btn': ['แปลรายละเอียดของฉันด้วย AI', '用 AI 翻译我的说明', 'Translate my details with AI'],
  'rp.tx.how': ['ข้อความจะถูกส่งไปให้ Gemini ของ Google แปล ซึ่งอาจนำไปปรับปรุงบริการและอาจมีคนตรวจอ่าน อย่าใส่ชื่อ เลขพาสปอร์ต หรือเบอร์โทร', '说明会发送给 Google 的 Gemini 翻译，Google 可能用它改进服务，也可能有人工审阅，请勿填写姓名、护照号码或电话', 'Your details are sent to Google’s Gemini to translate, which may use them to improve its service and may have people review them. Do not include names, passport numbers or phone numbers.'],
  'rp.tx.busy': ['กำลังแปล…', '正在翻译…', 'Translating…'],
  'rp.tx.done': ['แปลแล้ว คำแปลจะอยู่ในใบแจ้งเรื่องใต้ข้อความต้นฉบับ', '已翻译，译文会附在登记表原文下方', 'Translated: the translation goes on the form under your own words'],
  'rp.tx.fail': ['แปลไม่ได้ตอนนี้ (ต้องเข้าสู่ระบบ และเว็บสำรองสำหรับจีนไม่มี AI) ใบแจ้งเรื่องจะใช้ข้อความต้นฉบับ', '暂时无法翻译（需要登录；中国备用网站没有 AI），登记表将使用原文', 'Cannot translate now (you need to be signed in, and the backup site for China has no AI). The form will use your own words.'],

  // the passport check shared without the passport lines (owner, 7 Dec 2026)
  'id.shared.done': ['{n} ตรวจพาสปอร์ตในเครื่องของตัวเองแล้ว ผ่าน เลขพาสปอร์ตและวันเกิดอยู่ในเครื่องนั้นเท่านั้น ไม่ส่งมาที่นี่', '{n} 已在本人设备上核验护照，通过。护照号码和出生日期只保存在该设备上，不会发送到这里', '{n} checked the passport on their own device: it passed. The passport number and date of birth stay on that device and are not sent here.'],
  'id.shared.warn': ['{n} ตรวจพาสปอร์ตในเครื่องของตัวเองแล้ว พบข้อที่ต้องแก้ก่อนเซ็น เลขพาสปอร์ตและวันเกิดอยู่ในเครื่องนั้นเท่านั้น', '{n} 已在本人设备上核验护照，发现签署前需更正的问题。护照号码和出生日期只保存在该设备上', '{n} checked the passport on their own device and found something to fix before signing. The passport number and date of birth stay on that device.'],
} satisfies Record<string, Msg>
