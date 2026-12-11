// All user-facing text, Thai and English. Keep keys in sync between the two.
export const LANGS = ['th', 'en'];
export const LOCALE = { th: 'th-TH', en: 'en-GB' };

export const CROPS = {
  A: { th: 'ผักสลัด', en: 'Lettuce' },
  B: { th: 'พริก', en: 'Chilli' },
  C: { th: 'มะเขือเทศ', en: 'Tomato' },
};

export const STR = {
  th: {
    appName: 'ฟาร์มอัจฉริยะ', plot: 'แปลง',
    chooseLang: 'เลือกภาษา', chooseLangSub: 'Choose your language', continue: 'ต่อไป',
    guideTitle: 'วิธีใช้งาน', skip: 'ข้าม', back: 'ย้อนกลับ', next: 'ถัดไป', start: 'เริ่มใช้งาน', stepOf: (a, b) => `ขั้นที่ ${a} จาก ${b}`,
    guide: [
      ['ดูสีให้เข้าใจทันที', 'เขียว = ปกติ · ส้ม = ควรดู · แดง = ต้องจัดการ ไม่ต้องอ่านตัวเลขก็รู้ว่าแปลงไหนมีปัญหา'],
      ['สำรวจแผนที่ 3 มิติ', 'แตะแปลงเพื่อดูรายละเอียด บนมือถือใช้สองนิ้วหมุนและซูม คอมพิวเตอร์ใช้เมาส์ลาก สีดินยิ่งเข้มยิ่งชื้น'],
      ['ทำตามแจ้งเตือน', 'กล่องแจ้งเตือนบอกว่าต้องทำอะไร เช่น "ดินแห้ง ควรรดน้ำ" เรียงเรื่องสำคัญที่สุดไว้ก่อน'],
      ['ปรับเกณฑ์ได้เอง', 'กด "ตั้งค่าเกณฑ์แจ้งเตือน" เพื่อกำหนดค่าต่ำสุด/สูงสุดให้เหมาะกับพืชของคุณ'],
    ],
    howTo: 'วิธีใช้', language: 'ภาษา', mainMenu: 'เมนูหลัก',
    nav: { top: 'ภาพรวม', map: 'แผนที่', alerts: 'แจ้งเตือน', plots: 'แปลงปลูก' },
    simNote: 'ตอนนี้ใช้ข้อมูลจำลอง จะเปลี่ยนเป็นค่าจากเซนเซอร์จริงเมื่อติดตั้งอุปกรณ์',
    overview: 'ภาพรวมฟาร์ม', updated: (d, t) => `${d} · อัปเดตล่าสุด ${t} (ทุก 10 วินาที)`, loading: 'กำลังโหลด…',
    loadErr: 'โหลดข้อมูลไม่สำเร็จ กำลังลองใหม่…',
    kpiPlots: 'แปลงทั้งหมด', tracking: 'กำลังติดตาม', kpiSoil: 'ความชื้นดินเฉลี่ย', kpiTemp: 'อุณหภูมิเฉลี่ย',
    kpiAlerts: 'เรื่องที่ต้องดู', seeBelow: 'ดูรายการด้านล่าง', allFine: 'ทุกอย่างปกติ',
    mapTitle: 'แผนที่แปลง', mapView: 'มุมมองแผนที่', d3: '3 มิติ', d2: '2 มิติ', resetView: 'มุมเริ่มต้น',
    loading3d: 'กำลังโหลดภาพ 3 มิติ…',
    hintMouse: 'ลากเพื่อหมุน · เลื่อนลูกกลิ้งเพื่อซูม · คลิกแปลงเพื่อดูรายละเอียด · สีดินยิ่งเข้มยิ่งชื้น',
    hintTouch: 'ใช้สองนิ้วหมุนและซูม · แตะแปลงเพื่อดูรายละเอียด · สีดินยิ่งเข้มยิ่งชื้น',
    farm3dLabel: 'ภาพ 3 มิติของแปลงเกษตร', mapLabel: 'แผนที่แปลงเกษตร', legend: 'ความหมายของสี',
    level: { ok: 'ปกติ', warn: 'ควรดู', bad: 'ต้องจัดการ' }, soilShort: 'ดิน',
    weatherTitle: 'อากาศในฟาร์มตอนนี้', airHum: 'ความชื้นอากาศ',
    alertsTitle: 'แจ้งเตือนล่าสุด', noAlerts: 'ทุกแปลงปกติดี ไม่มีอะไรต้องทำ', plotsTitle: 'แปลงปลูก',
    metric: { soil: 'ความชื้นในดิน', temp: 'อุณหภูมิ', humidity: 'ความชื้นในอากาศ' },
    spark: (l, min, max) => `${l} ย้อนหลัง 24 ชั่วโมง ต่ำสุด ${min} สูงสุด ${max}`,
    settings: 'ตั้งค่าเกณฑ์แจ้งเตือน', min: 'ต่ำสุด', max: 'สูงสุด', save: 'บันทึก', reset: 'คืนค่าเริ่มต้น',
    saved: 'บันทึกแล้ว', wasReset: 'คืนค่าเริ่มต้นแล้ว', rangeErr: (l) => `${l}: ค่าต่ำสุดต้องน้อยกว่าค่าสูงสุด`,
  },
  en: {
    appName: 'Smart Farm', plot: 'Plot',
    chooseLang: 'Choose your language', chooseLangSub: 'เลือกภาษา', continue: 'Continue',
    guideTitle: 'How to use', skip: 'Skip', back: 'Back', next: 'Next', start: 'Get started', stepOf: (a, b) => `Step ${a} of ${b}`,
    guide: [
      ['Read the colours', 'Green = fine · Orange = check · Red = act now. You can spot a problem plot without reading numbers.'],
      ['Explore the 3D map', 'Tap a plot for details. On phones use two fingers to rotate and zoom; on a computer drag with the mouse. Darker soil means wetter soil.'],
      ['Follow the alerts', 'Alerts say what to do, like "Dry soil, water now", with the most urgent first.'],
      ['Set your own limits', 'Open "Alert thresholds" to set the low and high values that suit your crops.'],
    ],
    howTo: 'How to use', language: 'Language', mainMenu: 'Main menu',
    nav: { top: 'Overview', map: 'Map', alerts: 'Alerts', plots: 'Plots' },
    simNote: 'Showing simulated data. Real sensor readings replace it once devices are installed.',
    overview: 'Farm overview', updated: (d, t) => `${d} · Updated ${t} (every 10 seconds)`, loading: 'Loading…',
    loadErr: 'Could not load data. Retrying…',
    kpiPlots: 'Plots', tracking: 'Being monitored', kpiSoil: 'Avg. soil moisture', kpiTemp: 'Avg. temperature',
    kpiAlerts: 'Things to check', seeBelow: 'See the list below', allFine: 'All normal',
    mapTitle: 'Plot map', mapView: 'Map view', d3: '3D', d2: '2D', resetView: 'Reset view',
    loading3d: 'Loading 3D view…',
    hintMouse: 'Drag to rotate · Scroll to zoom · Click a plot for details · Darker soil is wetter',
    hintTouch: 'Two fingers to rotate and zoom · Tap a plot for details · Darker soil is wetter',
    farm3dLabel: '3D view of the farm plots', mapLabel: 'Farm plot map', legend: 'Colour key',
    level: { ok: 'Normal', warn: 'Check', bad: 'Act now' }, soilShort: 'Soil',
    weatherTitle: 'Weather on the farm', airHum: 'Air humidity',
    alertsTitle: 'Latest alerts', noAlerts: 'All plots are fine. Nothing to do.', plotsTitle: 'Plots',
    metric: { soil: 'Soil moisture', temp: 'Temperature', humidity: 'Air humidity' },
    spark: (l, min, max) => `${l}, last 24 hours, low ${min}, high ${max}`,
    settings: 'Alert thresholds', min: 'Low', max: 'High', save: 'Save', reset: 'Reset to defaults',
    saved: 'Saved', wasReset: 'Defaults restored', rangeErr: (l) => `${l}: low must be less than high`,
  },
};

export const plotName = (id, lang) => `${STR[lang].plot} ${id} – ${CROPS[id]?.[lang] ?? ''}`;
