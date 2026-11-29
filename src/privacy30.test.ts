// The privacy notice covers what releases 30–31 added (29 Nov 2026, second update): stars, warnings, appeals, reported chat
// messages, the Thai ID card, aftercare, the map services and complaints passed to agencies
import { describe, expect, it } from 'vitest'
import { pages } from './locales/pages'

const P = pages as unknown as Record<string, readonly string[]>
describe('the privacy notice, second update of 29 Nov 2026', () => {
  it('says what is collected, why, who sees it, which services get the location and how long it is kept, in all three languages', () => {
    const [th, zh, en] = [0, 1, 2].map((i) => ['pri.sub', 'pri.2.t', 'pri.3.t', 'pri.4.t', 'pri.5.t', 'pri.6.t', 'pri.7.t', 'pri.9.t', 'pri.11.t'].map((k) => P[k][i]).join('\n'))
    for (const x of ['(ครั้งที่ 4)', 'ใบเตือน (ประเภทและวันที่)', 'เลขบัตรประชาชนเฉพาะ 4 ตัวท้าย', 'ยกเว้นข้อความที่มีคนรายงาน', 'ไม่แสดงว่าใครเป็นผู้รีวิว', 'OpenFreeMap และ Overpass', 'ใบเตือน: นับ 180 วัน', 'เลขบัตรประชาชนเต็ม', 'ระบบไม่ระงับบัญชีเอง', 'โดยไม่มีชื่อหรือช่องทางติดต่อของคุณ']) expect(th, x).toContain(x)
    for (const x of ['第四次更新', '身份证号码后4位', '被举报的消息除外', 'OpenFreeMap 和 Overpass', '完整身份证号码']) expect(zh, x).toContain(x)
    for (const x of ['fourth update', 'last 4 digits of the Thai ID number', 'except a message someone reports', 'OpenFreeMap and Overpass', 'a full Thai ID number', 'no account is suspended automatically']) expect(en, x).toContain(x)
    expect(th).not.toContain('ไม่มีการส่งข้อมูลไปหน่วยงานจริง')
    for (const x of ['ลบทันทีที่ตรวจเสร็จ ไม่เกิน 30 วัน', 'ที่ระบบให้ AI ช่วยอ่านเพื่อเตือนคุณ', 'ยกเว้นรูปบัตรที่คุณเลือกส่งให้ทีมตรวจ']) expect(th, x).toContain(x)
  })
})
