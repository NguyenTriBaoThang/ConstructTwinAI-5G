<div align="center">

<img src="./assets/images/logo.jpg" alt="Biểu trưng ConstructTwinAI-5G" height="190" />

<h1>ConstructTwinAI-5G</h1>

<p><strong>Hệ thống Bản sao số Thông minh phục vụ Giám sát Tiến độ, An toàn Lao động và Tối ưu Vận hành Công trường Xây dựng Thời gian thực ứng dụng Trí tuệ nhân tạo, Internet vạn vật và Công nghệ 5G</strong></p>

<p><em>Bản sao số 3D PBR · Bản đồ thông tin địa lý 3D · Thị giác máy tính phát hiện trang bị bảo hộ cá nhân · Tối ưu truyền dẫn 5G theo Lý thuyết Lyapunov · Đo kiểm đường truyền thực địa · Hợp nhất trạng thái thiết bị</em></p>

<p>
  <a href="https://nguyentribaothang.github.io/ConstructTwinAI-5G/">
    <img src="./assets/images/btn-technical-document.svg" alt="Cổng Tài liệu Kỹ thuật Trực tuyến — Kiến trúc, Bản sao số 3D, Trí tuệ nhân tạo, Internet vạn vật, Mạng 5G và Tra cứu API" width="440" />
  </a>
</p>

<p>
  <a href="https://github.com/NguyenTriBaoThang/ConstructTwinAI-5G/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/NguyenTriBaoThang/ConstructTwinAI-5G/ci.yml?branch=main&label=Ki%E1%BB%83m%20th%E1%BB%AD%20t%E1%BB%B1%20%C4%91%E1%BB%99ng%20CI&style=flat-square" alt="Trạng thái Kiểm thử tự động CI" /></a>
  <a href="https://github.com/NguyenTriBaoThang/ConstructTwinAI-5G/actions/workflows/deploy-pages.yml"><img src="https://img.shields.io/github/actions/workflow/status/NguyenTriBaoThang/ConstructTwinAI-5G/deploy-pages.yml?branch=main&label=GitHub%20Pages&style=flat-square" alt="Trạng thái triển khai GitHub Pages" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/Gi%E1%BA%A5y%20ph%C3%A9p-MIT-0ea5e9?style=flat-square" alt="Giấy phép MIT" /></a>
  <img src="https://img.shields.io/badge/Python-3.12-3776ab?style=flat-square&logo=python&logoColor=white" alt="Python 3.12" />
  <img src="https://img.shields.io/badge/FastAPI-REST%20%2B%20WebSocket-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/Next.js-React%20%2B%20Three.js-111827?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js và Three.js" />
  <img src="https://img.shields.io/badge/ONNX%20Runtime-Th%E1%BB%8B%20gi%C3%A1c%20m%C3%A1y%20t%C3%ADnh-f59e0b?style=flat-square" alt="ONNX Runtime" />
</p>

<p>
  <a href="#-tổng-quan-dự-án">Tổng quan</a> ·
  <a href="#-giao-diện-hệ-thống-thực-tế">Giao diện thực tế</a> ·
  <a href="#-năng-lực-cốt-lõi-của-hệ-thống">Năng lực cốt lõi</a> ·
  <a href="#-kiến-trúc-hệ-thống">Kiến trúc</a> ·
  <a href="#-hệ-thống-trí-tuệ-nhân-tạo-và-quản-trị-mô-hình">Trí tuệ nhân tạo</a> ·
  <a href="#-công-nghệ-5g-và-kết-quả-đánh-giá">Công nghệ 5G</a> ·
  <a href="#-hướng-dẫn-cài-đặt-và-chạy-cục-bộ">Cài đặt cục bộ</a> ·
  <a href="https://nguyentribaothang.github.io/ConstructTwinAI-5G/">Cổng Tài liệu Kỹ thuật</a>
</p>

<br />

<img src="./assets/images/banner.jpg" alt="Ảnh bìa ConstructTwinAI-5G — Bản sao số thông minh phục vụ công trường xây dựng" width="100%" />

</div>

---

## 🎯 Tổng quan Dự án

**ConstructTwinAI-5G** là hệ thống **Bản sao số thông minh (Intelligent Digital Twin)** mã nguồn mở phục vụ giám sát tiến độ thi công, cảnh báo an toàn lao động, chẩn đoán bất thường thiết bị cơ giới và tối ưu hóa truyền dẫn dữ liệu công trường xây dựng theo thời gian thực trên nền tảng **Trí tuệ nhân tạo (AI)**, **Internet vạn vật (IoT)** và **mạng di động thế hệ thứ năm (5G)**. Dự án được xây dựng hướng tới cuộc thi **REV Wireless Innovation Challenge 2026** do Hội Vô tuyến - Điện tử Việt Nam tổ chức với sự bảo trợ chuyên môn của Bộ Khoa học và Công nghệ.

### Bài toán thực tiễn tại công trường xây dựng Việt Nam

Các công trường xây dựng cao tầng tại Việt Nam hiện đối mặt với bốn điểm nghẽn vận hành nghiêm trọng:

1. **Dữ liệu bị phân mảnh:** Hồ sơ thiết kế **Mô hình thông tin công trình (BIM)**, bảng tiến độ, nhật ký cảm biến thiết bị và hệ thống camera an ninh vận hành tách rời, thiếu mã định danh thống nhất giữa tài sản vật lý và đối tượng số.
2. **Giám sát an toàn lao động và tiến độ còn thủ công:** Việc phát hiện công nhân thiếu **Trang bị bảo hộ cá nhân (PPE)**, xâm nhập vùng nguy hiểm cần trục tháp hoặc chênh lệch tiến độ thi công giữa thực tế và thiết kế thường bị phát hiện muộn.
3. **Hạ tầng truyền thông công trường thay đổi liên tục:** Không gian thi công, vị trí giàn giáo, cần trục và camera thay đổi hàng tuần khiến việc kéo dây mạng cố định tốn kém và dễ đứt gãy; đồng thời băng thông đường lên không dây phải đồng thời gánh nhiều luồng hình ảnh độ phân giải cao, cảnh báo an toàn khẩn cấp và hàng trăm cảm biến công trường.
4. **Rủi ro mất kết nối cục bộ và sai lệch trạng thái:** Khi công nhân hoặc cảm biến đi sâu vào lõi thang máy bê tông cốt thép hoặc xảy ra suy hao sóng, các hệ thống truyền thống đánh mất gói cảnh báo và hiển thị dữ liệu cũ như thể đang trực tuyến.

### Giải pháp ConstructTwinAI-5G

ConstructTwinAI-5G thiết lập mối liên kết đồng bộ hai chiều (giới hạn an toàn ở thao tác cấu hình và quy trình nghiệp vụ, **tuyệt đối không điều khiển tự động máy móc hạng nặng hay lưới điện**) giữa tài sản vật lý ngoài công trường và đối tượng số 3D thông qua chuỗi xử lý khép kín gồm bốn tầng:

