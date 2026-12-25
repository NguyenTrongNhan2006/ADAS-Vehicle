// CAN logic theo docs/can_communication.md: Classical CAN, ID 11 bit, 500 kbit/s. Chỉ mô phỏng ở mức frame.
export const FR = {
  0x080: {n: 'AEB', t: 'Nguy cơ AEB', tx: 'Vision', rx: 'Central', dlc: 3, per: 50, to: 150, c: 'aeb'},
  0x100: {n: 'LKA', t: 'Hình học làn', tx: 'Vision', rx: 'Central', dlc: 6, per: 50, to: 150, c: 'lka'},
  0x180: {n: 'TSR', t: 'Giới hạn tốc độ', tx: 'Vision', rx: 'Central', dlc: 4, per: 100, to: 300, c: 'tsr'},
  0x200: {n: 'Vehicle Status', t: 'Trạng thái xe', tx: 'Central', rx: 'BCM', dlc: 5, per: 50, to: 150, c: 'central'},
  0x280: {n: 'Assist Request', t: 'Yêu cầu hỗ trợ', tx: 'BCM', rx: 'Central', dlc: 2, per: 100, to: 300, c: 'bcm'},
};
export const IDS = [0x080, 0x100, 0x180, 0x200, 0x280];
export const hex = (v, n = 2) => v.toString(16).toUpperCase().padStart(n, '0');
const i16 = v => {
    v = Math.max(-32768, Math.min(32767, Math.round(v))) & 0xffff;
    return [v & 255, v >> 8];
  },
  r16 = (a, b) => {
    const v = a | (b << 8);
    return v > 32767 ? v - 65536 : v;
  };
