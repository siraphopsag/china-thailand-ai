import type { Msg } from './common.js'
/** Saved posts like Instagram, and the apply page that reads as applying (owner, 1 Dec 2026). */
export const saved31 = {
  'sv.save': ['บันทึก', '收藏', 'Save'],
  'sv.saved': ['บันทึกแล้ว', '已收藏', 'Saved'],
  'sv.saveOf': ['บันทึกโพสต์ {p}', '收藏职位 {p}', 'Save the post {p}'],
  'sv.unsaveOf': ['เลิกบันทึกโพสต์ {p}', '取消收藏 {p}', 'Remove {p} from saved'],
  'sv.done': ['บันทึกโพสต์แล้ว ดูได้ที่โปรไฟล์ › บันทึกไว้', '已收藏，可在主页 › 收藏 查看', 'Saved — find it in your profile › Saved'],
  'sv.undone': ['เลิกบันทึกแล้ว', '已取消收藏', 'Removed from saved'],
  'sv.tab': ['บันทึกไว้', '收藏', 'Saved'],
  'sv.private': ['เห็นได้เฉพาะคุณ คนอื่นดูไม่ได้', '仅你可见，他人无法查看', 'Only you can see this'],
  'sv.none': ['ยังไม่มีโพสต์ที่บันทึกไว้ กดรูปบุ๊กมาร์กบนโพสต์ที่สนใจ แล้วโพสต์จะมาอยู่ที่นี่', '还没有收藏的职位。点击职位上的书签图标即可收藏到这里', 'Nothing saved yet. Tap the bookmark on a post you like and it will be kept here'],
  'sv.gone': ['โพสต์นี้ปิดหรือถูกลบแล้ว', '该职位已关闭或删除', 'This post was closed or removed'],
  'sv.local': ['ตอนนี้เก็บไว้ในเครื่องนี้ก่อน (ฐานข้อมูลยังไม่ได้เปิดใช้)', '目前先保存在本设备（数据库尚未启用）', 'Kept on this device for now (the database part is not switched on yet)'],
  'sv.find': ['ไปดูประกาศงาน', '去看职位', 'Browse jobs'],
  // the apply page
  'pa.by': ['ประกาศโดย', '发布者', 'Posted by'],
  'pa.apply': ['สมัครงานนี้', '申请这个职位', 'Apply for this job'],
  'pa.reserve': ['ลงชื่อสำรอง', '加入候补', 'Join the waiting list'],
  'pa.mine': ['ดูการสมัครของฉัน', '查看我的申请', 'See my application'],
  'pa.pay': ['ค่าจ้าง', '薪资', 'Pay'],
} as const satisfies Record<string, Msg>