$$\text{Công trường Vật lý (Camera, Thiết bị IoT, Cơ giới)} \xrightarrow{\text{5G / 4G LTE / Wi-Fi 6 + Lưu đệm}} \text{Tối ưu Truyền dẫn AI-M6} \xrightarrow{\text{Thị giác máy tính + Chẩn đoán thiết bị}} \text{Hợp nhất Trạng thái AI-M7} \xrightarrow{\text{WebSocket}} \text{Bản sao số 3D và Hệ thống Quản trị}$$

Mọi tài sản trọng yếu tại công trường đều mang **mã định danh duy nhất** (ví dụ: `CT-CRANE-01`, `CT-EXC-01`, `CT-FL6`, `CT-SCAF-W`), liên kết trực tiếp với đối tượng **Mô hình thông tin công trình (BIM/IFC)**, mô hình 3D chuẩn **Physically Based Rendering (PBR)**, tọa độ không gian địa lý, mốc thời gian, nguồn gốc dữ liệu và độ tươi mới của trạng thái.

> **Cam kết trung thực khoa học:** Dự án tách biệt hoàn toàn giữa **dữ liệu đo thực tế** (`MEASURED`, `REAL_CV`, `CLIENT_SUMMARY`, `LOOPBACK`) và **dữ liệu mô phỏng tái lập** (`SIMULATED`, `3GPP_SIMULATED`, `ANALYTICAL_QUEUING_MODEL`, `SIMULATED_POWER_MODEL`). Hệ thống **không** tự bịa đặt chỉ số độ chính xác mô hình, **không** giả lập khảo sát người dùng, **không** nhận diện khuôn mặt người lao động mặc định, và **không** khẳng định mạng 5G thương mại đảm bảo cam kết chất lượng dịch vụ độ trễ siêu thấp (URLLC) hay cắt lát mạng (Network Slicing).

---

## 🖼️ Giao diện Hệ thống Thực tế

Toàn bộ ảnh chụp dưới đây được ghi nhận trực tiếp từ hệ thống **ConstructTwinAI-5G** đang chạy đầy đủ máy chủ giao diện **Next.js** và máy chủ nghiệp vụ **FastAPI** (bấm vào từng ảnh để xem kích thước gốc).

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="./assets/screenshots/readme/landing-hero.jpg"><img src="./assets/screenshots/readme/landing-hero.jpg" alt="Trang chủ 3D tương tác ConstructTwinAI-5G" width="100%" /></a><br />
      <strong>1. Trang chủ Kể chuyện 3D Tương tác</strong><br />
      Hiển thị trực tiếp mô hình công trường 3D PBR 31.728 tam giác, hỗ trợ cuộn trang bóc tách tầng nhà theo chương, quan sát luồng gói tin 5G đa lớp và chuyển đổi ngôn ngữ Tiếng Việt / Tiếng Anh.
    </td>
    <td width="50%" valign="top">
      <a href="./assets/screenshots/readme/digital-twin-3d.jpg"><img src="./assets/screenshots/readme/digital-twin-3d.jpg" alt="Trung tâm Điều hành Bản sao số 3D và Đồ thị Quan hệ Tài sản" width="100%" /></a><br />
      <strong>2. Trung tâm Điều hành Bản sao số 3D và Đồ thị Quan hệ Tài sản</strong><br />
      Đồng bộ trực tuyến qua WebSocket, hỗ trợ tách tầng thi công (L1 đến L6), mặt cắt công trình, dòng thời gian tiến độ 4D, lớp phủ cường độ sóng 5G theo chuẩn 3GPP, đo khoảng cách 3D và đồ thị quan hệ tài sản tương tác.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="./assets/screenshots/readme/safety-ppe-camera.jpg"><img src="./assets/screenshots/readme/safety-ppe-camera.jpg" alt="Phòng thí nghiệm An toàn Lao động Trí tuệ nhân tạo và Camera" width="100%" /></a><br />
      <strong>3. Trung tâm An toàn Lao động Trí tuệ nhân tạo và Camera</strong><br />
      Thực thi suy luận thật trên CPU bằng <code>ONNX Runtime 1.32.0</code> với mô hình <code>Construction-PPE YOLOv8n</code> (giấy phép <code>CC-BY-4.0</code>), hỗ trợ webcam thật, tải ảnh thực tế, so sánh 3 bộ máy thị giác và tắt hoàn toàn nhận diện khuôn mặt.
    </td>
    <td width="50%" valign="top">
      <a href="./assets/screenshots/readme/iot-fusion-lab.jpg"><img src="./assets/screenshots/readme/iot-fusion-lab.jpg" alt="Thiết bị Internet vạn vật, Nhập tệp CSV và Phòng kiểm chứng Hợp nhất Trạng thái AI-M7" width="100%" /></a><br />
      <strong>4. Thiết bị Internet vạn vật và Phòng kiểm chứng Hợp nhất Trạng thái AI-M7</strong><br />
      Hỗ trợ nhập nhật ký cảm biến thật dạng <code>CSV</code>, hàng đợi lưu đệm ngoại tuyến phía trình duyệt và 3 kịch bản kiểm chứng khử trùng lặp khóa bất biến (Idempotency) và từ chối gói tin cũ sai thứ tự trên máy chủ.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="./assets/screenshots/readme/network-field-test.jpg"><img src="./assets/screenshots/readme/network-field-test.jpg" alt="Mạng công trường — Đo kiểm đường truyền thực tế HTTP" width="100%" /></a><br />
      <strong>5. Mạng Công trường — Đo kiểm Đường truyền Thực tế (HTTP)</strong><br />
      Thực hiện quy trình đo <code>BROWSER_HTTP_V1</code> đo độ trễ khứ hồi lúc rảnh và khi tải lên đồng thời tệp 512 KiB, tính phân vị tốc độ tải lên p10, độ trễ p95, đối chiếu tải nhiều camera và xuất mẫu gốc dạng <code>JSON</code>.
    </td>
    <td width="50%" valign="top">
      <a href="./assets/screenshots/readme/network-5g-simulation.jpg"><img src="./assets/screenshots/readme/network-5g-simulation.jpg" alt="Mạng công trường — Mô phỏng 5G so sánh 6 chiến lược truyền dẫn" width="100%" /></a><br />
      <strong>6. Mạng Công trường — Mô phỏng 5G và So sánh 6 Chiến lược Truyền dẫn</strong><br />
      Bộ tính toán phân tích tương tác so sánh 6 chiến lược từ cố định băng thông đến tối ưu ngữ nghĩa Lyapunov trên kịch bản mất kết nối hoàn toàn (<code>OUTAGE_BLACKOUT</code>) và chuyển giao vùng phủ cần trục.
    </td>
  </tr>
</table>

---

## ⚙️ Năng lực Cốt lõi của Hệ thống

