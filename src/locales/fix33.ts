// Fixes from the owner's iPhone test and user comments (5 Dec 2026): chat translation, why signing is closed, LINE → Safari.
// Every message is [th, zh, en].
import type { Msg } from './common.js'

export const fix33 = {
  'ch.txLabel': ['คำแปลโดย AI', 'AI 翻译', 'AI translation'],
  'ch.txHow': ['AI แปลข้อความนี้เป็นภาษาของคุณ (ไทย จีน อังกฤษ) ข้อความไม่ถูกเก็บไว้ที่ AI', 'AI 会把这条消息翻译成您的语言（泰文、中文、英文），AI 不会保存消息', 'The AI translates this message into your language (Thai, Chinese, English). The AI does not keep the message.'],
  'ch.txDemo': ['การแปลด้วย AI ใช้ได้เมื่อเข้าสู่ระบบด้วยบัญชีจริง (บัญชีทดลองในเครื่องนี้ไม่ได้เชื่อมกับ AI)', '使用正式账号登录后才能使用 AI 翻译（本机的试用账号未连接 AI）', 'AI translation works once you sign in with a real account (the trial account on this device is not connected to the AI).'],
  'sg.why': ['ทำไมยังเซ็นไม่ได้', '为什么还不能签', 'Why you cannot sign yet'],
  'sg.goId': ['ไปขั้นตรวจตัวตน', '去核验身份', 'Go to the identity check'],
  'sg.goCheck': ['ไปขั้นตรวจสัญญา', '去检查合同', 'Go to the contract check'],
  'c3.inSafari': ['เปิดใน Safari / Chrome เพื่อดูแบบ 3 มิติ', '在 Safari / Chrome 中打开以查看 3D', 'Open in Safari / Chrome for the 3D view'],
} satisfies Record<string, Msg>
