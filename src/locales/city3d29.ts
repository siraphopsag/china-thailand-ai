// The 3D city around the place of an incident (owner's blueprint, end system, 29 Nov 2026). Every message is [th, zh, en].
// The map and the agencies come from OpenStreetMap through free services (OpenFreeMap tiles, the Overpass API): no key, no fee.
import type { Msg } from './common.js'

export const city3d29 = {
  'c3.open': ['ดูเมือง 3 มิติรอบจุดนี้', '查看此处周边的 3D 城市', 'See the 3D city around this point'],
  'c3.privacy': ['แผนที่ 3 มิติโหลดจาก OpenFreeMap และรายชื่อหน่วยงานจาก Overpass (OpenStreetMap) ทั้งสองจะได้รับพิกัดนี้ ระบบจึงโหลดเมื่อคุณกดเท่านั้น', '3D 地图来自 OpenFreeMap，机构列表来自 Overpass（OpenStreetMap），两者都会收到此坐标，因此只在您点击后才加载', 'The 3D map comes from OpenFreeMap and the list of agencies from Overpass (OpenStreetMap). Both receive this point, so they load only when you tap.'],
  'c3.h': ['เมือง 3 มิติรอบจุดนี้', '此处周边的 3D 城市', 'The 3D city around this point'],
  'c3.sub': ['อาคารของหน่วยงานในรัศมีราว 2 กม. มีสีเด่น เพื่อให้เห็นว่าต้องไปตึกไหน', '约 2 公里内的机构建筑以醒目颜色标出，方便您看清该去哪栋楼', 'Agency buildings within about 2 km are shown in strong colours, so you can see which building to go to.'],
  'c3.close': ['ปิดแผนที่ 3 มิติ', '关闭 3D 地图', 'Close the 3D map'],
  'c3.map': ['แผนที่เมือง 3 มิติรอบจุดของเหตุการณ์ พร้อมอาคารของหน่วยงาน ใช้ลูกศรเลื่อน ปุ่ม + และ − ซูม และ Shift กับลูกศรเพื่อหมุนหรือเอียง', '事发地点周边的 3D 城市地图及机构建筑。用方向键移动，+ 和 − 缩放，Shift 加方向键旋转或倾斜', '3D city map around the place of the incident with the agency buildings. Arrow keys move, + and − zoom, Shift with the arrows rotates or tilts.'],
  'c3.how': ['ลากเพื่อเลื่อน สองนิ้วหรือคลิกขวาค้างเพื่อหมุนและเอียง', '拖动可移动，双指或按住右键可旋转和倾斜', 'Drag to move; use two fingers or hold the right button to rotate and tilt.'],
  'c3.here': ['จุดของเหตุการณ์', '事发地点', 'Place of the incident'],
  'c3.loading': ['กำลังโหลดแผนที่ 3 มิติ…', '正在加载 3D 地图…', 'Loading the 3D map…'],
  'c3.busy': ['กำลังค้นหาหน่วยงานใกล้จุดนี้…', '正在查找附近的机构…', 'Looking for agencies near this point…'],
  'c3.fail': ['โหลดรายชื่อหน่วยงานไม่ได้ในตอนนี้ (บริการฟรีอาจช้าหรือไม่ว่าง) แผนที่ยังใช้ได้ ใช้ปุ่มค้นหาหน่วยงานด้านบนแทนได้', '暂时无法加载机构列表（免费服务可能较慢或繁忙）。地图仍可使用，也可用上方的机构搜索按钮', 'The list of agencies could not be loaded right now (the free service may be slow or busy). The map still works; you can use the agency search buttons above instead.'],
  'c3.retry': ['ลองอีกครั้ง', '重试', 'Try again'],
  'c3.none': ['ไม่พบหน่วยงานในรัศมีราว 2 กม. ใน OpenStreetMap', '在 OpenStreetMap 中未找到约 2 公里内的机构', 'No agencies found within about 2 km in OpenStreetMap.'],
  'c3.nogl': ['เครื่องนี้แสดงแผนที่ 3 มิติไม่ได้ (ไม่รองรับ WebGL) รายชื่อหน่วยงานด้านล่างยังใช้ได้', '此设备无法显示 3D 地图（不支持 WebGL），下方的机构列表仍可使用', 'This device cannot show the 3D map (no WebGL support). The list of agencies below still works.'],
  'c3.list': ['หน่วยงานใกล้จุดนี้ (ใกล้ที่สุดก่อน)', '附近的机构（由近到远）', 'Agencies near this point (nearest first)'],
  'c3.found': ['พบ {n} แห่ง', '找到 {n} 处', '{n} found'],
  'c3.dist.m': ['{n} ม.', '{n} 米', '{n} m'],
  'c3.dist.km': ['{n} กม.', '{n} 公里', '{n} km'],
  'c3.show': ['ดูบนแผนที่', '在地图上查看', 'Show on the map'],
  'c3.k.police': ['สถานีตำรวจ', '警察局', 'Police station'],
  'c3.k.gov': ['หน่วยงานราชการ', '政府机关', 'Government office'],
  'c3.k.embassy': ['สถานทูต / กงสุล', '使领馆', 'Embassy / consulate'],
  'c3.k.hospital': ['โรงพยาบาล', '医院', 'Hospital'],
  'c3.legend': ['สีบนแผนที่', '地图颜色', 'Colours on the map'],
  'c3.tiles': ['รายชื่อนี้มาจากข้อมูลแผนที่ที่โหลดไว้แล้ว อาจไม่ครบทุกหน่วยงาน', '此列表来自已加载的地图数据，可能不包含所有机构', 'This list comes from the map data already loaded and may not include every agency.'],
  'c3.source': ['ข้อมูลจาก OpenStreetMap อาจไม่ครบหรือไม่เป็นปัจจุบัน ควรตรวจสอบก่อนเดินทาง', '数据来自 OpenStreetMap，可能不完整或过时，出发前请核实', 'Data from OpenStreetMap may be incomplete or out of date; check before you go.'],
} as const satisfies Record<string, Msg>
