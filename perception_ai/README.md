# Perception AI

Target là Raspberry Pi 5 8GB (SD 128GB). Pipeline dự kiến: camera → tiền xử lý → inference → tín hiệu CAN có cờ hợp lệ.

- **LKA:** ước lượng lane offset và heading error.
- **TSR:** nhận dạng loại biển báo và giá trị giới hạn tốc độ.
- **AEB:** cung cấp tín hiệu nguy cơ phía trước và độ tin cậy để Central ECU phân xử. Xác thực phương pháp ước lượng khoảng cách trước khi dùng trong điều khiển.
- **Triển khai:** export ONNX, đo latency đầu cuối và tài nguyên trên Pi. Đánh giá NCNN với cùng dữ liệu trước khi chọn runtime. Ghi sai số, false positive/negative và latency p50/p95.
