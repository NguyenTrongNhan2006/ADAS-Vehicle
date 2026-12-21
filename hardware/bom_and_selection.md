# BOM và lựa chọn linh kiện

## Phần cứng lõi đã chốt

| Linh kiện | SL | Lý do chọn |
| --- | ---: | --- |
| STM32H743ZI | 1 | Central ECU, FDCAN và timer cho vòng điều khiển PID |
| STM32F103 | 1 | BCM/Cockpit ECU, bxCAN và I/O cho nút/cảnh báo |
| Raspberry Pi 5 8GB (SD 128GB) | 1 | Vision ECU chạy inference và lưu log thử nghiệm |
| SN65HVD230 (3.3V) | 3 | Một CAN transceiver cho mỗi ECU |
| Điện trở 120 Ω | 2 | Termination ở hai đầu trunk, tính cả điện trở tích hợp được bật |
| Waveshare USB-CAN-FD | 1 | Nối PC vào CAN bus để log và gửi frame khi bring-up |

## Hạng mục cần chọn khi chốt schematic

| Hạng mục | Tiêu chí |
| --- | --- |
| Controller CAN cho Pi | MCP2515 qua SPI là phương án bring-up. Kiểm tra mức logic 3.3 V và tần số oscillator theo module. Controller kết nối với SN65HVD230 |
| Camera và tản nhiệt Pi | Dùng Raspberry Pi Camera Module 3; chọn bản thường (FoV ngang 66°) hoặc Wide (102°) theo góc nhìn, độ trễ và điều kiện sáng. Kiểm tra nhiệt khi chạy inference liên tục |
| Nguồn và bảo vệ | Nguồn Pi theo khuyến nghị 5 V/5 A qua USB-C. Chọn nhánh motor/servo theo dòng đỉnh thực đo và kiểm soát EMI |
| Motor, servo và driver | Chọn theo điện áp, dòng stall và tải cơ khí. Bố trí nút ngắt truyền động độc lập |

Ảnh minh họa từng module: [module_images](module_images/).

Tài liệu hãng: [STM32H743ZI](https://www.st.com/en/microcontrollers-microprocessors/stm32h743zi.html) · [STM32F103](https://www.st.com/en/microcontrollers-microprocessors/stm32f103/products.html) · [Raspberry Pi 5](https://www.raspberrypi.com/products/raspberry-pi-5/) · [SN65HVD230](https://www.ti.com/product/SN65HVD230) · [MCP2515](https://www.microchip.com/en-us/product/MCP2515).
