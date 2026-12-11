// Plain-Thai status so non-farmers understand each value at a glance.
export function soilStatus(v) {
  if (v < 30) return { level: 'bad', text: 'ดินแห้ง ควรรดน้ำ' };
  if (v > 80) return { level: 'warn', text: 'ดินแฉะเกินไป' };
  return { level: 'ok', text: 'ดินชื้นพอดี' };
}
export function tempStatus(v) {
  if (v > 35) return { level: 'bad', text: 'ร้อนมาก พืชอาจเหี่ยว' };
  if (v < 15) return { level: 'warn', text: 'อากาศเย็นเกินไป' };
  return { level: 'ok', text: 'อุณหภูมิเหมาะสม' };
}
export function humidityStatus(v) {
  if (v > 90) return { level: 'warn', text: 'อากาศชื้นมาก ระวังเชื้อรา' };
  if (v < 40) return { level: 'warn', text: 'อากาศแห้ง' };
  return { level: 'ok', text: 'ความชื้นอากาศปกติ' };
}
