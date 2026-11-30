# RoboTwin Studio

Robotics simulation workspace: camera live/replay, prompt-driven expert runs,
joint telemetry plots, GPU/run status and episode history. Plain HTML/CSS/JS,
no external frontend dependency; Python stdlib backend.

## Xem trên web

- LAN: <http://172.28.182.125:8800/>
- Tailscale: <http://100.101.19.24:8800/>

Bố cục: header + dải stats (State / Episode / Frame / Elapsed / FPS / Cameras),
camera workspace bên trái với joint plot luôn hiển thị cạnh camera (không chia
tab). Task Control bên phải chia **5 tab cố định**: Task, Config, Status, Logs,
Episodes; footer Run / Reset / Cancel luôn hiển thị bất kể tab nào. Trang tự cập
nhật khi có video mới; camera đang quay có nhãn `Live`, video vừa ghi có nhãn
`ĐANG GHI`.

- **Task** — Environment, Robot configuration, prompt + gợi ý, Execution policy;
  đủ để chạy task mà không phải cuộn ở desktop.
- **Config** — Seed, Domain randomization, Episode count, thông tin recording
  (output, camera, video, joint telemetry) và Advanced settings.
- **Status** — trạng thái, robot, episode/frame, elapsed, live FPS, cameras,
  recording, kết quả và lỗi (nếu có).
- **Logs** — execution log với filter Info/Warning/Error, auto-scroll, pause,
  copy, clear; log vẫn chạy khi tab khác đang mở.
- **Episodes** — tìm kiếm, lọc task/robot, sort, đếm episode, nhóm theo run
  (mở/thu gọn), replay + joint telemetry, download và phân trang "Show more".

## Prompt Lab (điều khiển bằng prompt)

Ô prompt ở đầu trang nhận tiếng Việt hoặc Anh, khớp với một trong 50 task
RoboTwin, rồi chạy expert CuRobo trong mô phỏng. Camera head/wrist được stream
realtime (~12 fps) và video cuối cùng (30 fps) tự lưu vào gallery.

```text
"gắp chai thuốc đặt lên tấm lót"   -> move_pillbottle_pad (1 tay)
"xếp 3 khối chồng lên nhau"        -> stack_blocks_three (1 tay)
"mở lò vi sóng"                    -> open_microwave (1 tay)
"nhặt hai chai"                    -> pick_dual_bottles (2 tay)
"bỏ chai vào thùng rác"            -> put_bottles_dustbin (2 tay)
```

- Đây **không phải model VLA học sẵn** — prompt chỉ chọn task/chế độ, còn
  chuyển động do expert scripted của task quyết định. Repo không có checkpoint
  Panthera nào trên HuggingFace; muốn điều khiển tự do bằng model cần thu thập
  dữ liệu rồi train policy.
- Mỗi lượt chạy lưu riêng tại
  `RoboTwin/data/prompt_lab/<job-id>/<task>/<config>/` và hiện trong gallery với
  nhãn `prompt lab`.
- Có nút huỷ; một số task phải thử nhiều seed mới đạt (ví dụ `open_laptop` có
  thể lâu hoặc thất bại tuỳ seed). Giới hạn 15 phút mỗi lượt.
- Prompt chạy bằng `prompt_collect.py`, hook camera realtime được monkey-patch
  lúc chạy nên không làm thay đổi fingerprint của dữ liệu đã quay.

API:

```bash
curl -s -X POST http://127.0.0.1:8800/api/prompt \
     -H 'Content-Type: application/json' \
     -d '{"prompt":"gắp chai thuốc đặt lên tấm lót","episodes":1,"randomize":true,"seed":0}'
curl -s http://127.0.0.1:8800/api/job/<id>
curl -s -X POST http://127.0.0.1:8800/api/job/<id>/cancel
curl -s -X POST http://127.0.0.1:8800/api/reset
# live MJPEG: /api/live/<id>/head.mjpg, /api/live/<id>/wrist.mjpg
# joint samples: /api/live/<id>/joints, /api/run-joints/<run-id>
```

