<p align="center">
  <strong>ĐẠI HỌC QUỐC GIA THÀNH PHỐ HỒ CHÍ MINH</strong><br>
  <strong>TRƯỜNG ĐẠI HỌC CÔNG NGHỆ THÔNG TIN</strong><br>
  KHOA KỸ THUẬT MÁY TÍNH
</p>

<h1 align="center">RoboTwin Studio</h1>

<p align="center">
  <strong>Thiết kế hệ thống điều khiển phân tầng đa phương thức cho cánh tay robot 6 bậc tự do dựa trên thị giác và ngôn ngữ</strong><br>
  <em>Hierarchical Vision-Language Control for a 6-DoF Robotic Manipulator</em>
</p>

<p align="center">
  CE201.R11 · Đồ án 1 · Nhóm N07<br>
  Học kỳ I — Năm học 2026–2027
</p>

<p align="center">
  <img alt="Python" src="https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white">
  <img alt="RoboTwin 2.0" src="https://img.shields.io/badge/RoboTwin-2.0-0F766E?style=flat-square">
  <img alt="SAPIEN" src="https://img.shields.io/badge/SAPIEN-3.0-2563EB?style=flat-square">
  <img alt="CuRobo" src="https://img.shields.io/badge/CuRobo-0.7.8-76B900?style=flat-square">
  <img alt="Panthera-HT" src="https://img.shields.io/badge/Panthera--HT-6--DoF-7C3AED?style=flat-square">
  <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black">
</p>

## Thông tin đồ án

| Nội dung | Thông tin |
| --- | --- |
| Trường | Trường Đại học Công nghệ Thông tin – ĐHQG-HCM |
| Khoa | Kỹ thuật Máy tính |
| Học phần | Đồ án 1 |
| Mã lớp | CE201.R11 |
| Mã nhóm | N07 |
| Giảng viên hướng dẫn | ThS. Nguyễn Duy Xuân Bách |
| Học kỳ | Học kỳ I |
| Năm học | 2026–2027 |

## Thành viên thực hiện

| STT | Họ và tên | Mã số sinh viên |
| --- | --- | --- |
| 01 | Lê Bảo Long | 24520998 |
| 02 | Phạm Duy Hưng | 24520619 |

RoboTwin Studio là hệ thống mô phỏng và giám sát quá trình điều khiển cánh tay
robot Panthera-HT sáu bậc tự do, phục vụ nghiên cứu các phương pháp điều khiển
robot dựa trên ngôn ngữ và thị giác.

