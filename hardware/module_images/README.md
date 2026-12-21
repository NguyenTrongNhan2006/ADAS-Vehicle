# Ảnh module phần cứng

Ảnh minh họa cho [BOM](../bom_and_selection.md). Ảnh Nucleo và Pi 5 là board thực tế của nhóm. Các ảnh còn lại là minh họa cùng loại; chú thích ghi rõ.

| Ảnh | Linh kiện | Ghi chú |
| --- | --- | --- |
| <img src="nucleo-h743zi-top.jpg" height="220"> <img src="nucleo-h743zi-bottom.jpg" width="220"> <img src="nucleo-h743zi-package.jpg" height="220"> | Central ECU · STM32H743ZI | Board thực tế NUCLEO-H743ZI (MB1137), chip STM32H743ZIT6, Cortex-M7 400 MHz, có ST-LINK/V2-1 tích hợp |
| <img src="stm32f103-blue-pill.jpg" width="260"> | BCM/Cockpit · STM32F103 | Board "Blue Pill" STM32F103C8T6 |
| <img src="raspberry-pi-5-top.jpg" width="220"> <img src="raspberry-pi-5-bottom.jpg" width="220"> <img src="raspberry-pi-5-case.jpg" width="220"> | Vision ECU · Raspberry Pi 5 8GB | Board thực tế: microSD SanDisk Ultra 128GB, tản nhiệt chủ động (quạt + heatsink), vỏ in 3D |
| <img src="raspberry-pi-camera-module-3.jpg" width="320"> | Camera · Raspberry Pi Camera Module 3 | Sony IMX708 12 MP, autofocus. FoV ngang 66° (bản thường, trái) hoặc 102° (bản Wide, phải); chưa chốt bản |
| <img src="sn65hvd230-pinout.svg" width="320"> | CAN transceiver · SN65HVD230 | Pinout tự vẽ theo datasheet TI SLOS346O. Chưa tìm được ảnh module với license tự do |
| <img src="mcp2515-can-shield.jpg" width="220"> | CAN controller cho Pi · MCP2515 | Ví dụ board dùng MCP2515 (Seeed CAN-BUS Shield V2). Module thực tế cho Pi chưa chọn |
| _(chưa có ảnh)_ | USB-CAN · Waveshare USB-CAN-FD | Nối PC vào CAN bus để log và gửi frame khi bring-up. Chưa tìm được ảnh với license tự do |
| <img src="rc-servo.jpg" width="220"> | Servo lái | Servo RC các cỡ. Mã servo chưa chốt |
| <img src="resistor-axial.jpg" width="200"> | Điện trở 120 Ω termination | Bắt buộc cho CAN: đúng 2 điện trở ở hai đầu trunk. Tắt nguồn, đo CANH–CANL được khoảng 60 Ω |

Motor và driver chưa chọn nên chưa có ảnh.

## Nguồn và license

Ảnh từ Wikimedia Commons và tài liệu Raspberry Pi đã được thu nhỏ. Ảnh CC BY-SA giữ nguyên license gốc.

| File | Tác giả | License | Nguồn |
| --- | --- | --- | --- |
| `nucleo-h743zi-*.jpg`, `raspberry-pi-5-*.jpg` | Nhóm ADAS-Vehicle (ảnh tự chụp) | — | — |
| stm32f103-blue-pill.jpg | Avandalen | CC BY-SA 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:Blue_Pill.jpg) |
| raspberry-pi-camera-module-3.jpg | Raspberry Pi Ltd | CC BY-SA 4.0 | [raspberrypi/documentation](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/accessories/camera/images/cm3.jpg) |
| sn65hvd230-pinout.svg | Tự vẽ cho repo này | — | [TI datasheet](https://www.ti.com/lit/ds/symlink/sn65hvd230.pdf) |
| mcp2515-can-shield.jpg | Seeed Wiki | CC BY-SA 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:CAN_BUS_Shield_V2.jpg) |
| rc-servo.jpg | Віктор Ходєєв | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:Servo4.jpg) |
| resistor-axial.jpg | Inductiveload | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:Resistors_on_tape.jpg) |
