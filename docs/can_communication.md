# Giao tiếp CAN Bus

Dùng Classical CAN, ID chuẩn 11 bit, 500 kbit/s cho bring-up. STM32H743ZI chạy FDCAN ở chế độ Classical CAN. STM32F103 dùng bxCAN. Raspberry Pi 5 dùng CAN controller ngoài qua SPI và SocketCAN. Mỗi ECU dùng SN65HVD230 (3.3V). [ST RM0433](https://www.st.com/resource/en/reference_manual/dm00314099-stm32h742-stm32h743-753-and-stm32h750-value-line-advanced-arm-based-32-bit-mcus-stmicroelectronics.pdf) · [ST RM0008](https://www.st.com/resource/en/reference_manual/rm0008-stm32f103xx-advanced-armbased-32bit-mcus-stmicroelectronics.pdf) · [TI SN65HVD230](https://www.ti.com/product/SN65HVD230)

## Frame đề xuất cho bring-up

DLC là số byte payload. `B0` là byte đầu, `b0` là bit thấp nhất của một byte. Số 16 bit dùng little-endian, số có dấu dùng bù hai (`i16`). `B0` là rolling counter `u8` riêng cho mỗi ID, bắt đầu từ `0` sau reset và tăng modulo 256 mỗi lần phát frame mới. Bit dự trữ gửi bằng `0` và bên nhận bỏ qua.

| ID | Frame và hướng | DLC | Byte layout | Chu kỳ | Timeout |
| --- | --- | ---: | --- | ---: | ---: |
| `0x080` | Nguy cơ AEB · Vision → Central | 3 | `B0` counter · `B1` b0 `VALID`, b1 `HAZARD` · `B2` độ tin cậy `u8` (1 %/LSB, 0–100 %) | 50 ms | 150 ms |
| `0x100` | Hình học làn LKA · Vision → Central | 6 | `B0` counter · `B1` b0 `VALID` · `B2–B3` lane offset `i16` (1 mm/LSB) · `B4–B5` heading error `i16` (0,01 °/LSB) | 50 ms | 150 ms |
| `0x180` | Giới hạn TSR · Vision → Central | 4 | `B0` counter · `B1` b0 `VALID` · `B2` loại trạng thái `u8` (0 = không có giới hạn, 1 = có giới hạn) · `B3` giới hạn `u8` (1 km/h/LSB) | 100 ms | 300 ms |
| `0x200` | Trạng thái xe · Central → BCM | 5 | `B0` counter · `B1` chế độ `u8` · `B2` bitmap trạng thái · `B3` giới hạn TSR đang áp dụng `u8` (1 km/h/LSB) · `B4` bitmap lỗi | 50 ms | 150 ms |
| `0x280` | Yêu cầu hỗ trợ · BCM → Central | 2 | `B0` counter · `B1` b0 `ASSIST_REQ` (0 = tắt, 1 = bật) | 100 ms | 300 ms |

- `0x080` dùng `HAZARD=1` khi Vision báo nguy cơ phía trước. `VALID=1, HAZARD=0` là kết luận hợp lệ rằng chưa phát hiện nguy cơ. Độ tin cậy áp dụng cho kết luận đó hoặc kết luận có nguy cơ. ID thấp nhất dành cho frame AEB để ưu tiên phân xử trên bus.
- `0x100` lấy chiều dương khi tâm làn nằm bên phải tâm xe và khi hướng tiếp tuyến của làn quay sang phải so với hướng xe. Heading error chuẩn hóa về `[-180,00°; 179,99°]`.
- `0x180` gửi trạng thái giới hạn đang hiệu lực. `B3` bằng `0` khi `B2=0` và nằm trong `1–255` khi `B2=1`. Vision duy trì giới hạn đã xác nhận cho đến khi cập nhật hoặc xóa giới hạn. Các giá trị `B2` khác được dành riêng.
- `0x200` dùng `B1` với `0` = tắt hỗ trợ, `1` = sẵn sàng, `2` = đang hỗ trợ, `3` = dừng thử nghiệm. `B2` có b0 = AEB đang can thiệp, b1 = LKA đang can thiệp, b2 = đang áp dụng giới hạn TSR. `B3` bằng `0` khi b2 bằng `0`. Trong `B4`, b0/b1/b2 lần lượt báo input AEB/LKA/TSR mất hiệu lực, b3 báo mất yêu cầu BCM, b4 báo bus-off đã ghi nhận và b5 báo lỗi điều khiển.
- `0x280` gửi trạng thái yêu cầu sau debounce theo chu kỳ. BCM hiển thị chế độ Central xác nhận qua `0x200`.

## Hợp lệ và timeout

Vision vẫn phát theo chu kỳ khi không có kết quả mới. Nếu pipeline báo lỗi hoặc mẫu dùng để kết luận đã đạt tuổi timeout của frame, đặt `VALID=0` và đặt phần dữ liệu còn lại về `0`, trừ counter. Với TSR, mẫu để tính tuổi là lần quan sát gần nhất xác nhận pipeline còn hoạt động. Trạng thái giới hạn đang hiệu lực có thể được giữ qua nhiều mẫu.

Bên nhận dùng đồng hồ monotonic và mốc nhận frame gần nhất có đúng ID, DLC, giá trị hợp lệ theo layout và counter tiến. Với mỗi ID, nhận counter đầu tiên làm mốc. Sau đó nhận chênh lệch modulo 256 từ `1` đến `127`. Frame trùng hoặc đi lùi không làm mới timeout. Khi hết timeout, xóa mốc counter để đồng bộ lại. Frame `VALID=0` xác nhận Vision còn truyền nhưng làm mất hiệu lực tín hiệu ngay khi nhận.

| ID | Xử lý khi timeout hoặc mất hiệu lực |
| --- | --- |
| `0x080`, `0x100` | Central vô hiệu hóa hỗ trợ và yêu cầu dừng thử nghiệm. |
| `0x180` | Central báo mất TSR, ngừng dùng giới hạn đã hết hiệu lực và tránh tự tăng setpoint. |
| `0x200` | BCM báo mất liên lạc và xóa trạng thái hỗ trợ cùng giới hạn tốc độ trên màn hình. |
| `0x280` | Central hủy yêu cầu hỗ trợ và yêu cầu dừng thử nghiệm nếu xe đang chạy. |

Khi khởi động, coi đầu vào là chưa hợp lệ cho tới khi nhận frame hợp lệ. Sau lỗi buộc dừng hoặc bus-off, chỉ cho phép bật lại khi bus ổn định, đầu vào cần thiết còn hiệu lực và Central đã nhận yêu cầu tắt rồi bật từ BCM. Kiểm chứng các chu kỳ và timeout đề xuất trên bàn thử bằng log CAN và phép đo latency đầu cuối trước khi chạy xe.
