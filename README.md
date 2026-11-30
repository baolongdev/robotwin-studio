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
11. [Phụ lục: Thuật ngữ chuyên ngành](#phụ-lục-thuật-ngữ-chuyên-ngành)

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
- **Phương pháp triển khai:** Hệ thống sử dụng
  [Keyword-based Task Mapping](webui/prompt_catalog.py) để xác định tác vụ từ
  câu lệnh ngôn ngữ tự nhiên, kết hợp
  [Scripted Expert Policy](https://proceedings.mlr.press/v306/chen26j.html) của
  RoboTwin 2.0 và các thư viện
  [Motion Planning](https://research.nvidia.com/index.php/publication/2023-05_curobo-parallelized-collision-free-robot-motion-generation)
  gồm [CuRobo](https://github.com/NVlabs/curobo) và
  [MPlib](https://github.com/haosulab/MPlib) để lập kế hoạch và thực thi
  chuyển động trong môi trường mô phỏng
  [SAPIEN](https://sapien-sim.github.io/docs/).
- Các thành phần nhận thức thị giác học, Vision-Language-Action (VLA) và
  Fine-tuning mô hình học máy thuộc định hướng nghiên cứu của đồ án.

## 2. Kiến trúc hệ thống

### 2.1. Kiến trúc triển khai

```mermaid
flowchart LR
    A["Câu lệnh ngôn ngữ tự nhiên"] --> B["Keyword-based<br/>Task Mapping"]
    B --> C["Danh mục tác vụ"]
    C --> D["Scripted Expert<br/>Policy"]
    D --> E["Motion Planning<br/>CuRobo / MPlib / TOPP"]
    E --> F["SAPIEN<br/>Physics Simulation"]
    F --> G["Camera"]
    F --> H["HDF5 &<br/>Joint Telemetry"]
    G --> I["RoboTwin Studio"]
    H --> I
    I --> J["Video &<br/>Episode History"]
```

Câu lệnh ngôn ngữ tự nhiên được chuẩn hóa và ánh xạ tới một tác vụ trong danh
mục được hỗ trợ cùng cấu hình tay tương ứng. Scripted Expert Policy của tác vụ
xác định trình tự thao tác; Motion Planning dùng CuRobo/MPlib/TOPP để tính
chuyển động; SAPIEN thực thi Physics Simulation và sinh dữ liệu camera, HDF5,
quỹ đạo cùng Joint Telemetry. RoboTwin Studio tiếp nhận dữ liệu để giám sát
trực tiếp, tái hiện quá trình thực nghiệm và lưu trữ Episode History.

#### Cơ sở phương pháp

| Thành phần | Phương pháp | Vai trò | Trạng thái |
| --- | --- | --- | --- |
| Xử lý ngôn ngữ | [Keyword-based Task Mapping](webui/prompt_catalog.py) | Xác định tác vụ và cấu hình robot từ câu lệnh | Đã triển khai |
| Điều phối tác vụ | [Scripted Expert Policy](https://proceedings.mlr.press/v306/chen26j.html) | Xác định trình tự các thao tác | Đã triển khai |
| Lập kế hoạch chuyển động | [CuRobo](https://github.com/NVlabs/curobo), [MPlib](https://github.com/haosulab/MPlib) | Tính chuyển động và Collision Checking | Đã triển khai |
| Tham số hóa quỹ đạo | [TOPP-RA](https://doi.org/10.1109/TRO.2018.2819195) | Time-optimal Path Parameterization theo ràng buộc chuyển động | Đã triển khai |
| Mô phỏng | [SAPIEN](https://sapien-sim.github.io/docs/) | Physics Simulation và tương tác vật lý | Đã triển khai |
| Đa dạng hóa dữ liệu | [Domain Randomization](https://proceedings.mlr.press/v306/chen26j.html) | Thay đổi điều kiện môi trường thực nghiệm | Đã triển khai |
| Giám sát | [Joint Telemetry](webui/README.md) | Theo dõi trạng thái khớp và Gripper | Đã triển khai |
| Thu thập dữ liệu | [Expert Demonstration](https://github.com/RoboTwin-Platform/RoboTwin) | Cung cấp dữ liệu phục vụ Robot Learning | Đã triển khai |
| Hướng phát triển | [SmolVLA](https://arxiv.org/abs/2506.01844) | Dự đoán Action Chunk từ hình ảnh, ngôn ngữ và trạng thái robot | Định hướng |

### 2.2. Kiến trúc điều khiển phân tầng đề xuất

```mermaid
flowchart LR
    A["Language + Vision"] --> B["Instruction Understanding<br/>& Object Grounding"]
    B --> C["Structured Task Command"]
    C --> D["Task Planning<br/>FK / IK & Motion Planning"]
    D --> E["Safety Constraint<br/>Checking"]
    E --> F["Robot Control"]
    F --> G["Feedback &<br/>Evaluation"]
```

Kiến trúc đề xuất phân tách quá trình nhận thức, lập kế hoạch và thực thi thành
các tầng chức năng. Tầng nhận thức cung cấp biểu diễn tác vụ và thông tin vật
thể; tầng Task Planning xác định trình tự tác vụ; tầng Motion Planning dùng
[Forward Kinematics (FK) / Inverse Kinematics (IK)](https://www.cambridge.org/core/books/abs/modern-robotics/motion-planning/C0EECD7C0AE3BC6764214FBA87B8E601)
để xác định chuyển động thỏa mãn ràng buộc động học và Safety Constraint
Checking; tầng thực thi điều khiển
robot và cung cấp phản hồi cho Closed-loop Control.

Phiên bản hiện tại hiện thực Keyword-based Task Mapping, Scripted Expert Policy
và Motion Planning. Các tầng perception học, Safety Constraint Checking dựa trên
nhận thức và Recovery là nội dung nghiên cứu tiếp theo.

## 3. Các thành phần chức năng

### 3.1. Nền tảng mô phỏng và thu thập dữ liệu

| Công nghệ | Vai trò |
| --- | --- |
| Panthera-HT | Mô hình cánh tay robot 6-DoF |
| RoboTwin 2.0 | Môi trường mô phỏng, Expert Demonstration và Domain Randomization |
| SAPIEN | Physics Simulation và tương tác vật lý |
| CuRobo | Motion Planning và Collision Checking |
| MPlib | Motion Planning trong không gian cấu hình |
| TOPP | Time-optimal Path Parameterization (TOPP-RA) |
| Python | Điều phối, xử lý dữ liệu và huấn luyện policy |
| HTML, CSS, JavaScript | Giao diện điều khiển và giám sát |
| HDF5, JSON, MP4 | Lưu trữ Episode, dữ liệu và video |

Nền tảng hỗ trợ Panthera 6-DoF một tay và hai tay; cấu hình một tay là phạm vi
nghiên cứu chính. Danh mục 50 tác vụ RoboTwin được kế thừa, trong đó 32 tác vụ
có cấu hình một tay theo tài liệu `RoboTwin/task_config/README.md`. Collector
sinh HDF5, video camera, instruction, quỹ đạo và Joint Telemetry; đồng thời hỗ
trợ Domain Randomization, tìm kiếm seed và fingerprint dữ liệu. Dữ liệu Expert
Demonstration được dùng cho nghiên cứu Robot Learning.

### 3.2. Giao diện điều khiển và giám sát

- Năm tab cố định: **Tác vụ**, **Cấu hình**, **Trạng thái**, **Nhật ký**,
  **Lịch sử**.
- Camera trực tiếp và tái hiện cho camera chính và camera cổ tay; cấu hình hai
  tay hiển thị đủ hai camera cổ tay.
- Biểu đồ J1–J6 và Gripper; dữ liệu Joint Telemetry, tooltip, bảng dữ liệu và
  xuất CSV.
- Thiết lập môi trường, cấu hình robot, seed, Domain Randomization và số
  Episode.
- Trạng thái, tiến độ, nhật ký và lỗi được cập nhật trực tiếp từ backend.
- Episode History: tìm kiếm, lọc, sắp xếp, tái hiện video, Joint Telemetry và
  tải bản ghi.
- Giao diện tiếng Việt; giữ các thuật ngữ kỹ thuật như RoboTwin, SAPIEN,
  CuRobo, MPlib, FPS, HDF5, J1–J6.

### 3.3. Keyword-based Task Mapping

- Chuẩn hóa tiếng Việt có dấu/không dấu và tiếng Anh.
- Ánh xạ câu lệnh tới một trong 50 tác vụ và cấu hình tay phù hợp.
- Trả về task/config/arm và căn cứ khớp để giao diện hiển thị.
- Hành vi do Scripted Expert Policy quyết định; lớp điều phối không tạo chuyển
  động mới.

### 3.4. Mô hình và chính sách điều khiển

- Baseline sử dụng Scripted Expert Policy của RoboTwin.
- Repository giữ scaffold chuyển đổi dữ liệu và huấn luyện policy kế thừa từ
  RoboTwin để phục vụ các giai đoạn tiếp theo.
- Việc huấn luyện, Fine-tuning và tích hợp Vision-Language-Action (VLA) được
  trình bày trong mục 8.

### 3.5. Kiểm thử tự động

- Bộ kiểm thử mô phỏng core trong `webui/tests/`.
- Xác minh Task Mapping Accuracy, trạng thái Episode, video, HDF5, instruction,
  Joint Telemetry và API Episode.
- Báo cáo được sinh tự động sau mỗi lần chạy.

## 4. Kịch bản thực nghiệm

Bốn kịch bản đại diện cho các nhóm tác vụ trong danh mục được hỗ trợ:

| Kịch bản | Câu lệnh | Tác vụ | Cấu hình tay | Dữ liệu quan sát |
| --- | --- | --- | --- | --- |
| Gắp lọ thuốc lên tấm lót | `gắp lọ thuốc đặt lên tấm lót` | `move_pillbottle_pad` | một tay | Camera, video, HDF5, instruction, Joint Telemetry |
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
2. Nhập câu lệnh hoặc chọn tác vụ; xác minh kết quả Keyword-based Task Mapping
   (task/config/arm).
3. Thiết lập seed, số Episode và thực thi; giám sát camera, Joint Telemetry,
   trạng thái và nhật ký.
4. Khi Episode kết thúc, tái hiện quá trình thực nghiệm trong Episode History;
   kiểm tra video, Joint Telemetry và tệp bản ghi.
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

Thu thập một Episode từ terminal:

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

Chi tiết API, camera, Joint Telemetry và kiểm thử:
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

- `RoboTwin/`: simulator, cấu hình tác vụ, Scripted Expert Policy và tài nguyên
  mô phỏng kế thừa; giữ nguyên cấu trúc upstream.
- `webui/`: backend Python, giao diện web và bộ kiểm thử của RoboTwin Studio.
- `docs/`: hướng dẫn thiết lập môi trường và tư liệu minh họa.

## 7. Phương pháp kiểm thử và đánh giá

### 7.1. Khung đánh giá đề xuất

| Nhóm đánh giá | Chỉ tiêu thực nghiệm |
| --- | --- |
| Xử lý ngôn ngữ | Task Mapping Accuracy (độ chính xác ánh xạ câu lệnh) |
| Nhận thức thị giác | Object Localization Error (sai số định vị vật thể) |
| Động học robot | End-effector Pose Error (sai số tư thế End-effector) |
| Lập kế hoạch | Planning Success Rate (tỷ lệ lập kế hoạch thành công) |
| Thao tác vật thể | Grasp Success Rate (tỷ lệ gắp thành công) |
| Thực thi tác vụ | Task Success Rate (tỷ lệ hoàn thành tác vụ) |
| Hiệu năng hệ thống | Execution Time (thời gian thực thi) |
| An toàn | Safety Constraint Violation Rate (tỷ lệ vi phạm ràng buộc an toàn) |
| Khả năng phục hồi | Recovery Rate (tỷ lệ phục hồi sau lỗi) |

Các phép đo cần được thực hiện trên những kịch bản có cấu hình và seed được
ghi nhận nhằm bảo đảm khả năng tái lập của thực nghiệm.

### 7.2. Kiểm thử đã triển khai

Bộ kiểm thử core chạy mô phỏng thật qua API trên 4 môi trường ở mục 4 và xác
minh các chỉ số có thể đo trực tiếp trong phiên bản hiện tại:

| Nhóm chỉ số | Nội dung xác minh |
| --- | --- |
| Task Mapping Accuracy | Đúng task, config và cấu hình tay với câu lệnh Việt/Anh |
| Task Success | Episode kết thúc với trạng thái hoàn thành, không có lỗi |
| Data Completeness | Video đủ camera, HDF5, instruction, quỹ đạo và Joint Telemetry |
| Reproducibility | Seed, Domain Randomization và fingerprint dữ liệu |
| API & Episode History | Episode xuất hiện trong API với kết quả thành công và liên kết Joint Telemetry |

Lần chạy ngày 2026-11-30: 8/8 kiểm tra ánh xạ và 4/4 trường hợp core đạt. Đây là
kiểm thử hồi quy trên 4 môi trường, không phải benchmark toàn bộ danh mục 50 tác
vụ. Báo cáo chi tiết được sinh trong `webui/tests/reports/`.

Các chỉ số như Object Localization Error, End-effector Pose Error, Safety
Constraint Violation Rate và Recovery Rate chưa được đo trong phiên bản hiện
tại; đây là nội dung của khung đánh giá đề xuất và sẽ được triển khai khi các
tầng perception, Safety Constraint Checking và Recovery được bổ sung.

## 8. Định hướng nghiên cứu và phát triển

- Xây dựng tầng Task Planning có cấu trúc và tham số hóa các ràng buộc không
  gian (trái/phải, trên/dưới, vị trí tương đối).
- Tích hợp perception từ camera để định vị vật thể (Object Grounding) và xác
  minh điều kiện tác vụ.
- Huấn luyện và đánh giá Vision-Language-Action (VLA) trên dữ liệu Expert
  Demonstration, bao gồm SmolVLA; đánh giá zero-shot và Fine-tuning; dự đoán
  Action Chunk từ hình ảnh, ngôn ngữ và trạng thái robot.
- Mở rộng cấu hình hai tay sau khi hoàn thiện baseline một tay.
- Bổ sung Safety Constraint Checking trước khi gửi lệnh điều khiển.
- Nghiên cứu Sim-to-Real sau khi hoàn thiện mô phỏng và khung đánh giá.
- Mở rộng khung đánh giá thành benchmark với các chỉ số tại mục 7.1.

## 9. Tài liệu tham khảo

### 9.1. Công trình khoa học và giáo trình

- Chen et al. (2026). *RoboTwin 2.0: A Scalable Data Generator and Benchmark
  with Strong Domain Randomization for Robust Bimanual Robotic Manipulation.*
  ICML 2026. [PMLR](https://proceedings.mlr.press/v306/chen26j.html).
- Sundaralingam et al. (2023). *CuRobo: Parallelized Collision-Free Robot
  Motion Generation.* NVIDIA Research.
  [NVIDIA Research](https://research.nvidia.com/index.php/publication/2023-05_curobo-parallelized-collision-free-robot-motion-generation).
- Pham, H., & Pham, Q.-C. (2018). *A New Approach to Time-Optimal Path
  Parameterization Based on Reachability Analysis.* IEEE Transactions on
  Robotics. [DOI](https://doi.org/10.1109/TRO.2018.2819195).
- Shukor et al. (2025). *SmolVLA: A Vision-Language-Action Model for Affordable
  and Efficient Robotics.* [arXiv:2506.01844](https://arxiv.org/abs/2506.01844).
- Lynch, K. M., & Park, F. C. *Modern Robotics: Mechanics, Planning, and
  Control.* Cambridge University Press.
  [Motion Planning chapter](https://www.cambridge.org/core/books/abs/modern-robotics/motion-planning/C0EECD7C0AE3BC6764214FBA87B8E601).

### 9.2. Mã nguồn, tài liệu kỹ thuật và dữ liệu

- Mã nguồn triển khai Keyword-based Task Mapping:
  [`webui/prompt_catalog.py`](webui/prompt_catalog.py).
- [RoboTwin 2.0 repository](https://github.com/RoboTwin-Platform/RoboTwin) —
  simulator, Scripted Expert Policy và Domain Randomization.
- [Panthera-HT_RoboTwin repository](https://github.com/HighTorque-Robotics/Panthera-HT_RoboTwin)
  — cấu hình Panthera 6-DoF và danh mục tác vụ.
- [CuRobo repository](https://github.com/NVlabs/curobo) và
  [MPlib 0.2.1 documentation](https://motion-planning-lib.readthedocs.io/v0.2.1/).
- [SAPIEN 3 documentation](https://sapien-sim.github.io/docs/).
- [LeRobotDataset v3.0](https://huggingface.co/docs/lerobot/main/lerobot-dataset-v3)
  — định dạng dữ liệu tham khảo cho Robot Learning.
- Quy trình chuyển đổi dữ liệu và huấn luyện policy:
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

## Phụ lục: Thuật ngữ chuyên ngành

| Thuật ngữ | Ý nghĩa |
| --- | --- |
| [Keyword-based Task Mapping](webui/prompt_catalog.py) | Ánh xạ câu lệnh sang tác vụ dựa trên từ khóa |
| [Scripted Expert Policy](https://proceedings.mlr.press/v306/chen26j.html) | Phương thức thực thi dựa trên kịch bản chuyên gia được lập trình sẵn |
| [Motion Planning](https://research.nvidia.com/index.php/publication/2023-05_curobo-parallelized-collision-free-robot-motion-generation) | Lập kế hoạch chuyển động |
| Task Planning | Lập kế hoạch tác vụ |
| [Forward Kinematics (FK)](https://www.cambridge.org/core/books/abs/modern-robotics/motion-planning/C0EECD7C0AE3BC6764214FBA87B8E601) | Động học thuận |
| [Inverse Kinematics (IK)](https://www.cambridge.org/core/books/abs/modern-robotics/motion-planning/C0EECD7C0AE3BC6764214FBA87B8E601) | Động học nghịch |
| End-effector | Cơ cấu chấp hành cuối của robot |
| Gripper | Bộ kẹp |
| [Collision Checking](https://github.com/NVlabs/curobo) | Kiểm tra va chạm |
| [Trajectory Optimization](https://doi.org/10.1109/TRO.2018.2819195) | Tối ưu hóa quỹ đạo |
| [Joint Telemetry](webui/README.md) | Dữ liệu giám sát trạng thái khớp |
| [Domain Randomization](https://proceedings.mlr.press/v306/chen26j.html) | Thay đổi ngẫu nhiên các điều kiện mô phỏng |
| [Expert Demonstration](https://github.com/RoboTwin-Platform/RoboTwin) | Dữ liệu thao tác từ expert policy |
| Episode | Một lượt thực hiện tác vụ |
| Action Chunk | Chuỗi hành động được mô hình dự đoán |
| Closed-loop Control | Điều khiển vòng kín |
| [Vision-Language-Action (VLA)](https://arxiv.org/abs/2506.01844) | Mô hình tích hợp thị giác, ngôn ngữ và hành động |
| [Fine-tuning](https://arxiv.org/abs/2506.01844) | Tinh chỉnh mô hình đã được huấn luyện |
| Sim-to-Real | Chuyển giao từ mô phỏng sang robot thực |
