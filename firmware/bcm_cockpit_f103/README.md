# BCM/Cockpit ECU · STM32F103

- Dùng bxCAN qua SN65HVD230 (3.3V). Nhận chế độ xe, trạng thái LKA/AEB, giới hạn tốc độ TSR và mã lỗi từ Central ECU.
- Debounce nút hỗ trợ, gửi yêu cầu chế độ qua CAN và hiển thị trạng thái đã được Central xác nhận.
- Xác nhận trên bàn thử: lọc ID, xử lý nút, cập nhật hiển thị và báo mất liên lạc khi trạng thái Central hết hạn.

Tham chiếu [giao tiếp CAN](../../docs/can_communication.md).
