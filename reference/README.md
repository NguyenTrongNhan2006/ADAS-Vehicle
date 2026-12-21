# Tài liệu tham khảo

Ảnh minh họa để hình dung cách bố trí module trên xe. Đây là phác thảo, chưa phải thiết kế cơ khí. Ảnh linh kiện nằm ở [hardware/module_images](../hardware/module_images/).

## Phác thảo bố trí module

![Phác thảo 3D dạng tách tầng](images/adas-vehicle-layout-sketch.png)

Xe chia ba tầng, vẽ tách rời để thấy rõ từng module. Tầng trên là Vision: camera nối CSI vào Pi 5, Pi 5 ra CAN qua MCP2515 và SN65HVD230. Tầng giữa có Central ECU, BCM và CAN trunk với 120 Ω ở hai đầu; adapter USB-CAN-FD cắm vào trunk để log từ PC. Tầng dưới chỉ có servo lái và motor, chưa có thông số cơ khí.

## Nguồn và license

| File | Tác giả | License | Nguồn |
| --- | --- | --- | --- |
| adas-vehicle-layout-sketch.png | Tự vẽ cho repo này | — | — |