Hệ thống được phát triển trên nền tảng
[RoboTwin 2.0](https://github.com/RoboTwin-Platform/RoboTwin) và
[Panthera-HT_RoboTwin](https://github.com/HighTorque-Robotics/Panthera-HT_RoboTwin),
tập trung vào điều phối tác vụ từ câu lệnh tự nhiên, tích hợp giao diện giám
sát, thu thập dữ liệu thực nghiệm và tự động hóa quy trình kiểm thử.

<p align="center">
  <img src="docs/assets/demo-poster.png" alt="Mô phỏng Panthera-HT 6-DoF trong RoboTwin Studio" width="720">
</p>

<p align="center">
  <em>Mô phỏng Panthera-HT 6-DoF trên nền tảng RoboTwin 2.0 và SAPIEN 3.</em>
</p>

## Mục lục

1. [Mục tiêu và phạm vi nghiên cứu](#1-mục-tiêu-và-phạm-vi-nghiên-cứu)
2. [Kiến trúc hệ thống](#2-kiến-trúc-hệ-thống)
3. [Các thành phần chức năng](#3-các-thành-phần-chức-năng)
4. [Kịch bản thực nghiệm](#4-kịch-bản-thực-nghiệm)
5. [Thiết lập và vận hành hệ thống](#5-thiết-lập-và-vận-hành-hệ-thống)
6. [Tổ chức mã nguồn](#6-tổ-chức-mã-nguồn)
7. [Phương pháp kiểm thử và đánh giá](#7-phương-pháp-kiểm-thử-và-đánh-giá)
8. [Định hướng nghiên cứu và phát triển](#8-định-hướng-nghiên-cứu-và-phát-triển)
9. [Tài liệu tham khảo](#9-tài-liệu-tham-khảo)
10. [Bản quyền và giấy phép phần mềm](#10-bản-quyền-và-giấy-phép-phần-mềm)

## 1. Mục tiêu và phạm vi nghiên cứu

### 1.1. Mục tiêu

- Xây dựng pipeline điều phối tác vụ từ câu lệnh ngôn ngữ tự nhiên tới lập kế
  hoạch chuyển động, mô phỏng và thu thập dữ liệu thực nghiệm.
- Cung cấp giao diện giám sát, tái hiện quá trình thực nghiệm và kiểm thử tái
  lập được.
- Tạo nền tảng dữ liệu cho nghiên cứu điều khiển phân tầng thị giác–ngôn ngữ.
- Đánh giá dựa trên độ chính xác ánh xạ câu lệnh, mức độ hoàn thành tác vụ,
  tính đầy đủ của dữ liệu, độ ổn định của giao diện và khả năng tái lập theo
  seed.

### 1.2. Phạm vi

- **Một cánh tay Panthera 6-DoF** là phạm vi nghiên cứu chính của Đồ án 1.
- Cấu hình hai tay được kế thừa và hỗ trợ như khả năng mở rộng của nền tảng.
- Danh mục 50 tác vụ RoboTwin là bộ tác vụ kế thừa; nhóm tập trung vào lớp giao
  diện, điều phối câu lệnh, kiểm thử và tài liệu.
- Phương pháp đã triển khai: ánh xạ câu lệnh theo từ khóa, chính sách chuyên
  gia theo kịch bản của RoboTwin và CuRobo/MPlib.
- Các thành phần nhận thức thị giác học, chính sách Vision–Language–Action và
  huấn luyện mô hình học máy thuộc định hướng nghiên cứu của đồ án.

## 2. Kiến trúc hệ thống

### 2.1. Kiến trúc triển khai

```mermaid
flowchart LR
    A["Câu lệnh ngôn ngữ tự nhiên"] --> B["Ánh xạ từ khóa"]
    B --> C["Danh mục tác vụ"]
    C --> D["Chính sách chuyên gia<br/>theo kịch bản"]
    D --> E["CuRobo / MPlib / TOPP"]
    E --> F["Mô phỏng SAPIEN"]
    F --> G["Camera"]
    F --> H["HDF5 và dữ liệu khớp"]
    G --> I["RoboTwin Studio"]
    H --> I
    I --> J["Video và lịch sử thực nghiệm"]
```

Câu lệnh ngôn ngữ tự nhiên được chuẩn hóa và ánh xạ tới một tác vụ trong danh
mục được hỗ trợ cùng cấu hình tay tương ứng. Chính sách chuyên gia theo kịch
bản của tác vụ lập kế hoạch chuyển động bằng CuRobo/MPlib/TOPP; SAPIEN thực thi
mô phỏng động lực học và sinh dữ liệu camera, HDF5, quỹ đạo. RoboTwin Studio
tiếp nhận dữ liệu để giám sát trực tiếp, tái hiện quá trình thực nghiệm và lưu
trữ kết quả.

### 2.2. Kiến trúc điều khiển phân tầng đề xuất

```mermaid
flowchart LR
    A["Ngôn ngữ + hình ảnh"] --> B["Hiểu lệnh và định vị vật thể"]
    B --> C["Lệnh tác vụ có cấu trúc"]
    C --> D["FK / IK và lập kế hoạch chuyển động"]
    D --> E["Kiểm tra ràng buộc an toàn"]
    E --> F["Điều khiển robot"]
    F --> G["Phản hồi và đánh giá"]
```

Kiến trúc đề xuất phân tách quá trình nhận thức, lập kế hoạch và thực thi thành
các tầng chức năng. Tầng nhận thức cung cấp biểu diễn tác vụ và thông tin vật
thể; tầng lập kế hoạch xác định chuyển động thỏa mãn các ràng buộc động học và
an toàn; tầng thực thi điều khiển robot và cung cấp phản hồi cho quá trình điều
chỉnh tác vụ.

Phiên bản hiện tại hiện thực tầng điều phối câu lệnh và điều khiển chuyển động.
Các tầng nhận thức thị giác học, kiểm tra ràng buộc an toàn dựa trên nhận thức
và phục hồi sau lỗi là nội dung nghiên cứu tiếp theo.

## 3. Các thành phần chức năng

### 3.1. Nền tảng mô phỏng và thu thập dữ liệu

| Công nghệ | Vai trò |
| --- | --- |
| Panthera-HT | Mô hình cánh tay robot 6 bậc tự do |
| RoboTwin 2.0 | Môi trường mô phỏng và sinh dữ liệu |
| SAPIEN | Mô phỏng động lực học và tương tác vật lý |
| CuRobo | Lập kế hoạch chuyển động |
| MPlib | Lập kế hoạch trong không gian cấu hình |
| TOPP | Tham số hóa quỹ đạo theo thời gian |
| Python | Điều phối và xử lý dữ liệu |
| HTML, CSS, JavaScript | Giao diện điều khiển và giám sát |
| HDF5, JSON, MP4 | Lưu trữ dữ liệu thực nghiệm |

Nền tảng hỗ trợ Panthera 6-DoF một tay và hai tay; cấu hình một tay là phạm vi
nghiên cứu chính. Danh mục 50 tác vụ RoboTwin được kế thừa, trong đó 32 tác vụ
có cấu hình một tay theo tài liệu `RoboTwin/task_config/README.md`. Collector
sinh HDF5, video camera, instruction, quỹ đạo và dữ liệu khớp; đồng thời hỗ trợ
tìm kiếm seed, ngẫu nhiên hóa môi trường và fingerprint dữ liệu.

### 3.2. Giao diện điều khiển và giám sát

- Năm tab cố định: **Tác vụ**, **Cấu hình**, **Trạng thái**, **Nhật ký**,
  **Lịch sử**.
- Camera trực tiếp và tái hiện cho camera chính và camera cổ tay; cấu hình hai
  tay hiển thị đủ hai camera cổ tay.
- Biểu đồ J1–J6 và tín hiệu tay gắp; tooltip, bảng dữ liệu và xuất CSV.
- Thiết lập môi trường, cấu hình robot, seed, ngẫu nhiên hóa và số lượt thực
  hiện.
- Trạng thái, tiến độ, nhật ký và lỗi được cập nhật trực tiếp từ backend.
- Lịch sử thực nghiệm: tìm kiếm, lọc, sắp xếp, tái hiện video, dữ liệu khớp và
  tải bản ghi.
- Giao diện tiếng Việt; giữ các thuật ngữ kỹ thuật như RoboTwin, SAPIEN,
  CuRobo, MPlib, FPS, HDF5, J1–J6.

### 3.3. Điều phối tác vụ từ câu lệnh ngôn ngữ tự nhiên

- Chuẩn hóa tiếng Việt có dấu/không dấu và tiếng Anh.
- Ánh xạ câu lệnh tới một trong 50 tác vụ và cấu hình tay phù hợp.
- Trả về task/config/arm và căn cứ khớp để giao diện hiển thị.
- Hành vi do chính sách chuyên gia theo kịch bản quyết định; lớp điều phối
  không tạo chuyển động mới.

### 3.4. Mô hình và chính sách điều khiển

- Baseline sử dụng chính sách chuyên gia theo kịch bản của RoboTwin.
- Repository giữ scaffold chuyển đổi dữ liệu và huấn luyện chính sách kế thừa
  từ RoboTwin để phục vụ các giai đoạn tiếp theo.
- Việc huấn luyện và tích hợp chính sách Vision–Language–Action được trình bày
  trong mục 8.

### 3.5. Kiểm thử tự động

- Bộ kiểm thử mô phỏng core trong `webui/tests/`.
- Xác minh ánh xạ câu lệnh, trạng thái lượt thực thi, video, HDF5, instruction,
  dữ liệu khớp và API episode.
- Báo cáo được sinh tự động sau mỗi lần chạy.

## 4. Kịch bản thực nghiệm

Bốn kịch bản đại diện cho các nhóm tác vụ trong danh mục được hỗ trợ:

| Kịch bản | Câu lệnh | Tác vụ | Cấu hình tay | Dữ liệu quan sát |
| --- | --- | --- | --- | --- |
| Gắp lọ thuốc lên tấm lót | `gắp lọ thuốc đặt lên tấm lót` | `move_pillbottle_pad` | một tay | Camera chính, camera cổ tay; video, HDF5, instruction |
| Đặt vật A sang phải vật B | `chuyển vật sang bên phải` | `place_a2b_right` | một tay | Kiểm chứng ràng buộc không gian |
| Mở lò vi sóng | `mở lò vi sóng` | `open_microwave` | một tay | Vật thể có khớp (articulation) |
| Gắp hai chai | `nhặt hai chai` | `pick_dual_bottles` | hai tay | Ba camera: chính, cổ tay trái, cổ tay phải |

<p align="center">
  <img src="docs/assets/demo.gif" alt="Video demo mô phỏng RoboTwin Studio" width="720">
</p>

<p align="center">
  <em>Video minh họa được dựng từ các lần chạy mô phỏng của nhóm trên nền tảng RoboTwin 2.0 / Panthera-HT_RoboTwin; không phải số liệu đánh giá.</em><br>
  <a href="docs/assets/demo.mp4">Video đầy đủ (MP4, 21 giây)</a>
</p>

Quy trình thực nghiệm:

1. Thiết lập môi trường và khởi động hệ thống.
2. Nhập câu lệnh hoặc chọn tác vụ; xác minh ánh xạ task/config/cấu hình tay.
3. Thiết lập seed, số lượt và thực thi; giám sát camera, dữ liệu khớp, trạng
   thái và nhật ký.
4. Khi lượt thực thi kết thúc, tái hiện quá trình thực nghiệm trong tab
   **Lịch sử**; kiểm tra video, dữ liệu khớp và tệp bản ghi.
5. Thực thi bộ kiểm thử hồi quy để xác minh tính ổn định sau thay đổi.

## 5. Thiết lập và vận hành hệ thống

Quy trình thiết lập môi trường chi tiết tại
[`docs/INSTALLATION.md`](docs/INSTALLATION.md).

Từ thư mục gốc repository, khởi động web server:

```bash
cd webui
ROBOTWIN_DATA_DIR=../RoboTwin/data \
ROBOTWIN_REPO=../RoboTwin \
python3 server.py --host 127.0.0.1 --port 8800
```

Mở `http://127.0.0.1:8800/` trên máy chủ hoặc qua SSH port-forward.

Thu thập một episode từ terminal:

```bash
cd webui
ROBOTWIN_DIR=../RoboTwin \
ROBOTWIN_ENV_DIR="${ROBOTWIN_ENV_DIR:-$HOME/.conda/envs/RoboTwin}" \
./record.sh --task move_pillbottle_pad --episodes 1
```

Thực thi bộ kiểm thử:

```bash
cd webui
python3 tests/run_sim_tests.py --suite core --resolve-only
python3 tests/run_sim_tests.py --suite core
```

Chi tiết API, camera, telemetry và kiểm thử:
[`webui/README.md`](webui/README.md).

## 6. Tổ chức mã nguồn

```text
robotwin-studio/
├── README.md                     # Tổng quan và kiến trúc nghiên cứu
├── LICENSE                       # Giấy phép phần mềm
├── docs/
│   ├── INSTALLATION.md           # Thiết lập môi trường
│   └── assets/                   # Video và ảnh minh họa
├── RoboTwin/                     # Simulator và danh mục tác vụ kế thừa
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

- `RoboTwin/`: simulator, cấu hình tác vụ, chính sách chuyên gia và tài nguyên
  mô phỏng kế thừa; giữ nguyên cấu trúc upstream.
- `webui/`: backend Python, giao diện web và bộ kiểm thử của RoboTwin Studio.
- `docs/`: hướng dẫn thiết lập môi trường và tư liệu minh họa.

## 7. Phương pháp kiểm thử và đánh giá

### 7.1. Khung đánh giá đề xuất

| Nhóm đánh giá | Chỉ tiêu thực nghiệm |
| --- | --- |
| Xử lý ngôn ngữ | Độ chính xác ánh xạ câu lệnh |
| Nhận thức thị giác | Sai số định vị vật thể |
| Động học robot | Sai số tư thế đầu công tác |
| Lập kế hoạch | Tỷ lệ lập kế hoạch thành công |
| Thao tác vật thể | Tỷ lệ gắp thành công |
| Thực thi tác vụ | Tỷ lệ hoàn thành tác vụ |
| Hiệu năng hệ thống | Thời gian thực thi |
| An toàn | Tỷ lệ vi phạm ràng buộc |
| Khả năng phục hồi | Tỷ lệ phục hồi sau lỗi |

Các phép đo cần được thực hiện trên những kịch bản có cấu hình và seed được
ghi nhận nhằm bảo đảm khả năng tái lập của thực nghiệm.

### 7.2. Kiểm thử đã triển khai

Bộ kiểm thử core chạy mô phỏng thật qua API trên 4 môi trường ở mục 4 và xác
minh các chỉ số có thể đo trực tiếp trong phiên bản hiện tại:

| Nhóm chỉ số | Nội dung xác minh |
| --- | --- |
| Ánh xạ câu lệnh | Đúng task, config và cấu hình tay với câu lệnh Việt/Anh |
| Hoàn thành tác vụ | Lượt thực thi kết thúc với trạng thái hoàn thành, không có lỗi |
| Tính đầy đủ của dữ liệu | Video đủ camera, HDF5, instruction, quỹ đạo và dữ liệu khớp |
| Khả năng tái lập | Seed, ngẫu nhiên hóa và fingerprint dữ liệu |
| API và lịch sử | Episode xuất hiện trong API với kết quả thành công và liên kết dữ liệu khớp |

Lần chạy ngày 2026-11-30: 8/8 kiểm tra ánh xạ và 4/4 trường hợp core đạt. Đây là
kiểm thử hồi quy trên 4 môi trường, không phải benchmark toàn bộ danh mục 50 tác
vụ. Báo cáo chi tiết được sinh trong `webui/tests/reports/`.

Các chỉ số như sai số định vị vật thể, sai số tư thế đầu công tác, tỷ lệ vi
phạm ràng buộc an toàn và tỷ lệ phục hồi sau lỗi chưa được đo trong phiên bản
hiện tại; đây là nội dung của khung đánh giá đề xuất và sẽ được triển khai khi
các tầng nhận thức, an toàn và phục hồi được bổ sung.

## 8. Định hướng nghiên cứu và phát triển

- Xây dựng tầng hiểu lệnh có cấu trúc và tham số hóa các ràng buộc không gian
  (trái/phải, trên/dưới, vị trí tương đối).
- Tích hợp nhận thức thị giác để định vị vật thể và xác minh điều kiện tác vụ.
- Huấn luyện và đánh giá chính sách Vision–Language–Action trên dữ liệu thu
  thập, bao gồm SmolVLA; đánh giá zero-shot và fine-tune.
- Mở rộng cấu hình hai tay sau khi hoàn thiện baseline một tay.
- Bổ sung tầng kiểm tra ràng buộc an toàn trước khi gửi lệnh điều khiển.
- Mở rộng khung đánh giá thành benchmark với các chỉ số tại mục 7.1.

## 9. Tài liệu tham khảo

- [RoboTwin 2.0](https://github.com/RoboTwin-Platform/RoboTwin) — nền tảng mô
  phỏng, sinh dữ liệu và đánh giá thao tác robot.
- [Panthera-HT_RoboTwin](https://github.com/HighTorque-Robotics/Panthera-HT_RoboTwin)
  — tích hợp cánh tay Panthera 6-DoF và cấu hình tác vụ.
- [SAPIEN](https://sapien.ucsd.edu/) — engine mô phỏng vật lý và tương tác.
- [CuRobo](https://github.com/NVlabs/curobo) — lập kế hoạch chuyển động tối ưu
  trên GPU.
- [MPlib](https://github.com/haosulab/MPlib) — lập kế hoạch chuyển động và xử lý
  va chạm.
- [SmolVLA / LeRobot](https://github.com/huggingface/lerobot) — hướng nghiên
  cứu chính sách Vision–Language–Action.
- Quy trình chuyển đổi dữ liệu và huấn luyện chính sách:
  [`RoboTwin/policy/README.md`](RoboTwin/policy/README.md).
- Cấu hình tác vụ và embodiment:
  [`RoboTwin/task_config/README.md`](RoboTwin/task_config/README.md).

## 10. Bản quyền và giấy phép phần mềm

Bản quyền của RoboTwin 2.0, Panthera-HT_RoboTwin, HighTorque Robotics và các
thư viện upstream thuộc về các tác giả và tổ chức tương ứng. Các thành phần này
được phân phối theo giấy phép gốc đi kèm.

Nhóm N07 phát triển lớp giao diện, điều phối câu lệnh, công cụ kiểm thử và tài
liệu tiếng Việt. Xem [`LICENSE`](LICENSE) và tài liệu của từng dự án gốc để biết
điều kiện sử dụng.
