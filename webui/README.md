# RoboTwin Studio — Giao diện mô phỏng và giám sát

RoboTwin Studio là giao diện web cho phép chạy, quan sát và lưu lại các lượt
thực thi tác vụ của cánh tay Panthera-HT 6-DoF trong RoboTwin 2.0. Giao diện
dùng HTML/CSS/JavaScript thuần; backend Python chỉ dùng thư viện chuẩn.

Đây là một phần của **Đồ án 1 — Nhóm N07**:
“Thiết kế hệ thống điều khiển phân tầng đa phương thức cho cánh tay robot 6 bậc
tự do dựa trên thị giác và ngôn ngữ”.

> **Phạm vi hiện tại:** giao diện sử dụng ánh xạ câu lệnh theo từ khóa, chính
> sách chuyên gia theo kịch bản của RoboTwin và CuRobo/MPlib. Các thành phần
> Vision–Language–Action và chính sách học được trình bày trong hướng phát triển.

## 1. Giao diện

Bố cục gồm:

- Header hiển thị trạng thái kết nối, trạng thái mô phỏng, GPU/VRAM và nút Cài đặt.
- Dải thống kê: Trạng thái, Lượt chạy, Khung hình, Thời gian, FPS, Camera.
- Workspace bên trái: camera và biểu đồ dữ liệu khớp luôn hiển thị cạnh nhau.
- Task Control bên phải: 5 tab cố định và footer luôn hiển thị.
- Không có cuộn toàn trang; mỗi vùng có vùng cuộn riêng.

### 1.1. Camera

- Hỗ trợ `Camera chính`, `Camera cổ tay` cho một tay; `Camera cổ tay trái` và
  `Camera cổ tay phải` cho hai tay.
- Task hai tay hiển thị đủ 3 tile camera ngay từ giai đoạn khởi động; camera
  chưa có khung hình hiển thị “Đang chờ khung hình…”.
- Khi lượt thực thi kết thúc, tile chuyển sang ảnh cuối (JPEG) và trạng thái “Đã kết thúc”,
  không để box trống.
- Nút trên mỗi tile: chụp ảnh và toàn màn hình.
- Bố cục camera: một camera, chính + phụ, chia đôi, dạng lưới, hình trong hình.
- Chế độ phát lại hiển thị đồng bộ video của tất cả camera trong một episode.

### 1.2. Dữ liệu khớp

- Biểu đồ J1–J6 (độ) và tay gắp (%) theo thời gian.
- Một tay: một panel khớp + tay gắp. Hai tay: panel Tay trái, Tay phải và Tay gắp.
- Cửa sổ 10/30/60 giây hoặc Tất cả; tạm dừng; bảng dữ liệu; xuất CSV.
- Tooltip/crosshair khi rê chuột; dữ liệu lấy từ joint telemetry của simulator.
- Nguồn hiển thị: `Trực tiếp`, `Đã ghi`, `Phát lại`, `Bản ghi gần nhất`.

### 1.3. Năm tab điều khiển tác vụ

| Tab | Nội dung |
| --- | --- |
| **Tác vụ** | Môi trường, cấu hình robot, câu lệnh điều khiển, gợi ý, phương thức điều khiển |
| **Cấu hình** | Seed ngẫu nhiên, số lượt thực hiện, ngẫu nhiên hóa môi trường, thông tin ghi dữ liệu, cấu hình nâng cao |
| **Trạng thái** | Tác vụ, robot, lượt, khung hình, thời gian, FPS, camera, ghi dữ liệu, kết quả và lỗi |
| **Nhật ký** | Nhật ký thực thi; lọc Thông tin/Cảnh báo/Lỗi; tự động cuộn; tạm dừng; sao chép; xóa |
| **Lịch sử** | Tìm kiếm, lọc tác vụ/robot, sắp xếp, nhóm theo phiên chạy, phát lại, dữ liệu khớp, tải video |

Footer cố định gồm trạng thái, **Thực thi**, **Đặt lại**, **Dừng**. Trạng thái
được backend trả về thật; không tạo trạng thái giả trên giao diện.

## 2. Điều phối tác vụ từ câu lệnh ngôn ngữ tự nhiên

Ô **Câu lệnh điều khiển** nhận tiếng Việt hoặc tiếng Anh. Backend chuẩn hóa
dấu, so khớp từ khóa với một trong 50 tác vụ RoboTwin rồi chọn cấu hình
`panthera_single` hoặc `panthera`.

