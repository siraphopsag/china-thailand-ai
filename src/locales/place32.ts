// "Where are you now?" box above the 3D city (owner, 5 Dec 2026). Every message is [th, zh, en].
import type { Msg } from './common.js'

export const place32 = {
  'pp.h': ['ตอนนี้คุณอยู่ที่ไหน', '您现在在哪里？', 'Where are you now?'],
  'pp.d': ['เลือกประเทศ จังหวัด และเขต/อำเภอ หรือกดใช้ตำแหน่งของฉัน แล้วเมือง 3 มิติของพื้นที่นั้นจะเปิดขึ้น', '选择国家、省份和区/县，或点击“使用我的位置”，即可打开该地区的 3D 城市', 'Choose the country, province and district, or use your location, and the 3D city of that area opens.'],
  'pp.area': ['เขต / อำเภอ (ไม่ใส่ก็ได้)', '区 / 县（可不填）', 'District (optional)'],
  'pp.areaPh.th': ['เช่น บางรัก', '例如 Bang Rak', 'e.g. Bang Rak'],
  'pp.areaPh.cn': ['เช่น 天河区', '例如 天河区', 'e.g. Tianhe'],
  'pp.find': ['ค้นหาเขตนี้', '查找此区', 'Find this district'],
  'pp.open': ['เปิดเมือง 3 มิติของจังหวัดนี้', '打开此省的 3D 城市', 'Open the 3D city of this province'],
  'pp.finding': ['กำลังค้นหาพื้นที่…', '正在查找地区…', 'Looking for the area…'],
  'pp.none': ['ไม่พบชื่อนี้ในจังหวัดที่เลือก ลองพิมพ์ชื่ออื่น หรือลบช่องเขตแล้วเปิดทั้งจังหวัด', '在所选省份中未找到此名称。请换个名称，或清空区县栏打开整个省份', 'That name was not found in the chosen province. Try another name, or clear the district box to open the whole province.'],
  'pp.fail': ['ค้นหาไม่ได้ในตอนนี้ (บริการฟรีอาจไม่ว่าง) ลองอีกครั้งในอีกสักครู่', '暂时无法查找（免费服务可能繁忙），请稍后再试', 'The search is not available right now (the free service may be busy). Try again in a moment.'],
  'pp.results': ['เลือกพื้นที่ที่ตรงกัน', '选择匹配的地区', 'Choose the matching area'],
  'pp.me': ['ใช้ตำแหน่งของฉัน', '使用我的位置', 'Use my location'],
  'pp.meBusy': ['กำลังหาตำแหน่งของคุณ…', '正在获取您的位置…', 'Finding your location…'],
  'pp.meDenied': ['ใช้ตำแหน่งไม่ได้ (ไม่ได้รับอนุญาตหรือเครื่องไม่รองรับ) เลือกจังหวัดและเขตแทนได้', '无法使用位置（未获允许或设备不支持），请改为选择省份和区县', 'Your location is not available (not allowed or not supported). Choose the province and district instead.'],
  'pp.mine': ['ตำแหน่งของฉัน', '我的位置', 'My location'],
  'pp.now': ['เมือง 3 มิติ: {p}', '3D 城市：{p}', '3D city: {p}'],
  'pp.privacy': ['ชื่อที่พิมพ์ หรือพิกัดเมื่อใช้ตำแหน่ง จะส่งไปยัง OpenStreetMap (Nominatim) เพื่อหาพื้นที่ ระบบไม่เก็บไว้', '输入的名称或使用位置时的坐标会发送至 OpenStreetMap（Nominatim）以查找地区，本系统不会保存', 'The name you type, or your point when you use your location, is sent to OpenStreetMap (Nominatim) to find the area. The app does not keep it.'],
  'pp.line': ['ถ้าเปิดผ่าน LINE แล้วแผนที่ 3 มิติไม่ขึ้น ให้กดเมนู ⋯ แล้วเลือก "เปิดในเบราว์เซอร์" (Safari/Chrome)', '若在 LINE 内打开时 3D 地图无法显示，请点右上角 ⋯ 并选择“在浏览器中打开”（Safari/Chrome）', 'If the 3D map does not show inside LINE, tap the ⋯ menu and choose "Open in browser" (Safari/Chrome).'],
} as const satisfies Record<string, Msg>