/* payload không tính B0 (counter) */
export const enc = {
  0x080: d => (d.valid ? [1 | (d.hazard ? 2 : 0), Math.round(d.conf)] : [0, 0]),
  0x100: d => (d.valid ? [1, ...i16(d.off), ...i16(d.psi * 100)] : [0, 0, 0, 0, 0]),
  0x180: d => (d.valid ? [1, d.has ? 1 : 0, d.has ? d.lim : 0] : [0, 0, 0]),
  0x200: d => [d.mode, (d.aeb ? 1 : 0) | (d.lka ? 2 : 0) | (d.tsr ? 4 : 0), d.tsr ? d.lim : 0, d.err],
  0x280: d => [d.req ? 1 : 0],
};
export const dec = {
  0x080: b => ({valid: !!(b[1] & 1), hazard: !!(b[1] & 2), conf: b[2]}),
  0x100: b => ({valid: !!(b[1] & 1), off: r16(b[2], b[3]), psi: r16(b[4], b[5]) / 100}),
  0x180: b => ({valid: !!(b[1] & 1), has: b[2] == 1, lim: b[3]}),
  0x200: b => ({mode: b[1], aeb: !!(b[2] & 1), lka: !!(b[2] & 2), tsr: !!(b[2] & 4), lim: b[3], err: b[4]}),
  0x280: b => ({req: !!(b[1] & 1)}),
};
/* giá trị hợp lệ theo layout */
const okLayout = {
  0x080: b => b[2] <= 100,
  0x100: b => {
    const h = r16(b[4], b[5]);
    return h >= -18000 && h <= 17999;
  },
  0x180: b => !(b[1] & 1) || (b[2] == 0 && b[3] == 0) || (b[2] == 1 && b[3] > 0),
  0x200: b => b[1] <= 3 && (b[2] & 4 || b[3] == 0),
  0x280: () => true,
};
export const text = {
  0x080: d => (d.valid ? `HAZARD=${d.hazard ? 1 : 0}, tin cậy ${d.conf} %` : 'VALID=0'),
  0x100: d =>
    d.valid
      ? `offset ${d.off > 0 ? '+' : ''}${d.off} mm, heading ${d.psi > 0 ? '+' : ''}${d.psi.toFixed(2).replace('.', ',')}°`
      : 'VALID=0',
  0x180: d => (d.valid ? (d.has ? `giới hạn ${d.lim} km/h` : 'không có giới hạn') : 'VALID=0'),
  0x200: d =>
    `${['tắt hỗ trợ', 'sẵn sàng', 'đang hỗ trợ', 'dừng thử nghiệm'][d.mode]}${d.aeb ? ', AEB' : ''}${d.lka ? ', LKA' : ''}${d.tsr ? `, TSR ${d.lim}` : ''}${d.err ? `, lỗi 0x${hex(d.err)}` : ''}`,
  0x280: d => `ASSIST_REQ=${d.req ? 1 : 0}`,
};
/* bên nhận: DLC, layout, counter tiến 1..127, timeout */
export class Rx {
  constructor(id) {
    this.id = id;
    this.f = FR[id];
    this.reset();
  }
  reset() {
    this.last = null;
    this.at = -1e9;
    this.d = null;
    this.state = 'chưa nhận';
    this.rej = 0;
  }
  on(b, t) {
    if (b.length != this.f.dlc || !okLayout[this.id](b)) {
      this.rej++;
      this.why = 'sai DLC hoặc layout';
      return false;
    }
    if (this.last != null) {
      const d = (b[0] - this.last) & 255;
      if (d < 1 || d > 127) {
        this.rej++;
        this.why = d ? 'counter đi lùi' : 'counter trùng';
        return false;
      }
    }
    this.last = b[0];
    this.at = t;
    this.d = dec[this.id](b);
    this.state = 'd' in this && this.d.valid === false ? 'VALID=0' : 'hợp lệ';
    return true;
  }
  tick(t) {
    if (this.at > -1e8 && t - this.at > this.f.to && this.state != 'timeout') {
      this.last = null;
      this.state = 'timeout';
      return true;
    }
    return false;
  }
  get ok() {
    return this.state == 'hợp lệ';
  }
  age(t) {
    return this.at < -1e8 ? null : t - this.at;
  }
}
class Bus {
  constructor() {
    this.reset();
  }
  reset() {
    this.q = [];
    this.log = [];
    this.cnt = {};
    this.st = {};
    this.drop = {};
    this.freeze = {};
    this.off = {Vision: false, Central: false, BCM: false};
    this.subs = this.subs || [];
    this.bits = 0;
    this.win = [];
    for (const i of IDS) {
      this.cnt[i] = 0;
      this.st[i] = {n: 0, b: null, t: -1e9, from: ''};
    }
  }
  next(id) {
    const c = this.cnt[id];
    if (!this.freeze[id]) this.cnt[id] = (c + 1) & 255;
    return c;
  }
  send(node, id, pay, t) {
    if (this.off[node]) return;
    const b = [this.next(id), ...pay];
    if (this.drop[id]) return;
    this.q.push({id, b, node, t});
  }
  inject(id, b, t) {
    this.q.push({id, b, node: 'PC', t});
  }
  /* phân xử: ID nhỏ đi trước trong cùng một nhịp */
  flush(t) {
    this.q.sort((a, b) => a.id - b.id);
    for (const f of this.q) {
      f.t = t;
      const n = 47 + 8 * f.b.length;
      this.win.push([t, Math.round(n * 1.1)]);
      const s = this.st[f.id];
      if (s) {
        s.n++;
        s.b = f.b;
        s.t = t;
        s.from = f.node;
      }
      f.res = [];
      for (const u of this.subs)
        if (!this.off[u.node] && u.node != f.node) {
          const r = u.on(f, t);
          if (r != null) f.res.push([u.node, r]);
        }
      this.log.push(f);
      if (this.log.length > 400) this.log.splice(0, 120);
      this.onframe && this.onframe(f);
    }
    this.q.length = 0;
    while (this.win.length && this.win[0][0] < t - 1000) this.win.shift();
  }
  get load() {
    return (this.win.reduce((a, b) => a + b[1], 0) / 500000) * 100;
  }
}
export const bus = new Bus();
