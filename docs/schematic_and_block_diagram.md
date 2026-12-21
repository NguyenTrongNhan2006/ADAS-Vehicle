# Sơ đồ khối và định hướng schematic

```mermaid
flowchart LR
    CAM[Camera] --> PI["Vision ECU · Raspberry Pi 5"]
    PI <-->|SPI / IRQ| CTL["CAN controller ngoài"]
    CTL <-->|TXD / RXD| TV["SN65HVD230 · Vision"]
    H7["Central ECU · STM32H743ZI"] <-->|FDCAN TX / RX| TH["SN65HVD230 · Central"]
    F1["BCM/Cockpit ECU · STM32F103"] <-->|bxCAN TX / RX| TB["SN65HVD230 · BCM"]
    TV --- BUS["CANH / CANL · trunk"]
    TH --- BUS
    TB --- BUS
    H7 --> DRV["Driver motor / servo lái"]
    HMI["Nút / hiển thị / cảnh báo"] <--> F1
```

- **CAN wiring.** Dùng cặp xoắn CANH/CANL, GND tham chiếu chung và nhánh rẽ ngắn. Đặt đúng hai điện trở 120 Ω ở hai đầu vật lý của trunk. Kiểm tra jumper termination trên từng module.
- **Transceiver.** Nguồn 3.3 V, decoupling sát VCC, đường hồi dòng ngắn. Nối controller TX → D và R → controller RX. Cấu hình chân RS theo datasheet. [TI SN65HVD230 datasheet](https://www.ti.com/lit/ds/symlink/sn65hvd230.pdf)
- **Nguồn và EMI.** Tách nhánh cấp motor/servo khỏi nguồn logic, có bảo vệ đầu vào và nút ngắt truyền động độc lập. Bố trí đường hồi dòng tải tránh qua GND logic. Kiểm tra sụt áp và nhiễu khi đóng cắt motor.
- **Trước khi vẽ PCB.** Chốt mã board/package, pin mux, connector, điểm đo và mức logic SPI. Đo xấp xỉ 60 Ω giữa CANH/CANL khi bus tắt nguồn và đã gắn cả hai termination.
