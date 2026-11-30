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
  // sample answers in the post form, one step at a time
  'sf.go': ['สุ่มข้อมูลตัวอย่าง', '随机填写示例', 'Fill with a sample'],
  'sf.d': ['เติมเฉพาะขั้นนี้ด้วยข้อมูลตัวอย่าง แก้ต่อได้', '只用示例填写这一步，可再修改', 'Fills this step only with sample answers; you can change them'],
  'sf.done': ['เติมข้อมูลตัวอย่างในขั้นนี้แล้ว ลองดูแล้วกดถัดไป', '已用示例填写这一步，看看后点下一步', 'This step is filled with a sample — have a look, then press Next'],
  // the analytics CSV says it was downloaded
  'an.csv.done': ['ดาวน์โหลดไฟล์ {f} แล้ว ({n} วัน) ดูได้ในโฟลเดอร์ดาวน์โหลดของเครื่อง', '已下载 {f}（{n} 天），请在设备的下载文件夹中查看', 'Downloaded {f} ({n} days); find it in your downloads folder'],
  // notifications in three levels
  'nt.filter': ['เลือกระดับการแจ้งเตือน', '按级别筛选通知', 'Filter by level'],
  'nt.all': ['ทั้งหมด', '全部', 'All'],
  'nt.hi': ['สำคัญ', '重要', 'Important'],
  'nt.hi.d': ['นายจ้างตอบ ผู้สมัครใหม่ หรือเคสที่ต้องดูตอนนี้', '雇主回复、新申请或需要你处理的案件', 'An answer, a new applicant or a case that needs you'],
  'nt.mid': ['งานของคุณ', '你的事项', 'Your work'],
  'nt.mid.d': ['ความคืบหน้าเคส ประกาศใกล้หมดอายุ คิวสำรอง', '案件进度、即将到期的职位、候补', 'Case progress, posts about to expire, the waiting list'],
  'nt.low': ['แนะนำ', '推荐', 'Suggested'],
  'nt.low.d': ['งานใหม่ใกล้พื้นที่ที่ปักหมุดไว้', '你标记地区附近的新职位', 'New jobs near the areas you pinned'],
  'nt.nearPin': ['ใกล้พื้นที่ที่คุณปักหมุดไว้', '在你标记的地区附近', 'Near an area you pinned'],
  'nt.emptyTier': ['ระดับนี้ยังไม่มีการแจ้งเตือน', '这个级别暂无通知', 'Nothing at this level'],
  // the apply page
  'pa.by': ['ประกาศโดย', '发布者', 'Posted by'],
  'pa.apply': ['สมัครงานนี้', '申请这个职位', 'Apply for this job'],
  'pa.reserve': ['ลงชื่อสำรอง', '加入候补', 'Join the waiting list'],
  'pa.mine': ['ดูการสมัครของฉัน', '查看我的申请', 'See my application'],
  'pa.pay': ['ค่าจ้าง', '薪资', 'Pay'],
} as const satisfies Record<string, Msg>
