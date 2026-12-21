# Central ECU · STM32H743ZI

- Dùng FreeRTOS cho luồng nhận CAN, vòng điều khiển định kỳ và giám sát lỗi. FDCAN chạy Classical CAN qua SN65HVD230 (3.3V).
- Kiểm tra độ mới và tính hợp lệ của perception trước khi chạy PID. AEB được ưu tiên hơn LKA và lệnh chạy tiến khi có nguy cơ.
- Xác nhận trên bàn thử: RX/TX với BCM, timeout, bus-off, giới hạn đầu ra và trạng thái dừng khi reset hoặc mất liên lạc.

Tham chiếu [giao tiếp CAN](../../docs/can_communication.md) và [sơ đồ khối](../../docs/schematic_and_block_diagram.md).
