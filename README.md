# RoboTwin Studio — Đồ án 1

**Thiết kế hệ thống điều khiển phân tầng đa phương thức cho cánh tay robot 6 bậc tự do dựa trên thị giác và ngôn ngữ**

CE201.R11 · Nhóm N07 · Học kỳ I, năm học 2026–2027  
Khoa Kỹ thuật Máy tính — Trường Đại học Công nghệ Thông tin

RoboTwin Studio là nền tảng mô phỏng và giám sát thao tác cho cánh tay
Panthera-HT 6-DoF, xây dựng trên RoboTwin 2.0. Hệ thống cung cấp giao diện web
để chạy tác vụ bằng câu lệnh tiếng Việt hoặc tiếng Anh, quan sát camera và dữ
liệu khớp, lưu bản ghi và kiểm thử quy trình thu thập dữ liệu.

Dự án kế thừa [RoboTwin 2.0](https://github.com/RoboTwin-Platform/RoboTwin) và
[Panthera-HT_RoboTwin](https://github.com/HighTorque-Robotics/Panthera-HT_RoboTwin).
Phần phát triển của nhóm tập trung vào lớp giao diện, ánh xạ câu lệnh, quy
trình kiểm thử và tài liệu tiếng Việt.

<p align="center">
  <img src="docs/assets/demo.gif" alt="Video demo mô phỏng RoboTwin Studio" width="720">
</p>

<p align="center">
  <em>Demo: gắp lọ thuốc, mở lò vi sóng và gắp hai chai với camera chính và camera cổ tay.</em><br>
  <a href="docs/assets/demo.mp4">Video đầy đủ (MP4, 21 giây)</a>
</p>

## 1. Mục tiêu và phạm vi

### Mục tiêu

- Chuẩn hóa pipeline từ câu lệnh → tác vụ → lập kế hoạch → mô phỏng → dữ liệu.
- Cung cấp giao diện quan sát, điều khiển và kiểm thử tái lập được.
- Tạo nền tảng dữ liệu cho nghiên cứu điều khiển phân tầng thị giác–ngôn ngữ.
- Đánh giá dựa trên ánh xạ tác vụ, hoàn thành tác vụ, tính đầy đủ của dữ liệu,
  độ ổn định của giao diện và khả năng tái lập theo seed.

### Phạm vi

- **Một cánh tay Panthera 6-DoF** là phạm vi chính của Đồ án 1.
- Cấu hình hai tay được kế thừa và hỗ trợ như khả năng mở rộng của nền tảng.
- 50 tác vụ RoboTwin có sẵn là bộ tác vụ kế thừa; nhóm tập trung vào lớp giao
  diện, ánh xạ câu lệnh, kiểm thử và tài liệu.
- Baseline sử dụng ánh xạ câu lệnh theo từ khóa, Scripted Expert của RoboTwin
  và CuRobo/MPlib.
- Các thành phần VLA, perception học và policy huấn luyện thuộc hướng phát
  triển của đồ án.

## 2. Kiến trúc

### 2.1. Luồng điều khiển hiện tại

```mermaid
flowchart LR
    A["Câu lệnh Việt / Anh"] --> B["Ánh xạ từ khóa"]
    B --> C["Tác vụ RoboTwin"]
    C --> D["Scripted Expert"]
    D --> E["CuRobo / MPlib / TOPP"]
    E --> F["Mô phỏng SAPIEN"]
    F --> G["Camera"]
    F --> H["HDF5 và dữ liệu khớp"]
    G --> I["RoboTwin Studio"]
    H --> I
    I --> J["Video và episode history"]
```

Câu lệnh được chuẩn hóa tiếng Việt/Anh và ánh xạ tới một trong 50 tác vụ cùng
cấu hình tay phù hợp. Expert của tác vụ lập kế hoạch chuyển động bằng
CuRobo/MPlib/TOPP; SAPIEN thực thi mô phỏng vật lý và sinh camera, HDF5 và
trajectory. Studio đọc dữ liệu để hiển thị trực tiếp, phát lại và lưu lịch sử.

### 2.2. Kiến trúc điều khiển phân tầng

```mermaid
flowchart LR
    A["Ngôn ngữ + hình ảnh"] --> B["Hiểu lệnh và định vị vật thể"]
    B --> C["Lệnh tác vụ có cấu trúc"]
    C --> D["FK / IK và lập kế hoạch chuyển động"]
    D --> E["Kiểm tra an toàn"]
    E --> F["Điều khiển robot"]
    F --> G["Phản hồi và đánh giá"]
```

Kiến trúc định hướng kết hợp xử lý ngôn ngữ, nhận thức thị giác, lập kế hoạch
tác vụ, điều khiển chuyển động và phản hồi. Các tầng được thiết kế tách biệt để
có thể thay thế hoặc huấn luyện từng thành phần mà không thay đổi toàn bộ hệ
thống. Phiên bản hiện tại hiện thực tầng ánh xạ câu lệnh và điều khiển chuyển
động; các tầng nhận thức học và kiểm tra an toàn dựa trên perception là mục
tiêu tiếp theo.

## 3. Chức năng hệ thống

### 3.1. Nền tảng mô phỏng và dữ liệu

- RoboTwin 2.0 với SAPIEN 3, CuRobo, MPlib và TOPP.
- Panthera 6-DoF một tay và hai tay; cấu hình một tay là phạm vi chính.
- 50 tác vụ RoboTwin có sẵn; 32 tác vụ có cấu hình một tay theo tài liệu
  `RoboTwin/task_config/README.md`.
- Sinh HDF5, video camera, instruction, trajectory và dữ liệu khớp.
- Seed search, randomization và fingerprint dữ liệu của collector.

### 3.2. Giao diện RoboTwin Studio

- Năm tab cố định: **Tác vụ**, **Cấu hình**, **Trạng thái**, **Nhật ký**,
  **Lịch sử**.
- Camera live/replay cho camera chính và cổ tay; chế độ hai tay hiển thị đủ hai
  camera cổ tay.
- Biểu đồ J1–J6 và tay gắp; tooltip, bảng dữ liệu và xuất CSV.
- Chọn môi trường, cấu hình robot một tay/hai tay, seed, randomization và số
  lượt thực hiện.
- Trạng thái, tiến độ, log và lỗi lấy trực tiếp từ backend.
- Lịch sử episode: tìm kiếm, lọc, sắp xếp, phát lại, dữ liệu khớp và tải video.
- Giao diện tiếng Việt; giữ các thuật ngữ kỹ thuật như RoboTwin, SAPIEN,
  CuRobo, MPlib, FPS, HDF5, J1–J6.

### 3.3. Điều khiển bằng câu lệnh

- Chuẩn hóa tiếng Việt có dấu/không dấu và tiếng Anh.
- Ánh xạ câu lệnh sang một trong 50 tác vụ và cấu hình tay phù hợp.
- Trả về task/config/arm và lý do khớp để giao diện hiển thị.
- Hành vi do expert của tác vụ quyết định; lớp câu lệnh không tạo chuyển động
  mới.

### 3.4. Mô hình và policy

- Baseline sử dụng Scripted Expert của RoboTwin.
- Repository giữ scaffold chuyển đổi dữ liệu và huấn luyện policy kế thừa từ
  RoboTwin để phục vụ các giai đoạn tiếp theo.
- Việc huấn luyện và tích hợp policy/VLA được trình bày trong mục 8.

### 3.5. Kiểm thử

- Bộ test simulation core trong `webui/tests/`.
- Kiểm tra ánh xạ câu lệnh, trạng thái job, video, HDF5, instruction, dữ liệu
  khớp và episode API.
- Report được sinh tự động sau mỗi lần chạy.

## 4. Kịch bản trình diễn

Bốn kịch bản đại diện cho các nhóm tác vụ chính:

| Kịch bản | Câu lệnh | Tác vụ | Tay | Quan sát |
| --- | --- | --- | --- | --- |
| Gắp lọ thuốc lên tấm lót | `gắp lọ thuốc đặt lên tấm lót` | `move_pillbottle_pad` | một tay | Camera chính và cổ tay; video, HDF5, instruction |
| Đặt vật A sang phải vật B | `chuyển vật sang bên phải` | `place_a2b_right` | một tay | Kiểm tra điều kiện không gian |
| Mở lò vi sóng | `mở lò vi sóng` | `open_microwave` | một tay | Vật thể có khớp/articulation |
| Gắp hai chai | `nhặt hai chai` | `pick_dual_bottles` | hai tay | Ba camera: chính, cổ tay trái, cổ tay phải |

Quy trình trình diễn:

1. Khởi động server và mở giao diện tại `http://127.0.0.1:8800/`.
2. Nhập câu lệnh hoặc chọn môi trường; kiểm tra kết quả ánh xạ task/config/tay.
3. Chọn seed, số lượt và thực thi; theo dõi camera, biểu đồ khớp, trạng thái và
   nhật ký.
4. Khi lượt chạy hoàn thành, mở tab **Lịch sử** để phát lại video, xem dữ liệu
   khớp và tải bản ghi.
5. Chạy bộ test core để kiểm tra hồi quy sau thay đổi.

## 5. Cài đặt và chạy nhanh

Hướng dẫn cài đặt đầy đủ tại
[`docs/INSTALLATION.md`](docs/INSTALLATION.md).

Từ thư mục gốc repository, chạy web server:

```bash
cd webui
ROBOTWIN_DATA_DIR=../RoboTwin/data \
ROBOTWIN_REPO=../RoboTwin \
python3 server.py --host 127.0.0.1 --port 8800
```

Mở `http://127.0.0.1:8800/` trên máy chủ hoặc dùng SSH port-forward.

Ghi một episode từ terminal:

```bash
cd webui
ROBOTWIN_DIR=../RoboTwin \
ROBOTWIN_ENV_DIR="${ROBOTWIN_ENV_DIR:-$HOME/.conda/envs/RoboTwin}" \
./record.sh --task move_pillbottle_pad --episodes 1
```

Chạy kiểm thử:

```bash
cd webui
python3 tests/run_sim_tests.py --suite core --resolve-only
python3 tests/run_sim_tests.py --suite core
```

Chi tiết API, camera, telemetry và test:
[`webui/README.md`](webui/README.md).

## 6. Cấu trúc repository

```text
robotwin-studio/
├── README.md                     # Giới thiệu đồ án
├── LICENSE                       # Giấy phép upstream
├── docs/
│   └── INSTALLATION.md           # Cài đặt môi trường
├── RoboTwin/                     # Simulator và tác vụ kế thừa
│   ├── assets/
│   ├── description/
│   ├── envs/
│   ├── task_config/
│   └── script/
└── webui/
    ├── README.md                 # Hướng dẫn RoboTwin Studio
    ├── server.py
    ├── prompt_api.py
    ├── prompt_catalog.py
    ├── prompt_collect.py
    ├── static/
    └── tests/
```

`RoboTwin/` giữ nguyên cấu trúc upstream.

## 7. Kiểm thử và đánh giá

### Tiêu chí đánh giá

- **Ánh xạ câu lệnh:** đúng task/config/tay với câu lệnh Việt và Anh.
- **Hoàn thành tác vụ:** expert lập kế hoạch và kiểm tra thành công trong mô
  phỏng.
- **Tính đầy đủ của dữ liệu:** video, HDF5, instruction, trajectory và dữ liệu
  khớp.
- **Tính tái lập:** seed, randomization và fingerprint dữ liệu.
- **Độ ổn định giao diện:** camera, biểu đồ, trạng thái, log và phát lại.
- **Khả năng mở rộng:** thêm tác vụ, tham số hóa điều kiện không gian và tích
  hợp policy học.

### Bộ kiểm thử core

Bộ test chạy simulation thật qua API trên 4 môi trường ở mục 4, kiểm tra ánh xạ
câu lệnh, trạng thái job, video, HDF5, instruction, dữ liệu khớp và episode API.

Lần chạy ngày 2026-11-30: 8/8 kiểm tra ánh xạ và 4/4 trường hợp core đạt. Đây là
smoke/regression test trên 4 môi trường, không phải benchmark toàn bộ 50 tác vụ.
Report chi tiết được sinh trong `webui/tests/reports/`.

## 8. Hướng phát triển

- Hiểu lệnh có cấu trúc và tham số hóa điều kiện không gian (trái/phải,
  trên/dưới, vị trí tương đối).
- Tích hợp perception từ camera để định vị vật thể và kiểm tra điều kiện.
- Huấn luyện policy/VLA trên dữ liệu RoboTwin đã thu thập, bao gồm SmolVLA;
  đánh giá zero-shot và fine-tune.
- Mở rộng dual-arm sau khi hoàn thiện baseline một tay.
- Bổ sung kiểm tra an toàn trước khi gửi lệnh điều khiển.
- Mở rộng bộ test thành benchmark có success rate, thời gian và độ ổn định.

## 9. Nguồn kế thừa và giấy phép

- [RoboTwin 2.0](https://github.com/RoboTwin-Platform/RoboTwin)
- [Panthera-HT_RoboTwin](https://github.com/HighTorque-Robotics/Panthera-HT_RoboTwin)
- [SAPIEN](https://sapien.ucsd.edu/), [CuRobo](https://github.com/NVlabs/curobo),
  [MPlib](https://github.com/haosulab/MPlib),
  [SmolVLA](https://github.com/huggingface/lerobot)
- Tài liệu policy và task config kế thừa:
  [`RoboTwin/policy/README.md`](RoboTwin/policy/README.md),
  [`RoboTwin/task_config/README.md`](RoboTwin/task_config/README.md)

Bản quyền và giấy phép của RoboTwin 2.0, Panthera-HT_RoboTwin, HighTorque
Robotics và các thư viện upstream được giữ nguyên. Nhóm N07 phát triển lớp
giao diện, ánh xạ câu lệnh, công cụ kiểm thử và tài liệu tiếng Việt.

Xem [`LICENSE`](LICENSE) và tài liệu của từng dự án gốc để biết điều kiện sử
dụng.