`POST /api/prompt` nhận thêm `task` (chọn environment cụ thể), `arm`
(`single`/`dual`), `episodes` (1–10), `randomize` (bool) và `seed` (bắt đầu seed
search). ví dụ `{"task":"stack_blocks_three","arm":"single","episodes":2}`.

## Joint telemetry

Panel **Joint telemetry** cạnh camera workspace vẽ joint angles (độ) và gripper
(%) theo thời gian. Dữ liệu được ghi mỗi lần camera live cập nhật (~12 Hz) từ
`get_left_arm_jointState` / `get_right_arm_jointState`:

```text
.live/<job-id>/joints.jsonl                 # live + recent
data/prompt_lab/<run-id>/joint_samples.jsonl # lưu cạnh recording để replay
```

- Chart: 2 px lines, hairline grid, legend J1–J6, tooltip + crosshair, cửa sổ
  10/30/60 s hoặc All, Pause, bảng dữ liệu và export CSV.
- Single arm: một panel joints + gripper. Dual arm: panel Left/Right + gripper.
- Chế độ hiển thị: **Live** khi task đang chạy, **Recorded** cho job vừa xong,
  **Latest recording** khi mở trang mà không có job (lấy bản ghi mới nhất có
  telemetry), **Replay** khi đang phát một episode; episode có nút `Joints`.
- Episode quay tay cũ (không có `joint_samples.jsonl`) sẽ báo không có telemetry.

## Test simulation (core suite)

Bộ test chạy simulation thật qua API cho 4 môi trường đại diện:
`move_pillbottle_pad` (single), `place_a2b_right` (single),
`open_microwave` (single), `pick_dual_bottles` (dual). Mỗi case kiểm tra
prompt resolution, job `done`, video/HDF5/instruction, joint samples và episode
xuất hiện trong `/api/episodes` với `success`.

```bash
cd /home/aclab/blong/robotwin-web

python3 tests/run_sim_tests.py --list
python3 tests/run_sim_tests.py --suite core --resolve-only
python3 tests/run_sim_tests.py --suite core
python3 tests/run_sim_tests.py --suite core --case open_microwave --seed 0
```

Report ghi tại `tests/reports/<suite>-<timestamp>/` (`report.md`, `report.json`,
job payload từng case). Chi tiết và cách thêm case: `tests/README.md`.

## Quay video

```bash
cd /home/aclab/blong/robotwin-web

./record.sh                                    # 1 episode move_pillbottle_pad (single arm)
./record.sh --episodes 3                       # 3 episode
./record.sh --task stack_blocks_two            # task khác (single arm, config tự suy ra)
./record.sh --task move_pillbottle_pad \
            --config move_pillbottle_pad_panthera   # bản dual-arm
./record.sh --task stack_blocks_two --episodes 2 --gpu 0
```

Mỗi episode sinh ra:

```
RoboTwin/data/<task>/<config>/
├── data/episodeN.hdf5
├── video/episodeN.mp4          # head camera
├── video/episodeN_wrist.mp4    # wrist camera
└── instructions/episodeN.json
```

Video mới xuất hiện trên web mà không cần làm gì thêm.

## Service (systemd user)

```bash
systemctl --user status  robotwin-video-web
systemctl --user restart robotwin-video-web
journalctl --user -u robotwin-video-web -f
```

Unit: `~/.config/systemd/user/robotwin-video-web.service` (đã `enable`, linger
bật nên tự chạy khi boot dù chưa đăng nhập).

## Chạy thủ công (không qua service)

```bash
python3 server.py --root /home/aclab/blong/Panthera-HT_RoboTwin/RoboTwin/data --host 0.0.0.0 --port 8800
```

## Ghi chú

- Thumbnail sinh bằng `ffmpeg`, cache ở `.thumbs/`.
- Server chỉ đọc file video (`.mp4/.webm/.mov/.mkv`), không ghi vào thư mục
  dữ liệu RoboTwin và không lộ file khác trong `data/`.
- Port 8800 mở trên mọi interface; máy không bật UFW. Nếu chỉ muốn nội bộ,
  đổi `--host 127.0.0.1` trong unit hoặc dùng firewall.
