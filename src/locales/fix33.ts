// Fixes from the owner's iPhone test and user comments (5 Dec 2026): chat translation, why signing is closed, LINE → Safari.
// Every message is [th, zh, en].
import type { Msg } from './common.js'

export const fix33 = {
  'ch.txLabel': ['คำแปลโดย AI', 'AI 翻译', 'AI translation'],
  'ch.txHow': ['AI แปลข้อความนี้เป็นภาษาของคุณ (ไทย จีน อังกฤษ) ข้อความจะถูกส่งไปให้ Gemini ของ Google แปล ซึ่งอาจนำไปปรับปรุงบริการและอาจมีคนตรวจอ่าน อย่าใส่ข้อมูลส่วนตัวหรือความลับ', 'AI 会把这条消息翻译成您的语言（泰文、中文、英文）。消息会发送给 Google 的 Gemini 翻译，Google 可能用它改进服务，也可能有人工审阅，请勿填写个人信息或机密', 'The AI translates this message into your language (Thai, Chinese, English). The message is sent to Google’s Gemini, which may use it to improve its service and may have people review it. Do not include personal or secret details.'],
  'ch.txDemo': ['การแปลด้วย AI ใช้ได้เมื่อเข้าสู่ระบบด้วยบัญชีจริง (บัญชีทดลองในเครื่องนี้ไม่ได้เชื่อมกับ AI)', '使用正式账号登录后才能使用 AI 翻译（本机的试用账号未连接 AI）', 'AI translation works once you sign in with a real account (the trial account on this device is not connected to the AI).'],
  'sg.why': ['ทำไมยังเซ็นไม่ได้', '为什么还不能签', 'Why you cannot sign yet'],
  'sg.goId': ['ไปขั้นตรวจตัวตน', '去核验身份', 'Go to the identity check'],
  'sg.goCheck': ['ไปขั้นตรวจสัญญา', '去检查合同', 'Go to the contract check'],
  'c3.inSafari': ['เปิดใน Safari / Chrome เพื่อดูแบบ 3 มิติ', '在 Safari / Chrome 中打开以查看 3D', 'Open in Safari / Chrome for the 3D view'],
  // the contract, easier (trial): what to do now, and the blanks inside the contract
  'cx.now': ['ขั้นที่ {n} จาก 4', '第 {n} 步（共 4 步）', 'Step {n} of 4'],
  'cx.now.check': ['ให้ระบบอ่านสัญญา แล้วดูว่าเซ็นได้ไหม ถ้ามีข้อที่ผิดกฎหมาย ระบบจะบอกและช่วยขอให้นายจ้างแก้', '让系统读合同，看能不能签。如有违法条款，系统会指出并帮您请雇主修改', 'Let the system read the contract and say if it can be signed. If a clause breaks the law, it tells you and helps ask the employer to fix it.'],
  'cx.now.id': ['ใส่ข้อมูลพาสปอร์ตของลูกจ้าง ระบบตรวจว่าตรงกับสัญญาและยังไม่หมดอายุ (ต้องทำก่อนเซ็น)', '填写劳动者的护照信息，系统核对是否与合同一致、是否过期（签字前必须完成）', 'Enter the worker’s passport details; the system checks they match the contract and have not expired (needed before signing).'],
  'cx.now.review': ['ส่งให้สำนักงานกฎหมายช่วยดูอีกชั้น ไม่บังคับ ข้ามไปเซ็นได้', '请律师事务所再看一遍，可选，可直接去签字', 'Ask a law office to look it over. Optional: you can go straight to signing.'],
  'cx.now.sign': ['กรอกช่องในสัญญา กดตรวจ แล้วเซ็น', '填写合同空白处，检查，然后签字', 'Fill in the blanks in the contract, check it, then sign.'],
  'cx.todo.h': ['ขั้นนี้ทำ 3 อย่าง', '这一步做 3 件事', 'Three things in this step'],
  'cx.todo.1': ['กรอกช่องในสัญญาด้านล่าง พิมพ์ตรงไหน ข้อความจะอยู่ตรงนั้นในสัญญา', '填写下面合同里的空白处，在哪里输入，文字就出现在合同的哪个位置', 'Fill in the boxes in the contract below: what you type stays at that spot of the contract.'],
  'cx.todo.2': ['กด “กรอกเสร็จ ตรวจสัญญา” ให้ระบบอ่านฉบับที่จะเซ็นอีกรอบ', '点“检查合同”，让系统再读一遍要签的版本', 'Press “Check the contract” so the system reads the version to be signed.'],
  'cx.todo.3': ['วาดลายเซ็นแล้วกด “เซ็นสัญญา” หรือพิมพ์ไปเซ็นบนกระดาษ', '画出签名后点“签署合同”，或打印后在纸上签', 'Draw your signature and press “Sign”, or print it and sign on paper.'],
  'cfp.h': ['กรอกข้อมูลในสัญญา', '填写合同信息', 'Fill in the contract'],
  'cfp.d': ['แตะช่องในสัญญาแล้วพิมพ์ได้เลย สิ่งที่พิมพ์จะอยู่ตรงนั้นในสัญญาที่เซ็นและที่พิมพ์ออกมา ช่องที่ไม่กรอกจะเป็นเส้นให้เขียนด้วยมือ', '点合同里的空白框直接输入，所填内容会出现在签署和打印的合同的同一位置；不填的地方会留下横线供手写', 'Tap a box in the contract and type: it stays at that spot in the signed and printed contract. Boxes left empty print as lines to write on.'],
  'cfp.lock': ['ช่องที่มีรูปกุญแจ (เลขพาสปอร์ต วันเกิด ที่อยู่ลูกจ้าง) เก็บในเครื่องนี้เท่านั้น ไม่ส่งให้อีกฝ่ายและไม่ส่งให้ AI', '带锁的框（护照号、出生日期、劳动者住址）只保存在本机，不发给对方，也不发给 AI', 'Boxes with a lock (passport no., date of birth, worker’s address) stay on this device only: not sent to the other side or the AI.'],
  'ch.toContract': ['ตรวจและเซ็นสัญญาจ้าง', '检查并签署劳动合同', 'Check and sign the contract'],
  'gs.blocked': ['เชื่อมต่อ Google ไม่ได้บนเครือข่ายนี้ (เช่น ในจีน) ใช้อีเมลและรหัสผ่าน หรือบัญชีทดลองแทนได้', '当前网络无法连接 Google（例如在中国大陆），请改用邮箱和密码或试用账号', 'Google cannot be reached on this network (for example in mainland China). Use email and password, or a trial account, instead.'],
  'c3.noTiles': ['โหลดภาพแผนที่ไม่ได้บนเครือข่ายนี้ (เช่น ในจีน) จุดสีและรายชื่อหน่วยงานด้านล่างยังใช้ได้', '当前网络无法加载地图图片（例如在中国大陆）。彩色圆点和下方的机构列表仍可使用', 'The map pictures cannot load on this network (for example in mainland China). The coloured dots and the list below still work.'],
  'cfp.count': ['กรอกแล้ว {n} จาก {m} ช่อง', '已填 {n} / {m} 处', '{n} of {m} filled'],
} satisfies Record<string, Msg>
