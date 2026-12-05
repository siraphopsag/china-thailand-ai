// The 3D city in the offline file (owner, 6 Dec 2026: "in the offline file the 3D map does not work"): saved demo areas that open
// with no internet, the live map when there is internet, and a clear message for other places. Every message is [th, zh, en].
import type { Msg } from './common.js'

export const off34 = {
  'c3.saved': ['แผนที่ของ{p} เก็บไว้ในไฟล์นี้ เปิดได้โดยไม่ต้องใช้อินเทอร์เน็ต', '{p}的地图已保存在此文件中，无需联网即可打开', 'The map of {p} is saved in this file and opens with no internet.'],
  'c3.savedFar': ['ไฟล์นี้เก็บแผนที่ไว้เฉพาะบางพื้นที่ จึงแสดง{p} ซึ่งใกล้ที่สุดแทน', '此文件只保存了部分地区的地图，现显示最近的{p}', 'This file keeps the map of a few areas only, so the nearest one, {p}, is shown instead.'],
  'c3.useOnline': ['ใช้แผนที่ออนไลน์ (ต้องมีอินเทอร์เน็ต)', '使用在线地图（需联网）', 'Use the online map (needs internet)'],
  'c3.useSaved': ['ใช้แผนที่ที่เก็บไว้ในไฟล์', '使用文件中保存的地图', 'Use the map saved in this file'],
  'c3.offNo': ['ไม่มีอินเทอร์เน็ต และไฟล์นี้ไม่ได้เก็บแผนที่ของพื้นที่นี้ไว้ เลือกพื้นที่ที่เก็บไว้ด้านล่าง หรือต่ออินเทอร์เน็ตแล้วลองใหม่', '未联网，且此文件没有保存这个地区的地图。请选择下方已保存的地区，或联网后重试', 'There is no internet and this file does not keep the map of this place. Choose a saved area below, or connect to the internet and try again.'],
  'c3.offAreas': ['พื้นที่ที่เก็บไว้ในไฟล์', '文件中保存的地区', 'Areas saved in this file'],
  'c3.area.bkk': ['ใจกลางกรุงเทพฯ (ราชประสงค์)', '曼谷市中心（叻差巴颂）', 'central Bangkok (Ratchaprasong)'],
  'c3.area.chonburi': ['ตัวเมืองชลบุรี', '春武里市区', 'Chonburi town'],
  'c3.savedSrc': ['ข้อมูลแผนที่ในไฟล์นี้จาก OpenStreetMap (ผู้ร่วมให้ข้อมูล OpenStreetMap) เก็บเมื่อ {d}', '此文件中的地图数据来自 OpenStreetMap（OpenStreetMap 贡献者），保存于 {d}', 'Map data in this file from OpenStreetMap (© OpenStreetMap contributors), saved on {d}.'],
} satisfies Record<string, Msg>