Ví dụ:

```text
“gắp lọ thuốc đặt lên tấm lót”  -> move_pillbottle_pad (một tay)
“chuyển vật sang bên phải”      -> place_a2b_right (một tay)
“mở lò vi sóng”                 -> open_microwave (một tay)
“nhặt hai chai”                 -> pick_dual_bottles (hai tay)
“bỏ chai vào thùng rác”         -> put_bottles_dustbin (hai tay)
```

Phạm vi điều khiển bằng câu lệnh:

- Ánh xạ câu lệnh tới một trong 50 tác vụ có sẵn; lớp này không phải VLA và
  không hiểu điều kiện không gian tự do như “đặt lệch sang bên phải tấm lót”.
- Chuyển động do chính sách chuyên gia theo kịch bản của tác vụ quyết định;
  cùng một tác vụ dùng cùng logic expert.
- Hành vi mới cần task/expert variant hoặc policy huấn luyện; chỉ đổi câu lệnh
  không tạo ra hành vi mới.
- SmolVLA và Phát lại trong ô Phương thức điều khiển chưa được cấu hình làm
  policy; phát lại episode dùng tab Lịch sử.

## 3. Cấu hình

- **Môi trường:** Tự động theo câu lệnh hoặc chọn một tác vụ cụ thể.
- **Cấu hình robot:** Tự động, Một tay, Hai tay; lựa chọn không hỗ trợ sẽ bị khóa.
- **Seed ngẫu nhiên:** để trống để collector tự tìm seed; nhập số nguyên không âm
  để bắt đầu từ seed đó.
- **Số lượt thực hiện:** 1–10.
- **Ngẫu nhiên hóa môi trường:** nền, vật thể phụ, ánh sáng.
- Thông tin ghi dữ liệu và đường dẫn lưu chỉ để tham khảo; không tạo cấu hình giả.

## 4. API

Tất cả endpoint dùng cùng máy chủ web, mặc định `http://127.0.0.1:8800`.
Không hardcode IP nội bộ trong tài liệu công khai.

| Endpoint | Chức năng |
| --- | --- |
| `GET /api/tasks` | Danh sách tác vụ, cấu hình và gợi ý |
| `GET /api/resolve?prompt=...` | Ánh xạ câu lệnh sang task/config |
| `POST /api/prompt` | Bắt đầu một lượt chạy |
| `GET /api/job/current` | Job hiện tại hoặc gần nhất |
| `GET /api/job/<id>` | Trạng thái, tiến độ, log, video của job |
| `POST /api/job/<id>/cancel` | Dừng job |
| `POST /api/reset` | Xóa job hiện tại khỏi giao diện |
| `GET /api/episodes` | Danh sách episode/bản ghi |
| `GET /api/info` | Đường dẫn dữ liệu, repo, ngưỡng GPU, policy |
| `GET /api/gpu` | Dung lượng và mức dùng GPU |
| `GET /api/live/<id>/<cam>.jpg` | Khung hình mới nhất |
| `GET /api/live/<id>/<cam>.mjpg` | Stream MJPEG |
| `GET /api/live/<id>/joints` | Mẫu dữ liệu khớp |
| `GET /api/run-joints/<run-id>` | Dữ liệu khớp đã lưu |
| `GET /media/<path>` | Video (hỗ trợ Range) |
| `GET /thumb/<path>` | Ảnh thu nhỏ |

Ví dụ:

```bash
curl -sG --data-urlencode "prompt=gắp lọ thuốc đặt lên tấm lót" \
  http://127.0.0.1:8800/api/resolve

curl -s -X POST http://127.0.0.1:8800/api/prompt \
  -H 'Content-Type: application/json' \
  -d '{"prompt":"gắp lọ thuốc đặt lên tấm lót","episodes":1,"randomize":true,"seed":0}'

curl -s http://127.0.0.1:8800/api/job/<id>
curl -s -X POST http://127.0.0.1:8800/api/job/<id>/cancel
```

`POST /api/prompt` còn nhận `task` (chọn tác vụ cụ thể), `arm`
(`single`/`dual`), `episodes` (1–10), `randomize` (bool) và `seed` (seed bắt đầu).
Bỏ `seed` để collector tự tìm seed. Mỗi thời điểm chỉ thực thi một lượt.

