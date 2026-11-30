# Simulation test suite

Bộ test chạy **simulation thật** qua API của RoboTwin Studio, tuần tự từng job,
và kiểm tra cả kết quả API lẫn file collector ghi ra.

## Suite hiện có: `core`

| Case | Prompt | Task | Arm |
| --- | --- | --- | --- |
| `move_pillbottle_pad` | `gắp chai thuốc đặt lên tấm lót` | `move_pillbottle_pad` | single |
| `place_a2b_right` | `chuyển vật sang bên phải` | `place_a2b_right` | single |
| `open_microwave` | `mở lò vi sóng` | `open_microwave` | single |
| `pick_dual_bottles` | `nhặt hai chai` | `pick_dual_bottles` | dual |

Ngoài 4 case chạy sim, suite còn 8 **resolution check** (Việt + Anh) để kiểm tra
prompt → task/config/arm trước khi chạy.

## Chạy

```bash
cd /home/aclab/blong/robotwin-web

# xem case
python3 tests/run_sim_tests.py --list

# chỉ kiểm tra prompt mapping, không chạy sim
python3 tests/run_sim_tests.py --suite core --resolve-only

# chạy toàn bộ core suite
python3 tests/run_sim_tests.py --suite core

# chạy một case, seed cố định
python3 tests/run_sim_tests.py --suite core --case open_microwave --seed 0

# đổi thời gian chờ / report
python3 tests/run_sim_tests.py --suite core --timeout 1200 --report-dir tests/reports/manual
```

Yêu cầu:

- Service `robotwin-video-web` đang chạy (mặc định `http://127.0.0.1:8800`).
- Không có job khác đang chạy; runner chờ tối đa 60s rồi dừng (`--wait-idle`).
- GPU preflight qua `/api/gpu` phải OK; có thể bỏ qua bằng `--allow-low-gpu`.

Runner chạy tuần tự, không chạy song song vì simulator chỉ nhận một job.

## Kiểm tra gì

Mỗi case:

1. Prompt resolve đúng `task`, `config`, `arm`.
2. Job vào trạng thái `done`, không có `error`.
3. `task`, `config`, `arm_mode` khớp expected.
4. Có video cho đủ camera (`head` + `wrist` hoặc `left_wrist`/`right_wrist`).
5. Có instruction.
6. Trong `run_root`:
   - `run.json`, `collection_manifest.json`
   - `data/episodeN.hdf5`
   - `video/episodeN*.mp4`
   - `instructions/episodeN.json`
   - `joint_samples.jsonl`
7. Episode xuất hiện trong `/api/episodes` với `result=success`, đủ camera,
   và có `joints_url`.

## Report

Mỗi lần chạy sinh:

```text
tests/reports/<suite>-<timestamp>/
├── report.json
├── report.md
└── jobs/<case>.json     # job payload cuối (để debug)
```

Mã thoát: `0` tất cả pass, `1` có case fail, `2` setup fail (service/GPU/job đang chạy).

## Thêm case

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

`expected_cameras` phải khớp loại episode: single thường `["head", "wrist"]`,
dual thường `["head", "left_wrist", "right_wrist"]`.

## Giới hạn

- Đây là test **simulation + artifact**, không phải UI test (tab, log, replay).
- Mỗi case chạy một episode thật nên suite core mất vài phút; thời gian phụ
  thuộc seed/randomization và GPU đang chia sẻ.
- Không sửa task, config hay backend; test chỉ đọc API và thư mục
  `data/prompt_lab/<job-id>`.
