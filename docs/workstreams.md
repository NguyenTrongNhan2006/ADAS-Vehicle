# Luồng công việc

| Luồng | Đầu ra đầu tiên | Tiêu chí bàn giao |
| --- | --- | --- |
| Hardware | Schematic, BOM, dây CAN và nguồn | Đối chiếu pinout/footprint, chạy ERC/DRC, đo rail và kiểm tra termination trên bàn thử |
| CAN Bus | Bảng frame và log giữa ba ECU | Xác nhận ID, chu kỳ, counter, timeout và hành vi khi mất node |
| Firmware Central ECU | FreeRTOS, nhận perception, PID và phân xử AEB/LKA | AEB ưu tiên hơn lệnh chạy tiến. Vision stale hoặc lỗi bus đưa xe về trạng thái dừng thử nghiệm |
| Firmware BCM/Cockpit | Đọc nút và hiển thị trạng thái | Thể hiện trạng thái stale, lỗi và giới hạn tốc độ từ TSR |
| Perception AI | Lane offset, biển báo và tín hiệu nguy cơ phía trước | Báo sai số, tỉ lệ bỏ sót/nhầm và latency trên Raspberry Pi 5 |
| ROS 2 / Isaac Sim | Kịch bản lệch làn, biển báo và vật cản | Replay có timestamp, đối chiếu kết quả và quyết định ECU theo từng kịch bản |

Thứ tự tích hợp: xác nhận nguồn và CAN trên bàn thử → replay perception và kiểm tra timeout → thử cơ cấu chấp hành khi bánh xe nhấc khỏi mặt đất → chạy xe tốc độ thấp trong khu vực kiểm soát với nút ngắt truyền động độc lập.
