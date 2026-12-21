# ADAS-Vehicle

Mô hình xe mini thử nghiệm ba chức năng ADAS: LKA (giữ làn), TSR (nhận dạng biển báo) và AEB (phanh khẩn cấp tự động). Bring-up trên bàn thử, sau đó chạy xe ở tốc độ thấp trong khu vực kiểm soát.

| Khối | Phần cứng đã chốt | Vai trò |
| --- | --- | --- |
| Central ECU | STM32H743ZI | FreeRTOS, phân xử LKA/AEB, PID và điều khiển cơ cấu chấp hành |
| BCM/Cockpit ECU | STM32F103 | Đọc nút, hiển thị trạng thái và cảnh báo TSR/AEB |
| Vision ECU | Raspberry Pi 5 8GB (SD 128GB) | Xử lý camera, gửi kết quả perception qua CAN Bus |
| CAN Transceiver | SN65HVD230 (3.3V) | Tầng vật lý CAN của cả ba ECU |

- [Luồng công việc và tiêu chí tích hợp](docs/workstreams.md)
- [Giao tiếp CAN](docs/can_communication.md)
- [Sơ đồ khối và nguyên tắc schematic](docs/schematic_and_block_diagram.md)
- [BOM và lựa chọn linh kiện](hardware/bom_and_selection.md) · [Ảnh module](hardware/module_images/README.md)
- [Tài liệu tham khảo: khung xe in 3D, CAN bus](reference/README.md)
- [ROS 2 và Isaac Sim](ros2_sim/README.md) · [Perception AI](perception_ai/README.md)
- [Firmware Central ECU](firmware/central_ecu_h7/README.md) · [Firmware BCM/Cockpit ECU](firmware/bcm_cockpit_f103/README.md)

Trạng thái khởi tạo: tài liệu thiết kế. Firmware, phần cứng và mô phỏng sẽ được kiểm chứng ở các mốc tích hợp.
