// Thai national ID card check (owner, 29 Nov 2026: blueprint items "เลขบัตรประชาชน" and "ถ่ายด้านหน้าบัตรประชาชน"). Optional, for
// Thai people only. Every message is [th, zh, en]. The wording must match what the code does: the number and the photo are checked
// on the device and never sent or kept; only the last 4 digits and "the photo passed" are saved.
import type { Msg } from './common.js'

export const thaiid29 = {
  'tid.h': ['บัตรประชาชน (คนไทย)', '泰国身份证（泰国公民）', 'Thai ID card (Thai citizens)'],
  'tid.opt': ['สำหรับคนไทย · ไม่บังคับ', '仅限泰国公民 · 选填', 'For Thai citizens · optional'],
  'tid.lead': ['กรอกเลขบัตรประชาชน 13 หลักและถ่ายด้านหน้าบัตร ระบบตรวจในเครื่องนี้เท่านั้น แล้วเก็บไว้แค่ 4 หลักท้ายกับผลว่ารูปผ่านการตรวจ เลขเต็มและรูปไม่ถูกส่งหรือบันทึกไว้ที่ใด', '输入 13 位泰国身份证号码并拍摄身份证正面。仅在本设备上检查，只保存号码后 4 位和照片是否通过检查；完整号码和照片不会发送或保存到任何地方', 'Enter the 13-digit ID number and photograph the front of the card. Both are checked on this device only; we keep just the last 4 digits and whether the photo passed. The full number and the photo are never sent or saved anywhere.'],
  'tid.no': ['เลขบัตรประชาชน 13 หลัก', '13 位身份证号码', '13-digit ID number'],
  'tid.hint': ['ตัวเลข 13 หลัก ใส่ขีดหรือเว้นวรรคได้', '13 位数字，可含短横线或空格', '13 digits; dashes or spaces are fine'],
  'tid.err.len': ['ต้องเป็นตัวเลข 13 หลัก', '必须是 13 位数字', 'It must be 13 digits'],
  'tid.err.check': ['เลขไม่ถูกต้อง หลักสุดท้ายไม่ตรงกับเลขตรวจสอบ กรุณาตรวจอีกครั้ง', '号码有误：最后一位校验码不符，请再核对', 'This number is not valid: the last (check) digit does not match. Please check it again.'],
  'tid.photo': ['ถ่ายด้านหน้าบัตร', '拍摄身份证正面', 'Photograph the front'],
  'tid.photo.again': ['ถ่ายใหม่', '重拍', 'Take it again'],
  'tid.photo.busy': ['กำลังตรวจรูป…', '正在检查照片…', 'Checking the photo…'],
  'tid.photo.none': ['อ่านรูปนี้ไม่ได้ ลองถ่ายใหม่หรือใช้รูป JPG/PNG', '无法读取此照片，请重拍或使用 JPG/PNG', 'This picture could not be read. Take it again or use a JPG or PNG.'],
  'tid.photo.note': ['รูปถูกอ่านในเครื่องนี้แล้วทิ้งทันที ไม่ได้ส่งหรือบันทึกไว้', '照片只在本设备上读取，随即丢弃，不会发送或保存', 'The photo is read on this device and dropped at once. It is not sent or saved.'],
  'tid.save': ['บันทึก', '保存', 'Save'],
  'tid.busy': ['กำลังบันทึก…', '正在保存…', 'Saving…'],
  'tid.chip': ['บัตรประชาชน ••••{d}', '身份证 ••••{d}', 'ID card ••••{d}'],
  'tid.photoOk': ['ตรวจรูปแล้ว', '照片已检查', 'photo checked'],
  'tid.photoNo': ['ยังไม่ได้ตรวจรูป', '照片未检查', 'photo not checked'],
  'tid.kept': ['เก็บไว้เฉพาะ 4 หลักท้าย', '仅保存后 4 位', 'Only the last 4 digits are kept'],
  'tid.remove': ['ลบออก', '删除', 'Remove'],
} as const satisfies Record<string, Msg>
