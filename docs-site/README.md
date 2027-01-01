# Cổng Tài liệu Kỹ thuật ConstructTwinAI-5G

Ứng dụng **React + Vite + TypeScript + Three.js** độc lập phục vụ trình bày toàn bộ tài liệu kỹ thuật của hệ thống **ConstructTwinAI-5G** trên **GitHub Pages** mà không cần máy chủ cơ sở dữ liệu, tài khoản đăng nhập hay khóa dịch vụ bên ngoài.

## Chạy xem trước trên máy cục bộ

```powershell
Set-Location docs-site
npm ci
npm run dev -- --host 127.0.0.1 --port 5173
```

Mở trình duyệt tại `http://127.0.0.1:5173/`.

## Kiểm tra biên dịch sản xuất

```powershell
Set-Location docs-site
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
```

## Triển khai tự động lên GitHub Pages

Quy trình tự động [`.github/workflows/deploy-pages.yml`](../.github/workflows/deploy-pages.yml) biên dịch thư mục `docs-site` và xuất bản lên địa chỉ `https://nguyentribaothang.github.io/ConstructTwinAI-5G/` mỗi khi nhánh `main` có thay đổi trong `docs-site/` hoặc `docs/openapi.json`.

Trên GitHub, chỉ cần kích hoạt một lần tại **Settings -> Pages -> Build and deployment -> Source: GitHub Actions**.

## Nguồn gốc tài sản và dữ liệu

- Danh sách 88 điểm cuối giao diện lập trình ứng dụng tại trang **Tra cứu API** được trích xuất tự động lúc biên dịch từ tệp [`docs/openapi.json`](../docs/openapi.json) sinh trực tiếp từ mã nguồn máy chủ FastAPI.
- Sáu mô hình 3D PBR tại `docs-site/public/models/` được sao chép trực tiếp từ bộ tài sản `GLB` của ứng dụng chính tại [`apps/web/public/models/`](../apps/web/public/models/).
- Bộ ảnh chụp màn hình và biểu trưng tại `docs-site/public/img/` là ảnh chụp trực tiếp từ hệ thống đang chạy cục bộ.
- Phông chữ **Be Vietnam Pro** được đóng gói cục bộ qua `@fontsource/be-vietnam-pro` (giấy phép SIL Open Font License), hiển thị sắc nét dấu Tiếng Việt trên mọi hệ điều hành.
