# RoboTwin Studio — Đồ án 1

**Thiết kế hệ thống điều khiển phân tầng đa phương thức cho cánh tay robot 6 bậc tự do dựa trên thị giác và ngôn ngữ**

CE201.R11 · Nhóm N07 · Học kỳ I, năm học 2026–2027  
Khoa Kỹ thuật Máy tính — Trường Đại học Công nghệ Thông tin

RoboTwin Studio là nguyên mẫu mô phỏng và giám sát thao tác robot Panthera-HT
6-DoF, phục vụ nghiên cứu kiến trúc điều khiển phân tầng trong Đồ án 1.

Dự án kế thừa [RoboTwin 2.0](https://github.com/RoboTwin-Platform/RoboTwin) và
[Panthera-HT_RoboTwin](https://github.com/HighTorque-Robotics/Panthera-HT_RoboTwin),
bổ sung giao diện web, điều phối tác vụ từ câu lệnh, theo dõi camera và trạng
thái khớp, lưu bản ghi và công cụ kiểm thử.

> **Trạng thái hiện tại:** baseline dùng ánh xạ câu lệnh theo từ khóa, Scripted
> Expert của RoboTwin và CuRobo/MPlib. Chưa có VLA end-to-end, chưa dùng camera
> trong một learned policy và chưa có checkpoint Panthera được huấn luyện.

## 1. Tổng quan đề tài

Mục tiêu của Đồ án 1 là xây dựng nền tảng để nghiên cứu kiến trúc điều khiển
phân tầng, trong đó ngôn ngữ và thị giác đóng vai trò đầu vào, còn việc lập kế
hoạch và điều khiển robot được tổ chức thành các tầng có kiểm tra an toàn.

Trong giai đoạn hiện tại, nhóm ưu tiên hoàn thiện một **baseline chạy được thật**
trong mô phỏng:

- chọn tác vụ từ câu lệnh tiếng Việt hoặc tiếng Anh;
- chạy expert scripted của RoboTwin bằng CuRobo/MPlib trên SAPIEN;
- quan sát camera và dữ liệu khớp theo thời gian thực;
- lưu video, HDF5, instruction và dữ liệu khớp để phục vụ đánh giá và huấn luyện
  policy ở giai đoạn sau.

## 2. Mục tiêu và phạm vi

### Mục tiêu

- Chuẩn hóa pipeline từ câu lệnh → tác vụ → lập kế hoạch → mô phỏng → dữ liệu.
- Cung cấp giao diện quan sát và kiểm thử tái lập được cho các thực nghiệm.
- Tạo nền tảng dữ liệu và đánh giá cho hướng điều khiển phân tầng thị giác–ngôn ngữ.
- Đo được các tiêu chí: ánh xạ đúng tác vụ, hoàn thành tác vụ, tính đầy đủ của
  dữ liệu, độ ổn định của giao diện và khả năng tái lập theo seed.

### Phạm vi hiện tại

- **Một cánh tay Panthera 6-DoF** là phạm vi chính của Đồ án 1.
- Cấu hình hai tay được kế thừa và dùng như khả năng mở rộng của nền tảng, không
  phải trọng tâm đánh giá của giai đoạn này.
- 50 tác vụ RoboTwin có sẵn là **bộ tác vụ kế thừa**, không phải do nhóm tự phát
  triển toàn bộ. Nhóm tập trung vào lớp giao diện, ánh xạ câu lệnh, kiểm thử và
  tài liệu.
- Chưa huấn luyện VLA, chưa tích hợp SmolVLA và chưa dùng camera làm đầu vào
  cho một policy học.

## 3. Kiến trúc hệ thống hiện tại

```mermaid
flowchart LR
    A["Câu lệnh Việt / Anh"] --> B["Ánh xạ từ khóa<br/>prompt_catalog.py"]
    B --> C["Tác vụ RoboTwin<br/>50 tác vụ có sẵn"]
    C --> D["Scripted Expert<br/>play_once()"]
    D --> E["CuRobo / MPlib / TOPP<br/>lập kế hoạch chuyển động"]
    E --> F["Mô phỏng SAPIEN 3<br/>vật lý và va chạm"]
    F --> G["Camera<br/>chính / cổ tay trái / phải"]
    F --> H["Dữ liệu khớp<br/>và HDF5"]
    G --> I["RoboTwin Studio WebUI"]
    H --> I
    I --> J["Bản ghi MP4<br/>và episode history"]
```

**Đã triển khai:** ánh xạ câu lệnh, chạy expert scripted, camera live/replay,
biểu đồ khớp, trạng thái, nhật ký, lịch sử episode và bộ test core.

**Chưa triển khai:** hiểu ngôn ngữ tự do, nhận diện/định vị vật thể bằng thị
giác học, kiểm tra an toàn dựa trên perception và phản hồi từ policy học.

## 4. Kiến trúc mục tiêu theo Proposal v47

```mermaid
flowchart LR
    A["Ngôn ngữ + hình ảnh"] --> B["Hiểu lệnh và<br/>định vị vật thể"]
    B --> C["Lệnh tác vụ<br/>có cấu trúc"]
    C --> D["FK / IK và<br/>Motion Planning"]
    D --> E["Kiểm tra an toàn"]
    E --> F["Điều khiển robot"]
    F --> G["Phản hồi và<br/>đánh giá"]
```

Đây là **định hướng nghiên cứu**, không phải mô tả trạng thái đã hoàn thành.
Khoảng cách giữa hai sơ đồ chính là phần cần phát triển trong các giai đoạn tiếp
theo của Đồ án.

## 5. Chức năng đã triển khai

### 5.1. Nền tảng mô phỏng kế thừa

- RoboTwin 2.0 với SAPIEN 3, CuRobo, MPlib và TOPP.
- Panthera 6-DoF một tay và hai tay; cấu hình một tay là phạm vi chính.
- 50 tác vụ RoboTwin có sẵn; 32 tác vụ có cấu hình một tay theo tài liệu
  `RoboTwin/task_config/README.md`.
- Sinh HDF5, video camera, instruction, trajectory và dữ liệu khớp.
- Fingerprint dữ liệu và seed search của collector upstream.

### 5.2. RoboTwin Studio WebUI

- Năm tab cố định: **Tác vụ**, **Cấu hình**, **Trạng thái**, **Nhật ký**,
  **Lịch sử**.
- Camera live/replay cho camera chính và cổ tay; chế độ hai tay hiển thị đủ hai
  camera cổ tay.
- Biểu đồ J1–J6 và tay gắp; tooltip, bảng dữ liệu và xuất CSV.
- Chọn môi trường, cấu hình robot một tay/hai tay, seed, randomization và số lượt.
- Trạng thái, tiến độ, log và lỗi lấy trực tiếp từ backend.
- Lịch sử episode: tìm kiếm, lọc, sắp xếp, phát lại, dữ liệu khớp và tải video.
- Giao diện tiếng Việt, giữ các thuật ngữ kỹ thuật như RoboTwin, SAPIEN,
  CuRobo, MPlib, SmolVLA, FPS, HDF5, J1–J6.

### 5.3. Lớp điều phối câu lệnh

- Chuẩn hóa tiếng Việt có dấu/không dấu và tiếng Anh.
- Ánh xạ câu lệnh sang một trong 50 tác vụ và cấu hình tay phù hợp.
- Trả về task/config/arm và lý do khớp để giao diện hiển thị.
- Không tạo hành vi mới ngoài expert có sẵn; không phải suy luận VLA.

### 5.4. Checkpoint và mô hình

- Không có checkpoint VLA/Panthera được huấn luyện trong repository.
- Baseline hiện tại là **Scripted Expert**, không phải mô hình học.
- SmolVLA chưa được cấu hình để suy luận trong Studio.
- Repository có scaffold chuyển đổi dữ liệu và huấn luyện policy kế thừa từ
  RoboTwin; đây là hướng phát triển, không phải kết quả đã hoàn thành.

### 5.5. Kiểm thử

- Bộ test simulation core trong `webui/tests/`.
- Kiểm tra ánh xạ câu lệnh, trạng thái job, video, HDF5, instruction, dữ liệu khớp
  và episode API.
- Báo cáo được sinh tự động; không tuyên bố tỷ lệ thành công tổng quát.

## 6. Các môi trường thực nghiệm

Bộ **core** hiện tại gồm 4 môi trường đại diện:

| Môi trường | Tác vụ | Tay | Vai trò trong bộ test |
| --- | --- | --- | --- |
| Gắp lọ thuốc lên tấm lót | `move_pillbottle_pad` | một tay | Baseline pick-and-place |
| Đặt vật A sang phải vật B | `place_a2b_right` | một tay | Kiểm tra điều kiện không gian |
| Mở lò vi sóng | `open_microwave` | một tay | Vật thể có khớp/articulation |
| Gắp hai chai | `pick_dual_bottles` | hai tay | Mở rộng hai tay và 3 camera |

Các môi trường khác trong 50 tác vụ vẫn có thể chạy nếu cấu hình và asset tương
ứng tồn tại, nhưng chưa nằm trong bộ regression core. Kết quả smoke của upstream
không được dùng thay cho đánh giá của nhóm.

## 7. Hướng dẫn chạy nhanh

Cài đặt môi trường đầy đủ được tách riêng tại
[`docs/INSTALLATION.md`](docs/INSTALLATION.md).

Từ thư mục gốc repository, chạy web server:

```bash
cd webui
ROBOTWIN_DATA_DIR=../RoboTwin/data \
ROBOTWIN_REPO=../RoboTwin \
python3 server.py --host 127.0.0.1 --port 8800
```

Mở `http://127.0.0.1:8800/` trên máy chủ hoặc dùng SSH port-forward. Không cần
nhập IP nội bộ vào tài liệu.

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

Chi tiết API, camera, telemetry và test: [`webui/README.md`](webui/README.md).

## 8. Cấu trúc repository

```text
robotwin-studio/
├── README.md                     # Tổng quan Đồ án 1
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

`RoboTwin/` giữ nguyên cấu trúc upstream; tài liệu upstream không bị dịch hoặc
chỉnh sửa hàng loạt.

## 9. Kiểm thử và đánh giá

### Tiêu chí đánh giá của Đồ án 1

- **Ánh xạ câu lệnh:** đúng task/config/tay với câu lệnh Việt và Anh.
- **Hoàn thành tác vụ:** expert lập kế hoạch và kiểm tra thành công trong mô phỏng.
- **Tính đầy đủ của dữ liệu:** video, HDF5, instruction, trajectory và dữ liệu khớp.
- **Tính tái lập:** seed, randomization và fingerprint dữ liệu.
- **Độ ổn định giao diện:** camera, biểu đồ, trạng thái, log và phát lại.
- **Khả năng mở rộng:** thêm tác vụ, tham số hóa điều kiện không gian và tích hợp
  policy học.

### Trạng thái kiểm thử

Bộ test core là **smoke/regression** trên 4 môi trường, không phải benchmark
thành công trên toàn bộ 50 tác vụ. Report chi tiết được sinh trong
`webui/tests/reports/` sau mỗi lần chạy.

Lần chạy ngày 2026-11-30: 8/8 kiểm tra ánh xạ và 4/4 trường hợp core đạt.
Đây là kết quả smoke có report, không phải tỷ lệ thành công tổng quát.

Các tuyên bố không được đưa ra khi chưa có dữ liệu:

- không tuyên bố VLA end-to-end đã hoạt động;
- không tuyên bố camera đã tham gia learned policy;
- không tuyên bố tỷ lệ thành công tổng quát;
- không nhận kết quả upstream là kết quả của nhóm.

## 10. Hướng phát triển

- Thêm lớp hiểu lệnh có cấu trúc và tham số hóa điều kiện không gian (trái/phải,
  trên/dưới, vị trí tương đối).
- Tích hợp perception từ camera để định vị vật thể và kiểm tra điều kiện.
- Huấn luyện policy/VLA trên dữ liệu RoboTwin đã thu thập; đánh giá zero-shot và
  fine-tune.
- Mở rộng dual-arm sau khi hoàn thiện baseline một tay.
- Bổ sung kiểm tra an toàn trước khi gửi lệnh điều khiển.
- Mở rộng bộ test thành benchmark có báo cáo success rate, thời gian và độ ổn định.

## 11. Nguồn tham khảo và giấy phép

- [RoboTwin 2.0](https://github.com/RoboTwin-Platform/RoboTwin)
- [Panthera-HT_RoboTwin](https://github.com/HighTorque-Robotics/Panthera-HT_RoboTwin)
- [SAPIEN](https://sapien.ucsd.edu/), [CuRobo](https://github.com/NVlabs/curobo),
  [MPlib](https://github.com/haosulab/MPlib), [SmolVLA](https://github.com/huggingface/lerobot)
- Tài liệu policy và task config kế thừa:
  [`RoboTwin/policy/README.md`](RoboTwin/policy/README.md),
  [`RoboTwin/task_config/README.md`](RoboTwin/task_config/README.md)

Bản quyền và giấy phép của RoboTwin 2.0, Panthera-HT_RoboTwin, HighTorque
Robotics và các thư viện upstream được giữ nguyên. Nhóm N07 đóng góp lớp giao
diện, ánh xạ câu lệnh, công cụ kiểm thử và tài liệu tiếng Việt; không nhận các
thành phần simulator upstream là thành quả tự phát triển.

Xem [`LICENSE`](LICENSE) và tài liệu của từng dự án gốc để biết điều kiện sử dụng.