### 1. Bản sao số 3D chuẩn PBR, Mô hình Thông tin Công trình và Bản đồ Địa lý 3D
- **Bộ tài sản 3D PBR chi tiết (không dùng hình hộp đơn giản):** 6 tệp mô hình chuẩn `GLB` tổng cộng **31.728 tam giác** (dung lượng 1,28 MB) gồm tòa nhà cao tầng 6 tầng kèm lõi vách cứng bê tông cốt thép, cần trục tháp `TC-6015`, máy xúc `PC-200`, xe ben hạng nặng, nhân sự mặc bảo hộ và mặt bằng công trường kèm giàn giáo, hàng rào, văn phòng tạm.
- **Tương tác chuyên sâu:** Tách từng tầng (L1 đến L6), bóc tách tầng theo phần trăm, mặt cắt không gian, dòng thời gian thi công 4D (M1 đến M6), đo khoảng cách 3D, vùng cảnh báo an toàn, lớp phủ cường độ sóng 5G theo chuẩn 3GPP trên lưới 3D (`InstancedMesh`), mô phỏng tuyến đi bộ kiểm tra chuyển giao 5G và **Đồ thị Quan hệ Tài sản** cho phép bấm vào từng quan hệ để xoay góc nhìn camera trực tiếp tới tài sản.
- **Nhập và phân tích tệp Mô hình thông tin công trình (BIM/IFC):** Trình phân tích tệp chuẩn `ISO 10303-21` (`.ifc`) tự động trích xuất mã định danh toàn cục `IFC GUID`, tầng công trình, đối tượng kết cấu, kiểm tra mã băm `SHA-256` và hỗ trợ chuyển tiếp sang thư viện `IfcOpenShell` khi được cài đặt.
- **Bản đồ Hệ thống thông tin địa lý 3D (GIS Twin):** Tích hợp thư viện `MapLibre GL JS` hoạt động hoàn toàn ngoại tuyến tại tọa độ mẫu `10.8505° Bắc, 106.7717° Đông` với khối nhà 3D, 3 vùng phát sóng trạm gốc 5G băng tần `n78`, đa giác vùng nguy hiểm và tính năng xuất bản đồ chuẩn `GeoJSON` (`RFC 7946`).

### 2. An toàn Lao động bằng Trí tuệ nhân tạo và Giám sát Tiến độ Thi công
- **Nhận diện trang bị bảo hộ cá nhân thực tế bằng ONNX Runtime:** Chạy suy luận thật trực tiếp trên CPU với mô hình `Construction-PPE YOLOv8n` (10 lớp đối tượng công trường, giấy phép `CC-BY-4.0`), kết hợp quy tắc kiểm tra tương quan không gian giữa công nhân với mũ bảo hộ và áo phản quang, dự phòng bằng `Megvii YOLOX-Nano` (`Apache-2.0`) và `OpenCV HOG`.
- **Theo dõi đa đối tượng chống che khuất (`ByteTrackLite`):** Bộ lọc Kalman hai giai đoạn khôi phục đối tượng bị che khuất một phần kết hợp chống rung cảnh báo theo thời gian và kiểm tra xâm nhập vùng cấm bằng thuật toán bắn tia đa giác.
- **Con người trong vòng lặp duyệt sự cố (Human-in-the-Loop):** Mọi sự cố an toàn đều đi qua quy trình xác minh của Cán bộ an toàn lao động (`Chờ duyệt -> Xác nhận / Báo động giả -> Đã xử lý`) kèm nhật ký kiểm toán; **tắt mặc định nhận diện khuôn mặt** (`AI_ENABLE_FACE_RECOGNITION=false`) nhằm bảo vệ quyền riêng tư người lao động.
- **Tiến độ thi công theo Cấu trúc phân rã công việc (WBS) và Đối chiếu ảnh Trước - Sau:** Tính phần trăm hoàn thành theo trọng số từng hạng mục kết cấu đã được Kỹ sư hiện trường xác nhận; tích hợp phát hiện thay đổi hình ảnh thật bằng thuật toán `OpenCV ORB + RANSAC Homography` tạo bản đồ nhiệt thay đổi.

### 3. Internet vạn vật, Chẩn đoán Thiết bị và Hợp nhất Trạng thái AI-M7
- **Đa nguồn dữ liệu cảm biến:** Hỗ trợ cầu nối giao thức `MQTT` (`Eclipse Mosquitto`), mã nguồn tham chiếu cho vi điều khiển `ESP32` kết nối qua Wi-Fi tới bộ định tuyến 5G (ghi rõ `ESP32` không phải thiết bị di động 5G gốc), trình mô phỏng cảm biến và nhập tệp nhật ký thẻ nhớ dạng `CSV`.
- **Chẩn đoán bất thường và phổ rung động thời gian thực (AI-M5):** Tổ hợp mô hình `Isolation Forest`, độ lệch tuyệt đối trung vị bền vững (`Robust MAD`), phát hiện trôi dữ liệu `Page-CUSUM` và phân tích phổ tần số rung động thực bằng biến đổi Fourier nhanh (`NumPy rFFT`), không đưa ra tuyên bố dự báo tuổi thọ còn lại khi chưa có tập dữ liệu hỏng hóc thực.
- **Hợp nhất trạng thái bền bỉ và Khôi phục ngoại tuyến (AI-M7):** Xử lý khóa chống trùng lặp (Idempotency), loại bỏ gói tin cũ đến sai thứ tự, tính trọng số độ tin cậy theo nguồn dữ liệu, tự động gắn cờ **Dữ liệu cũ (`STALE`)** sau 120 giây không có cập nhật mới và lưu đệm hàng đợi phía máy khách khi mất mạng để đồng bộ bổ sung ngay khi có sóng trở lại.

### 4. Mạng Công trường 5G, Trợ lý Kỹ thuật RAG và Phân quyền 10 Vai trò
- **Đo kiểm thực địa HTTP và Tối ưu truyền dẫn 5G (AI-M6):** Kết hợp công cụ đo đường truyền thực tế giữa trình duyệt và máy chủ (`BROWSER_HTTP_V1`, xuất dữ liệu gốc `JSON` để kiểm chứng độc lập) với mô hình nghiên cứu tối ưu truyền dẫn ngữ nghĩa dựa trên **Lý thuyết ổn định Lyapunov**, phân bổ băng thông tối ưu **Karush-Kuhn-Tucker (KKT)**, mô phỏng truyền sóng **3GPP TR 38.901** cho các băng tần thương mại Việt Nam và chuyển giao di động **3GPP TS 38.331**.
- **Trợ lý kỹ thuật song ngữ truy xuất tài liệu có trích dẫn (AI-M8 RAG):** Sử dụng tìm kiếm lai **BM25 kết hợp n-gram ký tự bằng hợp nhất thứ hạng đối nghịch (RRF)** có chuẩn hóa bỏ dấu Tiếng Việt, gắn dữ liệu trực tiếp từ cơ sở dữ liệu dự án, tôn trọng chặt chẽ phạm vi quyền của người dùng và chặn 100% các mẫu tấn công tiêm câu lệnh (Prompt Injection).
- **Bảo mật và Kiểm soát truy cập theo vai trò (RBAC):** Bảo vệ tất cả các điểm cuối trên máy chủ FastAPI cho **10 vai trò nghiệp vụ xây dựng** kèm cách ly dữ liệu đa tổ chức, băm mật khẩu `Argon2id`, xoay vòng mã phiên `JWT`, xác thực hai lớp `TOTP MFA`, giới hạn tần suất truy cập và nhật ký kiểm toán bất biến.

