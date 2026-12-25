# ADAS Vehicle 3D Simulation

Mô phỏng 3D tương tác của robot 4 bánh ADAS trong repository này: LKA, TSR, AEB và năm frame CAN. Trang web tĩnh, không cần build, không cần Internet khi chạy.

> Engineering Prototype Simulation. FSM ở đây là **PROPOSED SIMULATION FSM — NOT PRODUCTION FIRMWARE**. Không có AI inference: kết quả camera tính từ hình học cảnh 3D cộng nhiễu.

| Tab | Dùng để |
|---|---|
| Lái | Chọn kịch bản, bật tắt LKA/TSR/AEB, tạo lỗi, đổi camera, ánh sáng và độ trễ |
| Môi trường | Thêm, xoá, kéo, xoay xe, người, vật cản, biển báo |
| Phần cứng | Xem linh kiện, tách tầng, đổi vật liệu khung, chỉnh độ cao và góc chúi camera |
| Nguồn | Chọn pack pin, xem phân phối nguồn, ước tính công suất và thời gian chạy |
| CAN | Xem từng frame, luồng dữ liệu, gửi frame thử |

## Chạy tại máy

Cần Python 3 và trình duyệt có WebGL 2 (Chrome, Edge, Firefox, Safari bản mới).

```bash
cd simulation
python serve.py
```

Mở <http://localhost:8000>. Bấm đúp `index.html` sẽ không chạy, vì trình duyệt chặn ES module trên `file://`.

## Đưa lên GitHub Pages

Chưa bật sẵn. Khi cần:

1. Chép `simulation/deploy/pages.yml` thành `.github/workflows/pages.yml`.
2. Vào Settings → Pages → Build and deployment → Source, chọn **GitHub Actions**.
3. Push lên `main`. Trang nằm tại `https://nguyentrongnhan2006.github.io/ADAS-Vehicle/`.

Mọi đường dẫn đều là tương đối.

## Tỷ lệ

1 world unit = 1 mét ở mọi nơi: hình, va chạm, camera, tốc độ, phanh. Kịch bản **So sánh tỷ lệ** đo lại bounding box của mesh.

| Vật | Kích thước đo được |
|---|---|
| Robot | 0,34 × 0,20 × 0,18 m |
| Người trưởng thành | cao 1,74 m |
| Xe máy và người lái | dài 1,85 m, cao 1,63 m |
| Ô tô | dài 4,56 m, cao 1,50 m |

Có ba môi trường. Đường phố (làn 3,5 m) và trường học kèm bãi đỗ (làn 3,0 m) thuộc Thế giới thực. Sa bàn có làn 36 cm và xe mô hình.

## Cấu trúc

```text
simulation/
├── index.html            giao diện
├── css/style.css
├── src/
│   ├── main.js           điểm vào: vòng lặp, chuột, bàn phím
│   ├── sim.js            perception hình học, FSM đề xuất, động học
│   ├── can.js            năm frame theo docs/can_communication.md
│   ├── scen.js           kịch bản
│   ├── objects.js        người, xe, vật cản, biển báo
│   ├── body.js           thân xe giao thông
│   ├── road.js           ba môi trường
│   ├── robot.js          khung, linh kiện, dây
│   ├── power.js          pin và tải điện
│   ├── view.js           góc nhìn, ảnh camera, lớp hiển thị
│   ├── ui.js             bảng điều khiển
│   ├── core.js           renderer, vật liệu, hàm dựng hình
│   └── photos.js         toạ độ ảnh board
├── assets/               ảnh board và font
├── vendor/three/         three.js r169
├── deploy/pages.yml      workflow mẫu cho GitHub Pages
└── serve.py              web server để chạy tại máy
```

## Độ tin cậy

**Theo tài liệu repository:** ID, độ dài, chu kỳ, timeout, thứ tự byte và luật counter/VALID của các frame `0x080`, `0x100`, `0x180`, `0x200`, `0x280`; ba ECU, camera và SN65HVD230 theo BOM. Các hằng số được chép tay vào `src/can.js`, nên khi sửa `docs/can_communication.md` phải cập nhật lại ở đó.

**Estimated, chưa đo trên xe:** kích thước khung 344 × 199 mm, bánh 80 mm, tốc độ tối đa 5,4 km/h, gia tốc, lực phanh, nhiễu perception, công suất tải, SoC và thời gian chạy.

**Proposed hoặc Optional, chưa có trong BOM:** pack 18650 (mặc định 4S1P), BMS, cầu chì, công tắc chính, phân phối nguồn, các mức điện áp, nguồn servo, encoder, IMU, quạt Pi 5, giá camera chỉnh được, nút ngắt motor.

## Điểm cần chốt khi làm xe thật

- Pack 4S1P sạc đầy 16,8 V, cao hơn mức 15 V của TB6612FNG. Dùng driver có định mức cao hơn, hoặc pack 2S, 3S.
- Không cấp thẳng điện áp pack vào Raspberry Pi 5 hay board MCU.
- Trên sa bàn, camera 66° va chạm 16/16 lần khi có xe chạy ngang, bản 102° là 0/16. Ngược lại, bản 102° chạm vật thấp 16/16 lần vì vật lọt vào vùng mù dưới ống kính, bản 66° là 0/16. AEB nên nhớ vật vừa khuất.
- TSR cần giữ tốc độ nhưng BOM chưa có cảm biến tốc độ.
- Năm frame CAN hiện có chưa mang tốc độ xe và điện áp pin.

Các tỷ lệ va chạm trên là kết quả mô phỏng với một bộ thông số, không phải số đo.

## Kiểm thử

Thêm `?debug` vào URL để mở `window.__a` trong console. Bố cục Tự dựng lưu bằng `localStorage` trong trình duyệt, không gửi đi đâu.

Giấy phép của thư viện, font và ảnh: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
