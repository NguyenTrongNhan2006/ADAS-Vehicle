# Giao tiếp CAN Bus

Dùng Classical CAN, ID chuẩn 11 bit, 500 kbit/s cho bring-up. STM32H743ZI chạy FDCAN ở chế độ Classical CAN. STM32F103 dùng bxCAN. Raspberry Pi 5 dùng CAN controller ngoài qua SPI và SocketCAN. Mỗi ECU dùng SN65HVD230 (3.3V). [ST RM0433](https://www.st.com/resource/en/reference_manual/dm00314099-stm32h742-stm32h743-753-and-stm32h750-value-line-advanced-arm-based-32-bit-mcus-stmicroelectronics.pdf) · [ST RM0008](https://www.st.com/resource/en/reference_manual/rm0008-stm32f103xx-advanced-armbased-32bit-mcus-stmicroelectronics.pdf) · [TI SN65HVD230](https://www.ti.com/product/SN65HVD230)

## Frame đề xuất cho bring-up

| ID | Nguồn → đích | Chu kỳ đề xuất | Tín hiệu |
| --- | --- | --- | --- |
| `0x080` | Vision → Central | 50 ms | Nguy cơ phía trước, độ tin cậy và cờ hợp lệ |
| `0x100` | Vision → Central | 50 ms | Lane offset, heading error, cờ hợp lệ |
| `0x180` | Vision → Central | 100 ms | Loại biển báo, giới hạn tốc độ và cờ hợp lệ |
| `0x200` | Central → BCM | 50 ms | Chế độ xe, trạng thái AEB/LKA, giới hạn TSR và mã lỗi |
| `0x280` | BCM → Central | 100 ms | Yêu cầu bật/tắt hỗ trợ từ nút điều khiển |

ID nguy cơ thấp nhất để được ưu tiên khi phân xử bus. Vision gửi trạng thái hợp lệ định kỳ kể cả khi không phát hiện đối tượng. Trước khi viết firmware, chốt DLC (tối đa 8 byte), byte order, scale, đơn vị, cờ hợp lệ và rolling counter cho từng frame.

Dùng thời điểm nhận trên ECU để kiểm tra timeout. Mốc ban đầu là ba chu kỳ mỗi frame, cần kiểm chứng theo latency thực tế. Khi dữ liệu lane hoặc nguy cơ stale, Central vô hiệu hóa lệnh hỗ trợ và đưa mô hình về trạng thái dừng thử nghiệm. BCM báo lỗi khi mất trạng thái từ Central. Khi có bus-off, ghi nhận lỗi và chỉ cho phép chạy lại khi bus ổn định, dữ liệu hợp lệ và người vận hành xác nhận.