---

## 🏗️ Kiến trúc Hệ thống

### Sơ đồ Kiến trúc Tổng thể

```mermaid
flowchart LR
    subgraph SITE["1. Công trường Xây dựng Vật lý"]
        CAM["Camera an ninh và Thiết bị di động"]
        IOT["Nút cảm biến ESP32 (Wi-Fi)"]
        EQ["Cần trục tháp, Máy xúc, Xe ben"]
    end

    subgraph NET["2. Kết nối Không dây và 5G"]
        GW["Cổng công trường / Bộ định tuyến 5G CPE"]
        LINK["5G / 4G LTE / Wi-Fi 6 + Hàng đợi Lưu đệm"]
    end

    subgraph EDGE["3. Lớp Biên và Tiếp nhận Dữ liệu"]
        MQTT["Máy chủ môi giới MQTT (Mosquitto)"]
        MEDIA["Luồng hình ảnh WebRTC (MediaMTX)"]
        OPT["Bộ tối ưu Truyền dẫn Mạng (AI-M6)"]
    end

    subgraph CORE["4. Lõi Nền tảng Ứng dụng (FastAPI)"]
        API["Giao diện REST API và WebSocket xác thực"]
        AUTH["Xác thực Argon2id, JWT, TOTP và RBAC 10 vai trò"]
        FUSION["Bộ hợp nhất Trạng thái Bản sao số (AI-M7)"]
        AI["An toàn PPE (AI-M1/M2) · Rung động (AI-M5) · Trợ lý RAG (AI-M8)"]
        REP["Bộ xuất Báo cáo PDF và CSV"]
    end

    subgraph DATA["5. Nền tảng Dữ liệu Không gian - Thời gian"]
        PG["PostgreSQL + PostGIS + TimescaleDB + pgvector"]
        RD["Bộ nhớ đệm Redis"]
        S3["Lưu trữ đối tượng MinIO / Tệp cục bộ"]
    end

    subgraph UI["6. Giao diện Điều hành và Phân tích (Next.js)"]
        WEB["31 Tuyến trang Ứng dụng Web Song ngữ"]
        TWIN["Bản sao số 3D PBR (Three.js) và Bản đồ GIS 3D (MapLibre)"]
    end

    CAM --> MEDIA --> OPT
    IOT --> GW --> LINK --> MQTT --> FUSION
    EQ --> IOT
    OPT --> AI --> FUSION
    AUTH --> API
    FUSION --> PG
    FUSION --> API
    API --> RD
    API --> S3
    API --> REP
    API <-->|REST + WebSocket| WEB
    WEB --> TWIN
```

### Các thành phần chính trong kho mã nguồn

| Thành phần | Công nghệ chính | Nhiệm vụ cốt lõi | Vị trí trong kho mã nguồn |
| :--- | :--- | :--- | :--- |
| **Ứng dụng Web Điều hành** | Next.js (App Router), React, TypeScript, Tailwind CSS, Three.js, MapLibre GL JS | Cung cấp 31 tuyến trang công khai, quản lý dự án, bản sao số 3D, đo mạng, trung tâm nghiên cứu và quản trị hệ thống | [`apps/web/`](./apps/web/) |
| **Máy chủ Nghiệp vụ API** | Python 3.12, FastAPI, Pydantic, SQLAlchemy 2.0, Alembic | Thực thi 88 điểm cuối REST API, WebSocket phân vùng theo dự án, bảo mật RBAC và 38+ bảng thực thể | [`services/api/`](./services/api/) |
| **Hệ thống Trí tuệ nhân tạo** | ONNX Runtime, OpenCV, NumPy, Scikit-learn, SciPy | Phát hiện PPE (`AI-M1`), theo dõi `ByteTrackLite` (`AI-M2`), so sánh ảnh `ORB-RANSAC` (`AI-M3`), chẩn đoán thiết bị (`AI-M5`), trợ lý RAG (`AI-M8`) | [`ai/`](./ai/) và [`services/api/app/services/`](./services/api/app/services/) |
| **Tài sản Bản sao số 3D và BIM** | Blender / Trimesh (GLB PBR), Trình phân tích IFC STEP | Chứa 6 mô hình GLB chuẩn PBR (31.728 tam giác), tệp mẫu `.ifc` và công cụ sinh mô hình tái lập | [`digital-twin/`](./digital-twin/) và [`apps/web/public/models/`](./apps/web/public/models/) |
| **Hạ tầng Internet vạn vật** | Eclipse Mosquitto, ESP32 Firmware, Bộ mô phỏng Python | Cầu nối thu thập telemetry MQTT, bộ mô phỏng kịch bản bất thường và tệp dữ liệu CSV mẫu | [`iot/`](./iot/) |
| **Thí nghiệm và Mô phỏng 5G** | Python, SciPy, Open5GS, UERANSIM, ns-3 (5G-LENA) | Kịch bản kiểm chuẩn 6 chiến lược truyền dẫn, kiểm chứng tệp đo thực địa HTTP và cấu hình phòng thí nghiệm 5G | [`network/`](./network/) và [`research/`](./research/) |
| **Cổng Tài liệu Kỹ thuật** | Vite, React, TypeScript, Three.js | Cổng tài liệu kỹ thuật trực tuyến tương tác triển khai tự động lên GitHub Pages | [`docs-site/`](./docs-site/) |

---

## 🛠️ Ngăn xếp Công nghệ

| Tầng hệ thống | Công nghệ và Thư viện đã tích hợp |
| :--- | :--- |
| **Giao diện người dùng** | Next.js (App Router), React 19, TypeScript, Tailwind CSS, Zustand, TanStack Query, Lucide Icons, Apache ECharts / Biểu đồ trực quan |
| **Đồ họa 3D và Không gian địa lý** | Three.js, React Three Fiber, React Three Drei, glTF / GLB chuẩn PBR, MapLibre GL JS (bản đồ 3D ngoại tuyến), GeoJSON (`RFC 7946`), Trình phân tích BIM IFC (`ISO 10303-21`) |
| **Máy chủ và Xử lý nền** | Python 3.12, FastAPI, Uvicorn, Pydantic v2, SQLAlchemy 2.0, Alembic, WebSocket xác thực theo dự án, ReportLab (PDF), CSV UTF-8 |
| **Cơ sở dữ liệu và Lưu trữ** | PostgreSQL 16 kèm tiện ích mở rộng PostGIS, TimescaleDB và pgvector (môi trường Docker); SQLite dự phòng chạy ngay khi phát triển cục bộ; Redis; MinIO |
| **Trí tuệ nhân tạo và Học máy** | ONNX Runtime 1.32.0 (chạy không cần card đồ họa rời), Construction-PPE YOLOv8n (`CC-BY-4.0`), Megvii YOLOX-Nano (`Apache-2.0`), OpenCV 4.14, Scikit-learn, SciPy, NumPy |
| **Mạng không dây và Internet vạn vật** | Eclipse Mosquitto (MQTT), MediaMTX (WebRTC), Công cụ đo đường truyền HTTP (`BROWSER_HTTP_V1`), Mô hình truyền sóng 3GPP TR 38.901 và Chuyển giao TS 38.331, Open5GS / UERANSIM / ns-3 (cấu hình tham chiếu) |
| **Kiểm thử và Triển khai tự động** | Docker, Docker Compose (hỗ trợ cấu hình hồ sơ tùy chọn), Nginx, Prometheus, Grafana, Pytest, Vitest, Playwright (Google Chrome thật), GitHub Actions |

