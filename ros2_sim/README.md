# ROS 2 và Isaac Sim

- Dựng mô hình xe mini, camera và đường chạy trên Isaac Sim. Dùng ROS 2 để nhận ảnh, trạng thái xe và thời gian mô phỏng.
- Chuẩn bị ba kịch bản replay: lệch làn, biển giới hạn tốc độ và vật cản phía trước. Thêm ca ảnh hoặc kết quả perception bị trễ.
- Ghi lại timestamp, ground truth và kết quả perception. Đối chiếu quyết định ECU theo [bảng tín hiệu CAN](../docs/can_communication.md).
