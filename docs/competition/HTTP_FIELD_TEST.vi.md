# Đo đường truyền phục vụ camera công trường

## Câu hỏi cần kiểm chứng

Khi camera đẩy dữ liệu lên máy chủ, một yêu cầu nhỏ còn có thể nhận phản hồi đúng hạn không? Thử cùng một thiết bị ở cùng vị trí trên 5G, 4G và Wi-Fi. Giữ cả kết quả bất lợi cho 5G. [BTC REV WIC](https://revwic.vn/#cong-nghe-5g) yêu cầu giải thích giá trị của 5G, phương án đối chiếu và phương án dự phòng.

5G là ứng viên cho đường lên di động khi vị trí camera thay đổi hoặc khó kéo dây. Với camera cố định, Wi-Fi hoặc Ethernet sẵn có có thể đáp ứng tốt hơn về chi phí. Tốc độ, vùng phủ và độ trễ còn phụ thuộc đường tới máy chủ. Cần khảo sát riêng trước khi quyết định mua thiết bị hay gói cước.

## Quy trình

1. Đặt API trên máy chủ được phép dùng nằm ngoài các mạng cần thử. Cấu hình `NEXT_PUBLIC_API_URL` trước khi build, đặt `CORS_ORIGINS` khớp địa chỉ web và dùng HTTPS khi đi qua Internet. Chỉ dùng tài khoản demo trên hệ thống thử nghiệm cục bộ.
2. Đăng nhập bằng tài khoản có quyền `network:write`. Vào **Dự án → Tối ưu mạng 5G → Đo thực tế**. Dùng mã riêng cho từng vị trí, thiết bị và khung thời gian, chẳng hạn `CONG-A-SANG-01`. Giữ nguyên mã trong một phép đối chiếu. Ghi lại thiết bị, mạng, nhà mạng, vị trí tương đối và điều kiện tải ngoài ứng dụng. Tránh ghi thông tin nhận dạng cá nhân.
3. Xác nhận đường đi trên thiết bị hoặc CPE, chọn nhãn kết nối rồi nhấn **Bắt đầu đo**. Chế độ điểm phát Wi-Fi của điện thoại chưa chứng minh chặng sau dùng 5G. Đích localhost hoặc IP nội bộ được xếp vào nhóm riêng. Tên miền công khai vẫn có thể trỏ về LAN, nên kiểm tra cấu hình DNS, VPN và proxy.
4. Thử luân phiên từng mạng trên cùng thiết bị. Đề xuất ít nhất 4 lần mỗi mạng để có 20 lượt tải lên, sau đó lặp ở giờ khác. Đây là gợi ý lấy mẫu cho bản thử nghiệm. Ghi riêng số lần dừng, lỗi và mất kết nối. Nút xuất JSON lưu tối đa 100 lần hoàn tất gần nhất của cùng dự án, máy chủ và mã đợt đo.
5. Đặt số camera, bitrate và hạn phản hồi theo nhu cầu thực tế. Mặc định thử 4 × 2 Mbps và 150 ms. Đây là giả định của dự án, có thể điều chỉnh. Bấm **Xuất mẫu gốc** và giữ tệp cho từng đợt. So sánh tỉ lệ đạt cả hai điều kiện, thời điểm trễ và mức thiếu băng thông trước khi đưa ra nhận định.

## Phép đo BROWSER_HTTP_V1

- Trình duyệt dùng `performance.now()` từ lúc gọi fetch tới khi đọc xong phản hồi. Làm nóng bằng một echo và một yêu cầu tải lên 1 byte. Sau đó đo 5 echo tuần tự, tải xuống 512 KiB một lần, rồi thực hiện 5 lượt tải lên 512 KiB. Mỗi lượt tải lên khởi chạy đồng thời một echo. Tổng tải hữu ích xấp xỉ 3 MiB. Dữ liệu ngẫu nhiên, không dùng hình camera.
- Mỗi yêu cầu có hạn 30 giây. HTTP lỗi, sai kích thước, thiếu xác nhận, thời lượng không hợp lệ hoặc người đo hủy sẽ loại lần đo chưa hoàn tất. Lịch sử chỉ phản ánh các lần đã lưu thành công, có thể thiên lệch khi sóng yếu. Không suy ra độ tin cậy khi mất mạng từ lịch sử này.
- RTT rảnh là trung bình 5 echo đầu. Jitter là trung bình trị tuyệt đối của chênh lệch hai RTT rảnh liên tiếp. UL và DL tính bằng tổng bit hữu ích chia tổng thời gian của các yêu cầu tương ứng. Kết quả bao gồm thời gian xử lý HTTP, xác thực, máy chủ và cả trình duyệt. Đây là thông lượng ứng dụng với tệp ngắn.
- Với từng nhãn mạng, gộp các mẫu trong cùng đợt. Sắp xếp tăng dần và lấy phần tử thứ `ceil(p × n)`, tính từ 1. UL p10 mô tả vùng tốc độ thấp, RTT p95 mô tả vùng trễ cao. Khi chỉ có 5 mẫu, hai giá trị này lần lượt là cực tiểu và cực đại.
- Một lượt đạt khi `524288 × 8 / (1000 × upload_ms[i]) ≥ số camera × Mbps mỗi camera` **và** `concurrent_ms[i] ≤ hạn phản hồi`. Với ít mẫu, báo cáo cả tử và mẫu số. Hai yêu cầu cùng khởi chạy có thể được trình duyệt hoặc proxy xếp hàng. Không khẳng định chúng luôn truyền song song trên sóng.
- Tham khảo cách [Cloudflare đo độ trễ dưới tải](https://blog.cloudflare.com/how-does-cloudflares-speed-test-really-work/). Giao thức tại đây có kích thước, số lượt và điểm cuối riêng. Không gửi dữ liệu đo tới Cloudflare.

## Diễn giải và dự phòng

Nếu UL thiếu, thử giảm bitrate, giảm số luồng hoặc gửi vùng ảnh cần kiểm tra. Nếu RTT vượt ngưỡng, ưu tiên xử lý tại biên và hoãn tải video. Có thể thử 4G, Wi-Fi hoặc đường dây có sẵn. Những phương án này cần người vận hành kiểm tra. Màn hình đo không điều khiển modem hay máy móc. Khi mất kết nối, thử hàng đợi telemetry trong mô-đun IoT và kiểm tra đồng bộ sau khi kết nối lại.

Các nhãn 5G, 4G và Wi-Fi do người đo khai báo. Máy chủ kiểm tra cấu trúc và tính lại thống kê từ thời gian do trình duyệt gửi. Không có xác thực độc lập loại sóng hay thời gian phía máy khách. Không suy ra mất gói IP, độ trễ vô tuyến, hiệu năng video liên tục, slicing, URLLC hay cam kết SLA. Khi chuyển sang mô phỏng, các thông số có thể bị làm tròn hoặc giới hạn theo thanh trượt. Tỉ lệ mất gói là tham số giả định.

## Kiểm tra lại

- [Bản xuất Chrome trên localhost](../../research/results/http_probe_loopback.json) được tạo với cơ sở dữ liệu thử nghiệm biệt lập. Bốn lần đo hoàn tất gồm 20 lượt tải lên, RTT p95 lúc rảnh 65,9 ms và lúc gửi đồng thời 88,2 ms. Các số này bao gồm thời gian xử lý của máy phát triển. Chưa có dữ liệu thực địa để kết luận mạng nào tốt hơn.
- Chạy `python network/experiments/verify_http_probe.py` để tính lại thống kê trong bản xuất mẫu bằng thư viện chuẩn Python. Truyền thêm đường dẫn JSON để kiểm tra một đợt khác. Chương trình phát hiện mẫu trùng, sai phạm vi hoặc sai phép tính. Nó không xác thực nguồn gốc thiết bị.
- `GET /api/v1/projects/{id}/network/probe-runs?campaign=A01` cần quyền đọc mạng. `POST /api/v1/projects/{id}/network/probe-runs` cần quyền ghi mạng. API cũ `probe-record` nhận số tổng hợp do khách hàng cung cấp, yêu cầu cả UL và DL và không được dùng trong bảng đối chiếu.
- Chạy `python -m pytest tests/integration/test_real_features.py -k http_probe` từ thư mục gốc và `npm test` trong `apps/web`. Kịch bản `tests/e2e/browser_audit.py` kiểm tra thêm lưu và xuất bằng Chrome với hai dịch vụ cục bộ đang chạy trên dữ liệu thử nghiệm.