---

## 🧠 Hệ thống Trí tuệ nhân tạo và Quản trị Mô hình

### Luồng Xử lý Dữ liệu Trí tuệ nhân tạo

```mermaid
flowchart LR
    IMG["Khung hình Camera / Ảnh hiện trường"] --> DET["AI-M1: ONNX Runtime Construction-PPE YOLOv8n"]
    DET --> TRK["AI-M2: ByteTrackLite Kalman + Vùng cấm đa giác"]
    TRK --> INC["Sự cố An toàn + Con người xác minh"]

    BF["Ảnh tiến độ Trước và Sau"] --> CHG["AI-M3: OpenCV ORB + RANSAC Homography"]
    CHG --> WBS["Cập nhật Cấu trúc phân rã công việc (WBS)"]

    TEL["Chuỗi thời gian Cảm biến IoT"] --> ANOM["AI-M5: Isolation Forest + MAD + Page-CUSUM + rFFT"]
    ANOM --> FUS["AI-M7: Hợp nhất Trạng thái (Chống trùng lặp & Thứ tự)"]
    INC --> FUS
    WBS --> FUS
    FUS --> TWIN["Đẩy WebSocket cập nhật Bản sao số 3D"]

    DOC["Tài liệu quy trình + Trạng thái Cơ sở dữ liệu theo RBAC"] --> RAG["AI-M8: Tìm kiếm lai BM25 + Char-NGram RRF"]
    RAG --> ANS["Trả lời song ngữ kèm trích dẫn nguồn"]
```

### Bảng Trạng thái và Quản trị Trung thực các Mô-đun Trí tuệ nhân tạo

| Mã mô-đun | Tên chức năng | Thuật toán / Mô hình thực thi | Trạng thái | Ghi chú trung thực và Giấy phép |
| :---: | :--- | :--- | :---: | :--- |
| **AI-M1** | Phát hiện trang bị bảo hộ cá nhân | `ONNX Runtime` + `Construction-PPE YOLOv8n` (`CC-BY-4.0`, 10 lớp); dự phòng `YOLOX-Nano` (`Apache-2.0`) và `OpenCV HOG` | `Đã kiểm thử / Thử nghiệm` | Trọng số nguồn mở không công bố chỉ số `mAP` trên tập kiểm thử độc lập; bắt buộc Cán bộ an toàn duyệt sự cố. Tắt hoàn toàn nhận diện khuôn mặt. |
| **AI-M2** | Theo dõi đa đối tượng và Vùng cấm | `ByteTrackLite` (Kalman 2 giai đoạn) + Chống rung cảnh báo + Bắn tia đa giác | `Đã kiểm thử` | Không tuyên bố đo khoảng cách mét chính xác từ camera đơn chưa hiệu chuẩn mặt phẳng đồng nhất. |
| **AI-M3** | Giám sát tiến độ và Đối chiếu hình ảnh | Trọng số hạng mục WBS có Kỹ sư xác nhận + `OpenCV ORB + RANSAC Homography` | `Đã kiểm thử` | Không suy diễn tiến độ tổng công trình chỉ từ phân loại ảnh đơn lẻ; mọi cập nhật chính thức cần xác nhận con người. |
| **AI-M4** | Tái tạo 3D và Phát hiện biến đổi hình học | Quy trình nghiên cứu `COLMAP` / `Open3D` / `3D Gaussian Splatting` | `Kế hoạch` | Được lập tài liệu thiết kế; yêu cầu kiểm chuẩn sai số hình học (`RMSE`) và tỉ lệ trước khi dùng cho đo đạc kỹ thuật. |
| **AI-M5** | Chẩn đoán bất thường và Phổ rung thiết bị | Tổ hợp `Isolation Forest + Robust MAD + Page-CUSUM` + Phổ `NumPy rFFT` | `Đã kiểm thử` | Không đưa ra tuyên bố dự báo tuổi thọ còn lại (RUL) vì chưa có tập dữ liệu vận hành đến hỏng hóc thực tế. |
| **AI-M6** | Tối ưu truyền dẫn ngữ nghĩa thích ứng 5G | Lý thuyết ổn định `Lyapunov` + Bộ giải đối ngẫu `KKT` + Truyền sóng `3GPP TR 38.901` + Chuyển giao `TS 38.331` + Đường biên Pareto `M/G/1` | `Đã kiểm thử (Mô phỏng)` | Kết quả đối chuẩn 20 hạt giống có ý nghĩa thống kê (`p < 0,001`) trong môi trường mô phỏng; tách biệt hoàn toàn với đo thực địa HTTP. |
| **AI-M7** | Hợp nhất trạng thái Bản sao số | Chống trùng lặp khóa bất biến, từ chối gói cũ sai thứ tự, gắn cờ `STALE` sau 120 giây | `Đã kiểm thử` | Đã kiểm chứng trực tiếp bằng Phòng kiểm thử hợp nhất trạng thái trên giao diện và kiểm thử tích hợp tự động. |
| **AI-M8** | Trợ lý kỹ thuật truy xuất tài liệu (RAG) | Tìm kiếm lai `BM25 + Char-NGram RRF` chuẩn hóa bỏ dấu Tiếng Việt + Chặn tiêm câu lệnh | `Đã kiểm thử` | Đạt `MRR = 0,9375`, `Recall@3 = 1,0`, chặn `100%` mẫu tiêm câu lệnh và `0%` rò rỉ chéo tổ chức trên bộ câu hỏi kiểm chuẩn nội bộ. |

---

## 📡 Công nghệ 5G và Kết quả Đánh giá

