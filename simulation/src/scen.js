// Kịch bản theo từng môi trường. Mọi vị trí tính bằng mét, tốc độ bằng m/s thật.
import {at, LW, LEN, SEG, SBEND, CROSS, ENV, E} from './road.js';
const P = Math.PI / 2,
  on = (s, off, t, o = {}) => {
    const p = at(s, off);
    return {t, x: p.x, z: p.z, r: p.h + ((o.dr || 0) * Math.PI) / 180, ...o};
  };
const sign = (s, n) => on(s, LW + (E.real ? 1.15 : 0.1), 's' + n),
  walk = (s, off, o) => ({...on(s, off, 'person'), r: at(s).h - P, ...o}),
  L = () => LW / 2;
const real = ['street'],
  any = ['street', 'mini'],
  mini = ['mini'];
export const SCEN = {
  city: {
    n: 'Chạy cả tuyến',
    tag: 'Tổng hợp',
    env: any,
    d: {
      street:
        'Đường phố kích thước thật: ô tô, xe máy hai chiều, xe đỗ sát lề, người đi bộ. Robot dài 34 cm chạy sát mặt đất trong làn 3,5 m.',
      mini: 'Chạy cả sa bàn: biển báo, xe mô hình hai chiều, người mô hình băng qua, cọc tiêu.',
    },
    street: () => ({
      start: {s: 9},
      par: {cruise: 4},
      make: () => [
        on(17, -L(), 'car', {mv: 'lane'}),
        on(75, -L(), 'van', {mv: 'lane'}),
        on(170, -L(), 'moto', {mv: 'lane'}),
        on(LEN - 42, L(), 'moto', {mv: 'lane', v: 5}),
        on(19.5, 3.0, 'car'),
        on(26, 3.0, 'moto'),
        sign(14, 50),
        walk(16.2, 5.6, {dr: 0}),
        walk(33, 5.2, {mv: 'dart', a: 10.6, v: 1.3, trig: 3.2}),
        on(41, -5.2, 'person', {mv: 'cross', a: 9, v: 1.1}),
        on(23, 3.15, 'low', {dr: 80}),
      ],
    }),
    mini: () => ({
      start: {s: 0.9},
      par: {cruise: 5},
      make: () => [
        sign(2.4, 5),
        sign(SEG[4].s + 1, 4),
        sign(LEN - 4.2, 5),
        on(3.4, -L(), 'car', {mv: 'lane', v: 0.85}),
        on(12.5, -L(), 'van', {mv: 'lane', v: 0.7}),
        on(25, -L(), 'moto', {mv: 'lane'}),
        on(5.8, 0.5, 'person'),
        on(SEG[9].s + 0.4, 0.49, 'car'),
        walk(SEG[2].s + 1.3, 0.5, {mv: 'dart', a: 0.98, v: 0.32, trig: 1.25}),
        on(LEN - 5.6, L(), 'moto', {mv: 'lane', v: 1.2}),
        on(SEG[4].s + 1.9, 0.37, 'cone'),
        on(SEG[4].s + 2.05, 0.37, 'cone'),
        on(SEG[4].s + 2.2, 0.37, 'cone'),
      ],
    }),
  },
  lka: {
    n: 'Lệch làn',
    tag: 'LKA',
    env: any,
    d: {
      street: 'Robot xuất phát lệch trái 0,9 m và chếch 14° trong làn 3,5 m. LKA kéo về giữa làn.',
      mini: 'Robot xuất phát lệch trái 11 cm và chếch 9°. LKA kéo về giữa làn rồi bám qua cua phải và đoạn chữ S.',
    },
    street: () => ({start: {s: 9, off: -0.9, dh: -14}, par: {cruise: 4}, make: () => [on(40, -L(), 'car', {mv: 'lane'})]}),
    mini: () => ({
      start: {s: 1.2, off: -0.11, dh: -9},
      par: {cruise: 4},
      make: () => [on(3.3, -L(), 'car', {mv: 'lane', v: 0.8}), on(15, -L(), 'moto', {mv: 'lane'})],
    }),
  },
  curve: {
    n: 'Đoạn chữ S',
    tag: 'LKA',
    env: mini,
    d: {mini: 'Vào cua trái rồi qua đoạn chữ S ở 5 km/h. Tắt LKA hoặc bấm đẩy lệch để so sánh.'},
    mini: () => ({start: {s: SEG[8].s - 0.6}, par: {cruise: 5}, make: () => [on(SBEND[1] + 2.5, -L(), 'van', {mv: 'lane', v: 0.7})]}),
  },
  tsr: {
    n: 'Biển tốc độ',
    tag: 'TSR',
    env: any,
    d: {
      street: 'Biển 50 dành cho ô tô được nhận dạng nhưng không làm đổi tốc độ, vì robot tối đa 5,4 km/h. Biển 5 thì có.',
      mini: 'Biển của sa bàn ghi km/h thật của robot: 4, 3, 4 rồi hết giới hạn.',
    },
    street: () => ({
      start: {s: 9},
      par: {cruise: 5.4},
      make: () => [sign(13.5, 50), sign(20, 5), sign(30, 0), on(34, -L(), 'car', {mv: 'lane'})],
    }),
    mini: () => ({
      start: {s: 0.9},
      par: {cruise: 5},
      make: () => [
        sign(2.6, 4),
        sign(SEG[2].s + 1.05, 3),
        sign(SEG[4].s + 1, 4),
        sign(CROSS[1] - 1.3, 0),
        on(9, -L(), 'car', {mv: 'lane', v: 0.85}),
      ],
    }),
  },
  walk: {
    n: 'Người cắt ngang',
    tag: 'AEB',
    env: any,
    d: {
      street: 'Người cao 1,7 m bước từ vỉa hè cắt ngang trước robot với 1,3 m/s.',
      mini: 'Người mô hình khuất sau xe đỗ rồi bước ra khi robot tới gần.',
    },
    street: () => ({start: {s: 9}, par: {cruise: 4}, make: () => [walk(13.6, 4.9, {mv: 'dart', a: 10.4, v: 1.3, trig: 3.2})]}),
    mini: () => ({
      start: {s: 0.9},
      par: {cruise: 4},
      make: () => [on(3.62, 0.47, 'car'), walk(4.1, 0.55, {mv: 'dart', a: 1.1, v: 0.36, trig: 1.22})],
    }),
  },
  motox: {
    n: 'Xe máy chạy ngang',
    tag: 'AEB',
    env: any,
    d: {
      street: 'Xe máy không nhường đường, cắt ngang ngã tư với 4 m/s. Nó chỉ lọt vào khung hình khi robot đã tới sát ngã tư.',
      mini: 'Xe mô hình không nhường đường ở ngã tư. Với camera 66° robot thấy muộn và va chạm. Đổi sang 102° rồi bấm Đặt lại để so sánh.',
    },
    street: () => ({
      start: {s: CROSS[1] - 7},
      par: {cruise: 4},
      make: () => [on(LEN - 13.5, L(), 'moto', {mv: 'lane', v: 4, rude: 1, blind: 1}), walk(CROSS[1] + 5.2, 5.6, {})],
    }),
    mini: () => ({
      start: {s: CROSS[1] - 3.3},
      par: {cruise: 4},
      make: () => [
        on(LEN - 3.62, L(), 'car', {mv: 'lane', v: 1.1, rude: 1}),
        on(CROSS[1] + 0.51, 0.53, 'person'),
        on(2, -L(), 'car', {mv: 'lane', v: 0.6}),
      ],
    }),
  },
  park: {
    n: 'Ô tô đỗ che khuất',
    tag: 'AEB',
    env: any,
    d: {
      street: 'Ô tô 4,5 m đỗ sát lề che tầm nhìn, người bước ra ngay trước đầu xe.',
      mini: 'Xe mô hình đỗ sát lề che tầm nhìn, người mô hình bước ra ngay trước đầu xe.',
    },
    street: () => ({
      start: {s: 9},
      par: {cruise: 4},
      make: () => [on(14.2, 3.02, 'car'), walk(17.15, 4.6, {mv: 'dart', a: 9.8, v: 1.3, trig: 3.2})],
    }),
    mini: () => ({
      start: {s: 0.9},
      par: {cruise: 4},
      make: () => [on(3.4, 0.4, 'car'), walk(3.78, 0.55, {mv: 'dart', a: 1.1, v: 0.36, trig: 1.05})],
    }),
  },
  low: {
    n: 'Vật thấp sát đất',
    tag: 'AEB',
    env: any,
    d: {
      street: 'Thanh gỗ cao 4 cm nằm ngang làn. Ở xa nó chỉ chiếm vài điểm ảnh, nên robot thấy muộn hơn hẳn so với thùng hàng.',
      mini: 'Thanh cao 2,2 cm nằm ngang làn. Với camera 102° robot thấy muộn, dừng quá sát, thanh lọt vào vùng mù dưới ống kính rồi xe đi tiếp và chạm. Đổi camera ở Điều kiện và thông số để so sánh.',
    },
    street: () => ({start: {s: 9}, par: {cruise: 4}, make: () => [on(14, L(), 'low')]}),
    mini: () => ({start: {s: 0.9}, par: {cruise: 4}, make: () => [on(3.9, L(), 'low')]}),
  },
  stat: {
    n: 'Vật cản tĩnh',
    tag: 'AEB',
    env: any,
    d: {
      street: 'Thùng hàng 50 cm rơi giữa làn. AEB phanh và giữ xe cho tới khi bạn kéo thùng ra.',
      mini: 'Thùng hàng giữa làn, gần vùng kiểm tra phanh. AEB giữ xe cho tới khi bạn kéo thùng ra.',
    },
    street: () => ({start: {s: 9}, par: {cruise: 4}, make: () => [on(14.5, L(), 'crate', {dr: 20}), on(46, -L(), 'car', {mv: 'lane'})]}),
    mini: () => ({
      start: {s: LEN - 5.6},
      par: {cruise: 5},
      make: () => [on(LEN - 2.24, L(), 'crate', {dr: 20}), on(13, -L(), 'car', {mv: 'lane'})],
    }),
  },
  lead: {
    n: 'Xe trước dừng gấp',
    tag: 'AEB',
    env: any,
    d: {
      street: 'Xe đẩy hàng đi trước cùng tốc độ, dừng ở giây thứ 6, đi tiếp ở giây thứ 10.',
      mini: 'Xe mô hình chạy trước cùng tốc độ, phanh gấp ở giây thứ 6, đi tiếp ở giây thứ 10.',
    },
    street: () => ({
      start: {s: 9},
      par: {cruise: 4},
      make: () => [
        on(11.6, L(), 'cart', {
          mv: 'lane',
          v: 1.11,
          ev: [
            {t: 6, v: 0},
            {t: 10, v: 1.3},
          ],
        }),
      ],
    }),
    mini: () => ({
      start: {s: 0.9},
      par: {cruise: 4},
      make: () => [
        on(2.25, L(), 'car', {
          mv: 'lane',
          v: 1.11,
          ev: [
            {t: 6, v: 0},
            {t: 10, v: 1.25},
          ],
        }),
        on(10, -L(), 'van', {mv: 'lane'}),
      ],
    }),
  },
  avoid: {
    n: 'Né vật cản',
    tag: 'Thử nghiệm',
    env: any,
    d: {
      street: 'Experimental, tách khỏi AEB: Vision dịch tâm làn tham chiếu để vòng qua thùng hàng.',
      mini: 'Experimental, tách khỏi AEB: Vision dịch tâm làn tham chiếu để vòng qua xe đỗ khi làn ngược trống.',
    },
    street: () => ({start: {s: LEN - 56}, par: {cruise: 4, avoid: true}, make: () => [on(LEN - 49, L(), 'crate')]}),
    mini: () => ({
      start: {s: LEN - 5.65},
      par: {cruise: 4, avoid: true},
      make: () => [on(LEN - 3.05, L(), 'car'), on(15, -L(), 'car', {mv: 'lane'})],
    }),
  },
  cam: {
    n: 'Camera mất dữ liệu',
    tag: 'Lỗi',
    env: any,
    d: 'Camera mất hình ở giây thứ 5. Vision vẫn phát frame nhưng VALID=0, Central dừng thử nghiệm.',
    cfg: () => ({
      start: {s: E.real ? 9 : 1.2},
      par: {cruise: 4},
      make: () => [on(E.real ? 30 : 7, -L(), 'car', {mv: 'lane'})],
      ev: [[5000, 'flt', 'cam', 'Camera mất dữ liệu']],
    }),
  },
  cto: {
    n: 'CAN timeout',
    tag: 'Lỗi',
    env: any,
    d: 'Từ giây thứ 5 frame 0x100 bị chặn trên bus. Sau 150 ms Central coi là hết hạn và dừng. Xem đường tới hạn ở tab CAN.',
    cfg: () => ({
      start: {s: E.real ? 9 : 1.2},
      par: {cruise: 4},
      make: () => [on(E.real ? 30 : 7, -L(), 'car', {mv: 'lane'})],
      ev: [[5000, 'drop', 0x100, 'Chặn frame 0x100 trên bus']],
    }),
  },
  delay: {
    n: 'Perception bị trễ',
    tag: 'Lỗi',
    env: any,
    d: 'Từ giây thứ 4 độ trễ xử lý lên 160 ms, vượt tuổi mẫu cho phép 150 ms. Vision phát VALID=0.',
    cfg: () => ({
      start: {s: E.real ? 9 : 1.2},
      par: {cruise: 4},
      make: () => [on(E.real ? 30 : 7, -L(), 'car', {mv: 'lane'})],
      ev: [[4000, 'lat', 160, 'Độ trễ xử lý ảnh tăng lên 160 ms']],
    }),
  },
  bat: {
    n: 'Pin yếu',
    tag: 'Nguồn',
    env: any,
    d: 'Pin bắt đầu ở 24 % và được tua nhanh 120 lần. Cảnh báo thì chạy nửa tốc độ, cạn thì dừng.',
    cfg: () => ({
      start: {s: E.real ? 9 : 1.2, soc: 0.24, rate: 120},
      par: {cruise: 4},
      make: () => [on(E.real ? 30 : 7, -L(), 'car', {mv: 'lane'})],
    }),
  },
  yard: {
    n: 'Sân trường',
    tag: 'AEB',
    env: ['campus'],
    d: 'Đường nội bộ cạnh sân trường: học sinh băng qua, xe đẩy đi cùng chiều, biển 5 km/h.',
    campus: () => ({
      start: {s: 3},
      par: {cruise: 4.6},
      make: () => [
        sign(6.5, 5),
        walk(11.5, 4.0, {mv: 'dart', a: 8, v: 1.4, trig: 2.6}),
        on(19, -4, 'person', {mv: 'cross', a: 7, v: 1.1}),
        on(45, -L(), 'moto', {mv: 'lane', v: 2.6}),
        on(24, 3.6, 'person'),
      ],
    }),
  },
  lot: {
    n: 'Bãi đỗ xe',
    tag: 'AEB',
    env: ['campus'],
    d: 'Ô tô lùi ra khỏi bãi đỗ cắt ngang đường nội bộ.',
    campus: () => {
      const s = SEG[4].s + 3;
      return {
        start: {s: s},
        par: {cruise: 4},
        make: () => [
          {...on(s + 7, 5.6, 'car'), r: at(s + 7).h - P, mv: 'dart', a: 5.2, v: 1.5, trig: 4.2},
          on(8, -L(), 'moto', {mv: 'lane', v: 2.6}),
        ],
      };
    },
  },
  scale: {
    n: 'So sánh tỷ lệ',
    tag: 'Tỷ lệ',
    env: ['street'],
    view: 'scale',
    d: 'Robot, người trưởng thành, xe máy và ô tô đứng cạnh nhau trên cùng mặt đường. Số đo trên nhãn lấy từ bounding box của mesh, không gõ tay.',
    street: () => {
      const s = 15.4;
      return {
        start: {s: s},
        par: {cruise: 4},
        noarm: 1,
        make: () => [on(s + 1.05, L(), 'person', {dr: 90}), on(s + 3.0, L(), 'moto'), on(s + 7.0, L(), 'car')],
      };
    },
  },
  own: {
    n: 'Tự dựng',
    tag: 'Của bạn',
    env: ['street', 'campus', 'mini'],
    d: 'Môi trường trống để bạn tự đặt vật thể ở tab Môi trường. Bố cục được giữ riêng cho từng môi trường.',
    cfg: () => ({start: {s: E.real ? 9 : 0.9}, par: {cruise: 4}, make: () => []}),
  },
};
export const FIRST = {street: 'city', campus: 'yard', mini: 'city'};
export const cfg = k => {
  const c = SCEN[k];
  return (c[ENV] || c.cfg)();
};
export const desc = k => {
  const d = SCEN[k].d;
  return typeof d == 'string' ? d : d[ENV];
};
