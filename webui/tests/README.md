# Bộ kiểm thử simulation

Bộ test chạy **simulation thật** qua API của RoboTwin Studio, tuần tự từng job,
và kiểm tra cả kết quả API lẫn file do collector ghi ra.

## Suite hiện có: `core`

| Trường hợp | Câu lệnh | Tác vụ | Tay |
| --- | --- | --- | --- |
| `move_pillbottle_pad` | `gắp lọ thuốc đặt lên tấm lót` | `move_pillbottle_pad` | một tay |
| `place_a2b_right` | `chuyển vật sang bên phải` | `place_a2b_right` | một tay |
| `open_microwave` | `mở lò vi sóng` | `open_microwave` | một tay |
| `pick_dual_bottles` | `nhặt hai chai` | `pick_dual_bottles` | hai tay |

Ngoài 4 trường hợp chạy sim, suite còn 8 **kiểm tra ánh xạ** (Việt + Anh) để
xác nhận câu lệnh → task/config/tay trước khi chạy.

## Chạy

Từ thư mục gốc repository:

```bash
cd webui

# xem danh sách trường hợp
python3 tests/run_sim_tests.py --list

# chỉ kiểm tra ánh xạ, không chạy sim
python3 tests/run_sim_tests.py --suite core --resolve-only

# chạy toàn bộ suite core
python3 tests/run_sim_tests.py --suite core

# chạy một trường hợp với seed cố định
python3 tests/run_sim_tests.py --suite core --case open_microwave --seed 0

# đổi thời gian chờ / thư mục report
python3 tests/run_sim_tests.py --suite core --timeout 1200 --report-dir tests/reports/manual
```

Yêu cầu:

- Web server Studio đang chạy tại `http://127.0.0.1:8800` (hoặc truyền `--base-url`).
- Không có job khác đang chạy; runner chờ tối đa 60 giây rồi dừng (`--wait-idle`).
- GPU preflight qua `/api/gpu` phải đạt; có thể bỏ qua bằng `--allow-low-gpu`,
  nhưng job vẫn có thể bị backend từ chối nếu thiếu VRAM.

Runner chạy tuần tự vì simulator chỉ nhận một job tại một thời điểm.

## Kiểm tra gì

Mỗi trường hợp:

1. Câu lệnh resolve đúng `task`, `config`, `arm`.
2. Job vào trạng thái `done`, không có `error`.
3. `task`, `config`, `arm_mode` khớp giá trị mong đợi.
4. Có video cho đủ camera (`head` + `wrist`, hoặc `left_wrist`/`right_wrist`).
5. Có instruction.
6. Trong `run_root` có:
   - `run.json`, `collection_manifest.json`
   - `data/episodeN.hdf5`
   - `video/episodeN*.mp4`
   - `instructions/episodeN.json`
   - `joint_samples.jsonl`
7. Episode xuất hiện trong `/api/episodes` với `result=success`, đủ camera và
   có `joints_url`.

Lưu ý: tên khóa API, tên file và mã trạng thái `done`/`success` là dữ liệu kỹ
thuật, không phải nội dung hiển thị trên giao diện.

## Report

Mỗi lần chạy sinh:

```text
tests/reports/<suite>-<timestamp>/
├── report.json
├── report.md
└── jobs/<case>.json     # payload job cuối để debug
```

Mã thoát: `0` tất cả pass, `1` có trường hợp fail, `2` setup fail
(service/GPU/job đang chạy).

## Thêm trường hợp

Sửa `tests/suites/core.json` (hoặc tạo suite mới trong `tests/suites/`):

```json
{
  "id": "stack_blocks_two",
  "prompt": "xếp 2 khối chồng lên nhau",
  "expected_task": "stack_blocks_two",
  "expected_config": "stack_blocks_two_panthera_single",
  "expected_arm": "single",
  "expected_cameras": ["head", "wrist"],
  "timeout_s": 900
}
```

`expected_cameras` phải khớp loại episode: một tay thường
`["head", "wrist"]`, hai tay thường
`["head", "left_wrist", "right_wrist"]`.

## Giới hạn

- Đây là test **simulation + artifact**, không phải UI test (tab, log, replay).
- Mỗi trường hợp chạy một episode thật nên suite core mất vài phút; thời gian
  phụ thuộc seed/randomization và GPU đang chia sẻ.
- Test ghi thêm episode vào `RoboTwin/data/prompt_lab/`; không tự xóa dữ liệu cũ.
- Không sửa task, config hay backend; test chỉ đọc API và thư mục
  `data/prompt_lab/<job-id>`.