ConstructTwinAI-5G đối chiếu trực tiếp với định hướng công nghệ 5G của Ban Tổ chức **REV Wireless Innovation Challenge 2026** ([`revwic.vn/#cong-nghe-5g`](https://revwic.vn/#cong-nghe-5g)) qua hai hướng bổ trợ minh bạch:

### 1. Đo kiểm Đường truyền Thực tế từ Trình duyệt đến Máy chủ (`BROWSER_HTTP_V1` — `ĐO THỰC TẾ`)
Quy trình chi tiết tại [`docs/competition/HTTP_FIELD_TEST.vi.md`](./docs/competition/HTTP_FIELD_TEST.vi.md) cho phép kỹ sư cầm cùng một thiết bị tại cùng một vị trí đo đối chiếu trên **5G**, **4G LTE** và **Wi-Fi**:
- **Cách đo:** Làm nóng kết nối, đo 5 lượt phản hồi rảnh để tính độ trễ khứ hồi trung bình và độ dao động độ trễ (Jitter), đo tải xuống 512 KiB và thực hiện 5 lượt tải lên 512 KiB chạy đồng thời với gói thăm dò độ trễ (tổng xấp xỉ 3 MiB dữ liệu ngẫu nhiên, không truy cập camera).
- **Tiêu chí đạt theo tải camera:** Kiểm tra đồng thời cả tốc độ tải lên đạt mức yêu cầu (ví dụ 4 camera × 2 Mbps = 8 Mbps) và độ trễ đồng thời không vượt ngưỡng (ví dụ 150 ms). Xuất toàn bộ mẫu gốc dạng `JSON` và kiểm toán độc lập bằng lệnh `python network/experiments/verify_http_probe.py`.
- **Giới hạn minh bạch:** Dữ liệu mẫu trong kho mã nguồn ([`research/results/http_probe_loopback.json`](./research/results/http_probe_loopback.json)) là bản đo cục bộ (`LOOPBACK`, 4 đợt / 20 lượt tải lên: độ trễ p95 lúc rảnh `65,9 ms`, lúc tải đồng thời `88,2 ms`). Nhãn loại mạng do người đo khai báo; phép thử HTTP ngắn không đo mất gói lớp IP hay độ trễ vô tuyến tầng vật lý. Chưa có tập dữ liệu thực địa để kết luận nhà mạng nào tốt hơn.

### 2. So sánh 6 Chiến lược Truyền dẫn AI-M6 (`MÔ PHỎNG TÁI LẬP`, 20 Hạt giống, Kiểm định Wilcoxon)
Nguồn dữ liệu tái lập: [`research/results/aim6_v3_wilcoxon_20seeds_simulated.json`](./research/results/aim6_v3_wilcoxon_20seeds_simulated.json) (kịch bản chuyển giao vùng phủ cần trục `CRANE_HANDOVER_5G_4G`, 120 khe thời gian mỗi hạt giống):

| Chiến lược truyền dẫn | Điểm mục tiêu trung bình (± Độ lệch chuẩn) | Tiết kiệm băng thông | Tỉ lệ chuyển cảnh báo khẩn cấp | Tuổi thông tin trung bình (AoI) | Khôi phục sự kiện | Ý nghĩa thống kê so với Lyapunov |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `FIXED_BITRATE` (Cố định tốc độ bit) | `0,3672 ± 0,0236` | `0,86%` | `69,12%` | `836,7 ms` | `91,58%` | `p = 2×10⁻⁶ (***)` |
| `BANDWIDTH_ONLY` (Chỉ theo băng thông) | `0,5544 ± 0,0024` | `45,04%` | `97,22%` | `790,1 ms` | `91,58%` | `p = 8,8×10⁻⁵ (***)` |
| `PRIORITY_ONLY` (Chỉ theo độ ưu tiên) | `0,5470 ± 0,0072` | `53,50%` | `92,51%` | `595,6 ms` | `91,58%` | `p = 2×10⁻⁶ (***)` |
| `CONVENTIONAL_ABR` (Thích ứng tốc độ bit cổ điển) | `0,5974 ± 0,0018` | `52,84%` | `97,12%` | `409,8 ms` | `91,58%` | `p = 8,8×10⁻⁵ (***)` |
| `RISK_AWARE_SEMANTIC` (Ngữ nghĩa theo rủi ro) | `0,6087 ± 0,0036` | `72,65%` | `98,36%` | `652,5 ms` | `99,79%` | `p = 8,8×10⁻⁵ (***)` |
| **`LYAPUNOV_SEMANTIC` (Đề xuất chính)** | **`0,6507 ± 0,0028`** | **`76,80%`** | **`99,87%`** | **`422,5 ms`** | **`100,00%`** | **Chuẩn tham chiếu** |

- **Chứng minh kịch bản mất kết nối hoàn toàn (`OUTAGE_BLACKOUT`, `MÔ PHỎNG`):** Khi mất đường truyền liên tiếp, 4 chiến lược cơ sở đánh rơi **19 sự kiện** (tỉ lệ khôi phục `56,82%`), trong khi `LYAPUNOV_SEMANTIC` đạt **0 sự kiện bị rơi** (`100%` khôi phục) nhờ hàng đợi lưu đệm và chuyển tiếp có khóa chống trùng lặp, đồng thời tiết kiệm `79,74%` băng thông video.
- **Mô phỏng truyền sóng băng tần 5G Việt Nam (`3GPP TR 38.901 UMa`, `3GPP_SIMULATED`):** So sánh định lượng 5 băng tần (`n78` VNPT 3,75 GHz, `n78` MobiFone 3,85 GHz, `n41` Viettel 2,55 GHz, `n28` 0,75 GHz và đối chiếu `4G LTE B3` 1,8 GHz) xuyên qua lõi bê tông cốt thép 6 tầng; cho thấy suy hao sâu trong lõi bê tông ở băng tần trung `n78` (`-5,84 dB` đến `-6,56 dB`), làm cơ sở khoa học cho chiến lược dự phòng kết hợp đa băng tần và lưu đệm ngoại tuyến.
- **Mô phỏng chuyển giao di động (`3GPP TS 38.331`) và Ngân sách năng lượng IoT (`Release 17`):** Kịch bản đi bộ kiểm tra 80 bước cho thấy chiến lược đề xuất giảm sự cố chuyển giao qua lại (Ping-Pong) về `0` và giữ độ liên tục `100%` trong mô phỏng; mô hình năng lượng cảm biến giảm công suất trung bình xuống `10,09 mW` (giảm `77,9%` so với gửi định kỳ mỗi 5 giây, kéo dài thời lượng pin ước tính lên `76,4 ngày` với pin `5000 mAh / 3,7 V`).

---

## ✅ Kết quả Kiểm thử Tự động đã Xác minh

Tất cả bộ kiểm thử dưới đây đã được thực thi thành công trên mã nguồn hiện tại:

| Bộ kiểm thử | Phạm vi xác minh | Kết quả thực tế |
| :--- | :--- | :---: |
| **Kiểm thử Máy chủ (`pytest`)** | Xác thực Argon2id/JWT/TOTP, Phân quyền RBAC 10 vai trò, Cách ly chéo tổ chức (`403`), Kiểm soát tải tệp, Tích hợp BIM IFC, AI-M5/M6/M7/M8 và Đo mạng HTTP | **Đạt toàn bộ (`9/9`)** |
| **Kiểm tra Kiểu dữ liệu (`tsc --noEmit`)** | Kiểm tra chặt chẽ toàn bộ mã nguồn TypeScript phía trình duyệt | **0 lỗi** |
| **Kiểm thử Đơn vị Giao diện (`vitest`)** | Kiểm chứng logic tính toán phân vị p10/p95, độ trễ và tiêu chí đạt của giao thức đo mạng `BROWSER_HTTP_V1` | **Đạt toàn bộ (`2/2`)** |
| **Biên dịch Sản xuất (`next build`)** | Biên dịch sạch toàn bộ các tuyến trang công khai, dự án, nghiên cứu và quản trị | **34/34 tuyến đạt** |
| **Kiểm chứng Luồng Trực tuyến (`verify_live_demo.py`)** | Kiểm chứng đồng thời REST API, đẩy sự kiện WebSocket trực tuyến sang Bản sao số 3D và toàn bộ luồng nghiệp vụ chính | **Đạt toàn bộ (`26/26`)** |
| **Kiểm thử Trình duyệt Thật (`Playwright + Chrome`)** | Tự động điều khiển Google Chrome duyệt toàn bộ luồng giao diện, tương tác 3D, đo mạng, tải tệp, xác minh `0` lỗi Console và `0` yêu cầu lỗi | **Đạt toàn bộ (`45/45`)** |

<details>
<summary><strong>Xem lệnh tái lập toàn bộ các bài kiểm thử và thực nghiệm</strong></summary>

```powershell
# 1. Chạy toàn bộ bộ kiểm thử máy chủ FastAPI (đơn vị, tích hợp và bảo mật)
python -m pytest -q

# 2. Kiểm tra kiểu dữ liệu, kiểm thử đơn vị và biên dịch sản xuất ứng dụng web
Set-Location apps/web
npx tsc --noEmit
npm test
npm run build
Set-Location ../..

# 3. Kiểm toán độc lập tệp xuất đo mạng HTTP mẫu bằng thư viện chuẩn Python
python network/experiments/verify_http_probe.py

# 4. Tái lập các thí nghiệm mô phỏng 5G và trợ lý RAG
python network/experiments/run_aim6_benchmark.py
```

</details>

---

## 🚀 Hướng dẫn Cài đặt và Chạy Cục bộ

Hệ thống hoạt động đầy đủ trên CPU thông thường, **không bắt buộc card đồ họa rời** và **không cần dịch vụ trả phí bên ngoài** cho toàn bộ các kịch bản trình diễn cốt lõi.

### Yêu cầu môi trường
- **Python 3.12+** (để chạy máy chủ FastAPI, công cụ phân tích và thí nghiệm mạng 5G).
- **Node.js 22+ và npm 10+** (để chạy ứng dụng web Next.js và cổng tài liệu kỹ thuật `docs-site`).
- **Docker và Docker Compose v2** (tùy chọn, dùng khi muốn triển khai đầy đủ PostgreSQL/PostGIS/TimescaleDB, Redis, Mosquitto, MinIO, Nginx và Prometheus).

### Bước 1 — Tải mã nguồn và cấu hình biến môi trường

```powershell
git clone https://github.com/NguyenTriBaoThang/ConstructTwinAI-5G.git
Set-Location ConstructTwinAI-5G
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

### Bước 2 — Tải trọng số mô hình ONNX nguồn mở hợp pháp (tùy chọn cho suy luận PPE thật)

```powershell
python ai/weights/download_models.py
```

Lệnh trên tải trọng số `Construction-PPE YOLOv8n` (`CC-BY-4.0`) và `Megvii YOLOX-Nano` (`Apache-2.0`) vào thư mục cục bộ được bỏ qua bởi Git (`ai/weights/`). Nếu không tải, hệ thống tự động dự phòng an toàn bằng bộ phát hiện người `OpenCV HOG`.

### Bước 3 — Khởi chạy hệ thống

#### Phương án A — Chạy nhanh cục bộ để phát triển và trình diễn (không cần Docker)

**Cửa sổ lệnh 1 — Máy chủ FastAPI (Cổng 8000):**

```powershell
python -m pip install -r services/api/requirements.txt
$env:PYTHONPATH = "services/api;."
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Khi khởi chạy lần đầu trên cơ sở dữ liệu cục bộ, hệ thống tự động khởi tạo toàn bộ bảng, cấu trúc phân quyền 10 vai trò và dự án mẫu **Saigon Tech Tower — Pilot Site A**.

**Cửa sổ lệnh 2 — Ứng dụng Web Next.js (Cổng 3000):**

```powershell
Set-Location apps/web
npm ci
npm run dev
```

Truy cập:
- Trang chủ 3D tương tác: `http://localhost:3000`
- Trình diễn Bản sao số 3D công khai: `http://localhost:3000/demo`
- Trang đăng nhập Trung tâm điều hành: `http://localhost:3000/login`
- Tài liệu giao diện lập trình ứng dụng Swagger UI: `http://localhost:8000/docs`

#### Phương án B — Triển khai bằng Docker Compose

```powershell
docker compose up -d --build
```

Các hồ sơ tùy chọn cho dịch vụ mở rộng:
- Hồ sơ phát luồng hình ảnh: `docker compose --profile streaming up -d` (khởi chạy `MediaMTX`).
- Hồ sơ giám sát vận hành: `docker compose --profile monitoring up -d` (khởi chạy `Prometheus` và `Grafana`).

### Tài khoản đánh giá mẫu trên môi trường thử nghiệm cục bộ

> Chỉ sử dụng các tài khoản mẫu này trong môi trường phát triển cục bộ; tuyệt đối thay đổi mật khẩu và khóa bí mật `JWT` trước khi triển khai công khai.

| Vai trò nghiệp vụ | Địa chỉ thư điện tử | Mật khẩu mẫu | Phạm vi quyền tiêu biểu |
| :--- | :--- | :--- | :--- |
| **Quản trị viên cấp cao** | `superadmin@constructtwin.local` | `Admin@2026!` | Toàn quyền cấu hình hệ thống, quản lý người dùng và xem nhật ký kiểm toán |
| **Quản lý dự án** | `pm@constructtwin.local` | `Manager@2026!` | Quản lý dự án, tài sản, lịch tiến độ, duyệt công việc và đo mạng |
| **Cán bộ an toàn lao động** | `safety@constructtwin.local` | `Safety@2026!` | Theo dõi camera AI, duyệt xác nhận hoặc đóng sự cố an toàn lao động |
| **Kỹ sư hiện trường** | `engineer@constructtwin.local` | `Engineer@2026!` | Cập nhật tiến độ thi công, tải ảnh đối chiếu trước - sau và kiểm tra thiết bị |
| **Khách hàng / Quan sát viên** | `observer@constructtwin.local` | `Observer@2026!` | Quyền chỉ đọc hạn chế; bị từ chối mã `403` khi gọi thao tác ghi hoặc duyệt |

---

## 📁 Cấu trúc Kho Mã nguồn

```text
ConstructTwinAI-5G/
├── .github/workflows/          # Tự động hóa kiểm thử (ci.yml) và xuất bản GitHub Pages (deploy-pages.yml)
├── apps/
│   ├── web/                    # Ứng dụng Web Next.js (31 tuyến trang, Bản sao số 3D PBR, Bản đồ GIS 3D)
│   ├── mobile/                 # Khung kiến trúc ứng dụng hiện trường di động
│   └── admin/                  # Khung cấu hình quản trị mở rộng
├── services/
│   └── api/                    # Máy chủ FastAPI (88 điểm cuối API, WebSocket, RBAC, AI-M5/M6/M7/M8)
├── packages/                   # Thư viện dùng chung (giao diện, kiểu dữ liệu, lõi 3D, tiện ích)
├── ai/                         # Tải trọng số hợp pháp, suy luận thị giác máy tính và thẻ mô hình
├── digital-twin/               # Bộ sinh tài sản 3D PBR, tệp BIM IFC mẫu và tài liệu vật liệu
├── iot/                        # Cấu hình Mosquitto MQTT, mã nguồn ESP32 và bộ mô phỏng cảm biến
├── network/                    # Kịch bản thực nghiệm 5G, công cụ kiểm toán đo HTTP, cấu hình Open5GS/ns-3
├── infrastructure/             # Cấu hình Docker, khởi tạo PostgreSQL/TimescaleDB, Nginx và Prometheus
├── research/                   # Tổng quan tài liệu Q1/Q2/A*, câu hỏi nghiên cứu và kết quả thực nghiệm tái lập
├── docs/                       # Kiến trúc, Lược đồ cơ sở dữ liệu, Bảo mật STRIDE, RBAC, Đối chiếu REV WIC 2026 và OpenAPI
├── docs-site/                  # Cổng Tài liệu Kỹ thuật trực tuyến (Vite + React + Three.js) xuất bản lên GitHub Pages
├── assets/                     # Biểu trưng, ảnh bìa, nút liên kết tài liệu và ảnh chụp giao diện thực tế
├── tests/                      # Bộ kiểm thử đơn vị, tích hợp, bảo mật và kiểm thử trình duyệt Chrome thật
├── PROJECT_STATUS.md           # Bảng theo dõi trạng thái hoàn thành trung thực từng phân hệ
├── SECURITY.md                 # Chính sách bảo mật và quy trình báo cáo lỗ hổng
├── docker-compose.yml          # Triển khai đồng bộ đa dịch vụ qua Docker
└── README.md                   # Tài liệu giới thiệu chính của kho mã nguồn
```

---

## ⚠️ Giới hạn Hiện tại và Phạm vi Minh bạch

- **Dữ liệu đo mạng thực địa:** Kết quả đo HTTP kèm sẵn trong kho mã nguồn được thực hiện trên máy phát triển cục bộ (`LOOPBACK`). Cần triển khai máy chủ API lên địa chỉ công khai có `HTTPS` và thực hiện chiến dịch đo đối chiếu luân phiên 5G / 4G LTE / Wi-Fi ngoài hiện trường theo quy trình [`HTTP_FIELD_TEST.vi.md`](./docs/competition/HTTP_FIELD_TEST.vi.md) trước khi rút ra kết luận thực địa.
- **Độ chính xác nhận diện trang bị bảo hộ cá nhân:** Mô hình nguồn mở `Construction-PPE YOLOv8n` hoạt động thật trên CPU nhưng chưa được hiệu chỉnh và đánh giá trên bộ ảnh công trường Việt Nam có tách biệt theo công trường. Mọi cảnh báo an toàn bắt buộc phải qua bước xác minh của Cán bộ an toàn lao động.
- **Không điều khiển tự động máy móc công trường:** Hệ thống chủ động cấm mọi lệnh điều khiển từ xa đối với cần trục tháp, máy xúc, thiết bị nâng hạ hoặc tủ điện công trường nhằm đảm bảo an toàn tính mạng.
- **Khảo sát người dùng và điều kiện dự thi:** Dự án chưa đưa vào phản hồi khảo sát người dùng thực tế nào và không tự tạo số liệu giả lập; điều kiện hợp lệ đội thi cần được xác nhận trực tiếp trên cổng thông tin chính thức của cuộc thi.

---

## 📚 Mục lục Tài liệu Kỹ thuật

- **[Cổng Tài liệu Kỹ thuật Trực tuyến (GitHub Pages)](https://nguyentribaothang.github.io/ConstructTwinAI-5G/)** — Phiên bản web tương tác gồm Bản sao số 3D trực tiếp, Sơ đồ kiến trúc tương tác, Bộ tính toán 6 chiến lược 5G, Bảng đối chiếu REV WIC 2026 và Trình tra cứu 88 điểm cuối API.
- **[Kiến trúc Hệ thống](./docs/architecture/SYSTEM_ARCHITECTURE.md)** và **[Sơ đồ chỉnh sửa Draw.io](./docs/architecture/system_architecture.drawio)** — Luồng dữ liệu 6 lớp và giới hạn an toàn.
- **[Lược đồ Cơ sở dữ liệu](./docs/database/DATABASE_ERD.md)** — Quan hệ thực thể, khóa UUID, không gian PostGIS và chuỗi thời gian TimescaleDB.
- **[Đặc tả OpenAPI](./docs/openapi.json)** — Lược đồ đầy đủ 78 đường dẫn và 88 thao tác API trích xuất trực tiếp từ FastAPI.
- **[Ma trận Phân quyền RBAC](./docs/security/RBAC_MATRIX.md)** và **[Mô hình Mối đe dọa STRIDE](./docs/security/THREAT_MODEL_STRIDE.md)** — Chính sách bảo mật và phòng vệ 10 vai trò.
- **[Đối chiếu Tiêu chí REV WIC 2026](./docs/competition/REV_WIC_2026_ALIGNMENT.md)** và **[Hồ sơ Chuyên sâu Công nghệ 5G](./docs/competition/REV_WIC_2026_5G_DEEP_DIVE.md)** — Ma trận truy vết tiêu chí chấm điểm và kết quả thực nghiệm 5G.
- **[Quy trình Đo Đường truyền Thực địa HTTP](./docs/competition/HTTP_FIELD_TEST.vi.md)** — Hướng dẫn tổ chức đo đối chiếu 5G, 4G LTE và Wi-Fi tại công trường.
- **[Tổng quan Tài liệu Nghiên cứu Quốc tế](./research/literature-review/LITERATURE_REVIEW.md)** — 8 công trình khoa học chuẩn Q1/Q2 và hội nghị A/A* đã kiểm chứng.
- **[Bảng Trạng thái Dự án Trung thực](./PROJECT_STATUS.md)** — Ghi nhận rõ hạng mục đã kiểm thử, mô phỏng và dự kiến.
- **[Hướng dẫn Cổng Tài liệu Kỹ thuật](./docs-site/README.md)** — Cách chạy xem trước cục bộ và xuất bản GitHub Pages.

---

## 🤝 Đóng góp, Bảo mật và Giấy phép

- **Đóng góp mã nguồn:** Vui lòng xem hướng dẫn tại [`CONTRIBUTING.md`](./CONTRIBUTING.md).
- **Chính sách bảo mật:** Xem quy trình báo cáo lỗ hổng an toàn tại [`SECURITY.md`](./SECURITY.md). Không đưa tệp `.env`, khóa bí mật, cơ sở dữ liệu cục bộ hay trọng số chưa rõ bản quyền vào kho mã nguồn.
- **Giấy phép sử dụng:** Phát hành theo giấy phép **[MIT](./LICENSE)**. Các tài sản trọng số và thư viện mã nguồn mở bên thứ ba tuân thủ đúng giấy phép gốc tương ứng (`CC-BY-4.0`, `Apache-2.0`, `MIT`).