## 5. Dữ liệu và bản ghi

Mỗi lượt chạy lưu tại:

```text
RoboTwin/data/prompt_lab/<run-id>/
├── run.json
├── joint_samples.jsonl
└── <task>/<config>/
    ├── data/episodeN.hdf5
    ├── video/episodeN.mp4
    ├── video/episodeN_wrist.mp4
    ├── video/episodeN_left_wrist.mp4
    ├── video/episodeN_right_wrist.mp4
    ├── instructions/episodeN.json
    ├── scene_info.json
    └── collection_manifest.json
```

Dữ liệu trực tiếp trong lúc chạy nằm ở `.live/<job-id>/`. Không sửa thủ công
các file này; giao diện chỉ đọc và phục vụ chúng.

## 6. Thiết lập và vận hành

Yêu cầu môi trường RoboTwin, GPU và asset đã được cài đặt. Hướng dẫn đầy đủ ở
[`../docs/INSTALLATION.md`](../docs/INSTALLATION.md).

Từ thư mục gốc repository, chạy web server:

```bash
cd webui
ROBOTWIN_DATA_DIR=../RoboTwin/data \
ROBOTWIN_REPO=../RoboTwin \
python3 server.py --host 127.0.0.1 --port 8800
```

Mở `http://127.0.0.1:8800/` trên máy chủ hoặc qua SSH port-forward. Không cần
cấu hình IP nội bộ.

Từ thư mục gốc repository, ghi dữ liệu từ terminal:

```bash
cd webui
ROBOTWIN_DIR=../RoboTwin \
ROBOTWIN_ENV_DIR="${ROBOTWIN_ENV_DIR:-$HOME/.conda/envs/RoboTwin}" \
./record.sh --task move_pillbottle_pad --episodes 1
```

## 7. Phương pháp kiểm thử

Bộ test nằm trong `tests/` và chạy simulation thật qua API. Từ thư mục gốc repository:

```bash
cd webui

# chỉ kiểm tra ánh xạ câu lệnh
python3 tests/run_sim_tests.py --suite core --resolve-only

# chạy 4 môi trường core: move_pillbottle_pad, place_a2b_right,
# open_microwave (một tay) và pick_dual_bottles (hai tay)
python3 tests/run_sim_tests.py --suite core
```

Mỗi trường hợp kiểm tra: ánh xạ câu lệnh, trạng thái `done`, task/config/arm,
video, HDF5, instruction, `joint_samples.jsonl` và episode xuất hiện trong
`/api/episodes` với kết quả `success`. Report ghi tại `tests/reports/`.

Lần chạy ngày 2026-11-30: 8/8 kiểm tra ánh xạ, 4/4 case core đạt. Đây là
**smoke/regression test**, không phải tỷ lệ thành công tổng quát cho 50 tác vụ.

Chi tiết: [`tests/README.md`](tests/README.md).

## 8. Giới hạn kỹ thuật

- Chỉ một lượt thực thi tại một thời điểm; GPU cần tối thiểu 4096 MiB VRAM
  trống.
- Chính sách chuyên gia theo kịch bản/CuRobo là baseline; chính sách VLA huấn
  luyện thuộc hướng phát triển.
- Camera dùng để giám sát và lưu dữ liệu, chưa tham gia vào learned policy.
- Dual-arm là khả năng mở rộng của nền tảng; phạm vi chính của Đồ án 1 là một tay.
- Prompt chỉ ánh xạ tới 50 tác vụ có sẵn, không hiểu câu lệnh ngoài danh mục.
- Một số tác vụ hoặc seed có thể cần nhiều lần thử; giới hạn thời gian mỗi lượt
  thực thi là 15 phút (tăng theo số episode).

## 9. Ghi công và giấy phép

Giao diện này kế thừa RoboTwin 2.0 và Panthera-HT_RoboTwin. Bản quyền, giấy
phép và ghi công của upstream được giữ nguyên; xem `LICENSE` ở thư mục gốc
repository và tài liệu của các dự án gốc. Nhóm N07 đóng góp lớp giao diện,
ánh xạ câu lệnh, công cụ kiểm thử và tài liệu tiếng Việt; không nhận các thành
phần simulator upstream là thành quả tự phát triển.
