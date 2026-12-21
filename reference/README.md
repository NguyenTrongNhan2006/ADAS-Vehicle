# Tài liệu tham khảo

Ảnh minh họa để hình dung khung xe và CAN bus. Đây là tham khảo, chưa phải thiết kế đã chốt. Ảnh linh kiện trong BOM nằm ở [hardware/module_images](../hardware/module_images/).

## Khung xe in 3D: Lizard

![Lizard, toàn xe](images/lizard-chassis-3d.jpg)

[Lizard](https://github.com/TRD-B/lizard) là xe đua RC in 3D mã nguồn mở, có sẵn file STL/STEP, BOM và [hướng dẫn lắp](https://www.instructables.com/Lizard-3D-Printed-RC-Race-Car/). Kích thước bao khoảng 466 × 312 × 152 mm (dài × rộng × cao, đo từ file STEP). Mẫu này hợp làm điểm xuất phát vì cầu trước lái bằng servo, đúng cơ cấu mà LKA sẽ điều khiển. Khoang điện tử cần thiết kế lại: bản gốc dùng ESP32, chưa có chỗ cho Pi 5, camera, hai board STM32 và trunk CAN.

![Lizard, cụm cầu trước](images/lizard-front-steering-3d.jpg)

Cụm cầu trước gồm servo lái đặt giữa, hai càng A trên dưới và giảm xóc. Nên in và thử cụm này trước, vì giới hạn góc lái quyết định dải điều khiển của LKA.

## CAN bus tầng vật lý

![Topology ISO 11898-2](images/can-iso11898-2-topology.png)

Trunk hai dây, mỗi node rẽ nhánh ngắn, và chỉ hai đầu trunk có điện trở 120 Ω. Đây đúng là quy tắc đi dây trong [sơ đồ khối](../docs/schematic_and_block_diagram.md).

![Mức điện áp CAN_H/CAN_L](images/can-bus-levels.png)

Ở trạng thái recessive, CAN_H và CAN_L gần bằng nhau. Ở trạng thái dominant, CAN_H bị kéo lên và CAN_L bị kéo xuống. Receiver đọc chênh lệch giữa hai dây nên chống nhiễu tốt. Mức trong hình là của transceiver 5 V. SN65HVD230 chạy 3.3 V nên mức tuyệt đối khác, xem [datasheet TI](https://www.ti.com/lit/ds/symlink/sn65hvd230.pdf).

![Frame CAN base format](images/can-frame-base-format.png)

Frame base format dùng ID 11 bit, đúng định dạng trong [bảng frame](../docs/can_communication.md). Khi arbitration, ID nhỏ hơn thắng, vì vậy AEB được đặt ở 0x080.

## Nguồn và license

| File | Tác giả | License | Nguồn |
| --- | --- | --- | --- |
| lizard-chassis-3d.jpg, lizard-front-steering-3d.jpg | TRD-B (mô hình); ADAS-Vehicle render lại từ file STEP | CC BY 4.0 | [GitHub](https://github.com/TRD-B/lizard) |
| can-iso11898-2-topology.png | EE JRW | CC BY-SA 4.0 | [Commons](https://commons.wikimedia.org/wiki/File:CAN_ISO11898-2_Network.png) |
| can-bus-levels.png | Plupp | CC BY-SA 3.0 | [Commons](https://commons.wikimedia.org/wiki/File:Canbus_levels.svg) |
| can-frame-base-format.png | Xem trang nguồn | CC BY-SA 3.0 | [Commons](https://commons.wikimedia.org/wiki/File:CAN-Bus-frame_in_base_format_without_stuffbits.svg) |

Ảnh Commons đã được chuyển sang PNG nền trắng và thu nhỏ.
