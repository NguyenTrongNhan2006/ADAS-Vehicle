// Pin và nguồn. Mọi con số là ước tính từ giả định hiện trên trang, KHÔNG phải số đo.
import {clamp, lerp} from './core.js';
export const PACKS = {
  s4: {n: '18650 4S1P', s: 4, p: 1, vc: 3.6, ah: 3, cell: '18650', k: 4},
  s2p2: {n: '18650 2S2P', s: 2, p: 2, vc: 3.6, ah: 6, cell: '18650', k: 4},
  s3p2: {n: '18650 3S2P', s: 3, p: 2, vc: 3.6, ah: 6, cell: '18650', k: 6},
  lipo: {n: 'LiPo 3S', s: 3, p: 1, vc: 3.7, ah: 2.2, cell: 'lipo', k: 3},
};
for (const k in PACKS) {
  const p = PACKS[k];
  p.vn = p.s * p.vc;
  p.vf = p.s * 4.2;
  p.wh = p.vn * p.ah;
}
export const LOAD = {pi: 8, mcu: 1.5, servo: 1.5, motor: 8, eff: 88, use: 80}; // W, W, W, W ở 4 km/h, % hiệu suất DC-DC, % dung lượng dùng được
export const PW = {pack: 's4', soc: 0.85, rate: 1, v: 0, ocv: 0, i: 0, w: 0, br: {}, rt: 0, warn: 0, used: 0};
/* điện áp hở mạch một cell theo SoC, đường cong Li-ion điển hình: giả định */
const OCV = [
  [0, 3.0],
  [0.05, 3.3],
  [0.1, 3.43],
  [0.2, 3.54],
  [0.4, 3.65],
  [0.6, 3.81],
  [0.8, 3.99],
  [1, 4.2],
];
export const ocv = s => {
  s = clamp(s, 0, 1);
  for (let i = 1; i < OCV.length; i++)
    if (s <= OCV[i][0]) return lerp(OCV[i - 1][1], OCV[i][1], (s - OCV[i - 1][0]) / (OCV[i][0] - OCV[i - 1][0]));
  return 4.2;
};
const RC = 0.045,
  RW = 0.03; // Ω mỗi cell và dây, giả định
export const LOWV = 3.5,
  CRIT = 3.2; // V/cell: cảnh báo và dừng, Proposed
export function power(dt, v, turning, on = true, cut = false) {
  const P = PACKS[PW.pack],
    e = LOAD.eff / 100,
    sp = Math.abs(v) / 1.111;
  const br = {
    pi: on ? LOAD.pi / e : 0,
    mcu: on ? LOAD.mcu / e : 0,
    motor: cut ? 0 : LOAD.motor * sp,
    servo: on ? (LOAD.servo / e) * (0.35 + 0.65 * Math.min(1, turning * 4)) : 0,
  };
  PW.br = br;
  PW.w = br.pi + br.mcu + br.motor + br.servo;
  PW.ocv = ocv(PW.soc) * P.s;
  const R = (P.s * RC) / P.p + RW,
    D = PW.ocv * PW.ocv - 4 * R * PW.w;
  PW.v = D > 0 ? (PW.ocv + Math.sqrt(D)) / 2 : PW.ocv / 2;
  PW.i = PW.v ? PW.w / PW.v : 0;
  if (dt) {
    const wh = ((PW.w * dt) / 3600) * PW.rate;
    PW.used += wh;
    PW.soc = clamp(PW.soc - wh / P.wh, 0, 1);
  }
  const full = (LOAD.pi + LOAD.mcu + LOAD.servo * 0.5) / e + LOAD.motor;
  PW.full = full;
  PW.rt = (P.wh * Math.max(0, PW.soc - (1 - LOAD.use / 100))) / full;
  PW.cell = PW.v / P.s;
  PW.warn = PW.cell <= CRIT || PW.soc <= 0.02 ? 2 : PW.cell <= LOWV || PW.soc <= 0.2 ? 1 : 0;
  return PW;
}
export const rail = {
  pi: '5 V/5 A, qua USB-C',
  mcu: '5 V cho NUCLEO và Blue Pill, 3,3 V cho CAN lấy từ board',
  motor: () => `điện áp pack, tối đa ${PACKS[PW.pack].vf.toFixed(1).replace('.', ',')} V`,
  servo: '6 V, theo servo sẽ chọn',
};
