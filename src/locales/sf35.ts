// The sample contract filled in one press (owner, 6 Dec 2026: "a button that puts in enough sample data", so saving as PDF and
// signing can be tried without typing correct, detailed data), and the chat translation that seemed to load for ever (same day).
// Every message is [th, zh, en].
import type { Msg } from './common.js'

export const sf35 = {
  'sf.h': ['ลองทุกขั้นด้วยข้อมูลจำลอง', '用模拟数据试一遍所有步骤', 'Try every step with sample data'],
  'sf.d': ['กดครั้งเดียว ระบบจะใส่ข้อมูลสมมติให้ครบทุกขั้น (สัญญาที่ไม่มีข้อเสี่ยง พาสปอร์ตตัวอย่างที่ตรวจผ่าน และช่องว่างในสัญญาครบ 11 ช่อง) แล้วพาไปขั้นเซ็น เพื่อลองบันทึกเป็น PDF หรือลองเซ็น ข้อมูลทั้งหมดไม่ใช่บริษัทหรือบุคคลจริง', '按一下，系统会为每一步填好模拟数据（没有风险的合同、核对通过的示例护照、合同中全部 11 个空白处），然后进入签署步骤，方便试试保存为 PDF 或签名。所有数据都不是真实的公司或个人。', 'One press puts invented data into every step (a contract with no risks, a sample passport that passes the check, and all 11 blanks of the contract) and opens the signing step, so you can try saving as PDF or signing. None of it is a real company or person.'],
  'sf.go': ['ใส่ข้อมูลจำลองให้ครบ', '填入全部模拟数据', 'Fill in all sample data'],
  'ch.txSlow': ['ระบบ AI ฟรีอาจช้าในช่วงที่มีคนใช้มาก รอได้ไม่เกินครึ่งนาที', '免费 AI 在使用人数多时可能较慢，最多等待半分钟', 'The free AI can be slow when many people use it; this waits half a minute at most'],
  'ch.txAgain': ['ลองแปลอีกครั้ง', '再试一次翻译', 'Try translating again'],
} satisfies Record<string, Msg>
