# ConstructTwinAI-5G (Tiếng Việt)

> **Hệ thống bản sao số thông minh phục vụ giám sát tiến độ, an toàn lao động và tối ưu vận hành công trường xây dựng thời gian thực ứng dụng AI, IoT và công nghệ 5G.**
>
> **Cuộc thi mục tiêu:** [REV Wireless Innovation Challenge 2026](https://revwic.vn/)

[English](./README.md) • [Tiếng Việt](./README.vi.md) • [Trạng thái dự án](./PROJECT_STATUS.md) • [Đối chiếu REV WIC 2026](./docs/competition/REV_WIC_2026_ALIGNMENT.md)

---

## Tổng quan & Cam kết minh bạch khoa học

ConstructTwinAI-5G là nguyên mẫu hệ thống Bản sao số (Digital Twin) full-stack kết nối tài sản công trường, dữ liệu cảm biến IoT, mô-đun AI an toàn/bất thường thiết bị và thuật toán truyền dẫn thích ứng 5G/4G/Wi-Fi tới **Trung tâm Điều hành 3D PBR tương tác**.

- **Không ngụy tạo số liệu:** Mọi dữ liệu cảm biến mô phỏng, sự cố demo và benchmark mạng đều gắn nhãn rõ ràng **`SIMULATED`**.
- **Không điều khiển tự động máy móc hạng nặng:** Cẩu tháp, máy xúc và tủ điện chỉ được giám sát đọc-only.
- **Không nhận diện khuôn mặt:** Quyền riêng tư người lao động được đặt lên hàng đầu; mọi cảnh báo an toàn AI đều cần Cán bộ an toàn xác minh.

## Chạy nhanh cục bộ (Không yêu cầu GPU)

```bash
# Backend FastAPI
cp .env.example .env
pip install -r services/api/requirements.txt
cd services/api && uvicorn app.main:app --reload --port 8000

# Frontend Next.js 15
cd apps/web && npm install --legacy-peer-deps && npm run dev
```

Truy cập:
- Trang chủ: `http://localhost:3000`
- Live Demo 3D công khai: `http://localhost:3000/demo`
- Tài liệu API Swagger: `http://localhost:8000/api/v1/docs`

## Đo mạng công trường

Đăng nhập bằng tài khoản quản lý dự án, mở **Dự án → Tối ưu mạng 5G → Đo thực tế**. Chọn mã đợt đo, nhấn **Bắt đầu đo**, điều chỉnh tải camera và xuất JSON. Một lần đo truyền khoảng 3 MiB. Thẻ **Mô phỏng 5G** chứa các mô hình so sánh chiến lược.

Khi chạy trên cùng máy, kết quả mang nhãn `LOOPBACK`. Để đối chiếu 5G, 4G và Wi-Fi, dùng cùng máy chủ ngoài mạng thử nghiệm và làm theo [quy trình đo, đọc kết quả và kiểm tra giới hạn](docs/competition/HTTP_FIELD_TEST.vi.md).

## Triển khai Docker Compose đầy đủ

```bash
cp .env.example .env
docker compose up -d --build
```

Xem chi tiết tài liệu kiến trúc, phân quyền RBAC 10 vai trò, mô hình mối đe dọa STRIDE và đối chiếu tiêu chí chấm điểm REV WIC 2026 trong thư mục [`docs/`](./docs/).

## Giấy phép

MIT License — Xem [LICENSE](./LICENSE).
