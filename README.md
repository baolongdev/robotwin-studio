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

## Tổng quan

RoboTwin Studio là môi trường nghiên cứu điều khiển cánh tay Panthera-HT 6-DoF
trong mô phỏng, hướng tới kiến trúc điều khiển phân tầng sử dụng ngôn ngữ và
thị giác làm đầu vào. Hệ thống kế thừa RoboTwin 2.0, SAPIEN 3 và các thư viện
Motion Planning; nhóm phát triển lớp điều phối ngôn ngữ, quy trình thực nghiệm,
công cụ kiểm thử và giám sát.

Trong phạm vi hiện tại, hành vi thao tác do Scripted Expert Policy của từng tác
vụ quyết định. Visual Perception, Vision-Language-Action và phản hồi cấp tác vụ
dựa trên hình ảnh là hướng nghiên cứu tiếp theo, chưa được tích hợp vào vòng
điều khiển. Giao diện web trong `webui/` đóng vai trò công cụ hỗ trợ quan sát,
điều khiển và tái hiện thực nghiệm.

<p align="center">
  <img src="docs/assets/demo-poster.png" alt="Mô phỏng Panthera-HT 6-DoF trong RoboTwin Studio" width="720">
</p>

<p align="center">
  <em>Mô phỏng Panthera-HT 6-DoF trên nền tảng RoboTwin 2.0 và SAPIEN 3.</em>
</p>

## Mục lục

1. [Mục tiêu và phạm vi nghiên cứu](#1-mục-tiêu-và-phạm-vi-nghiên-cứu)
2. [Mô hình robot và cơ sở điều khiển](#2-mô-hình-robot-và-cơ-sở-điều-khiển)
3. [Kiến trúc điều khiển phân tầng](#3-kiến-trúc-điều-khiển-phân-tầng)
4. [Phương pháp triển khai và đóng góp kỹ thuật](#4-phương-pháp-triển-khai-và-đóng-góp-kỹ-thuật)
5. [Kịch bản thao tác vật thể](#5-kịch-bản-thao-tác-vật-thể)
6. [Thiết lập và vận hành hệ thống](#6-thiết-lập-và-vận-hành-hệ-thống)
7. [Đánh giá thực nghiệm](#7-đánh-giá-thực-nghiệm)
8. [Định hướng nghiên cứu](#8-định-hướng-nghiên-cứu)
9. [Tài liệu tham khảo](#9-tài-liệu-tham-khảo)
10. [Bản quyền và giấy phép phần mềm](#10-bản-quyền-và-giấy-phép-phần-mềm)
11. [Phụ lục: Thuật ngữ chuyên ngành](#phụ-lục-thuật-ngữ-chuyên-ngành)

## 1. Mục tiêu và phạm vi nghiên cứu

### 1.1. Mục tiêu

- Nghiên cứu kiến trúc điều khiển phân tầng cho cánh tay Panthera-HT 6-DoF,
  trong đó ngôn ngữ tự nhiên xác định tác vụ và thị giác cung cấp thông tin vật
  thể cho các tầng lập kế hoạch và thực thi.
- Xây dựng pipeline từ câu lệnh → Task Planning → Motion Planning → thao tác
  vật thể → kiểm chứng kết quả trong môi trường mô phỏng SAPIEN.
- Đánh giá độ chính xác ánh xạ câu lệnh, khả năng hoàn thành tác vụ, tính đầy
  đủ của dữ liệu và khả năng tái lập theo seed.
- Tạo nền tảng Expert Demonstration phục vụ nghiên cứu Robot Learning và
  Vision-Language-Action ở các giai đoạn tiếp theo.

### 1.2. Phạm vi

- **Một cánh tay Panthera 6-DoF** là phạm vi nghiên cứu chính; cấu hình hai tay
  được kế thừa như khả năng mở rộng.
- Trọng tâm là các bài toán thao tác vật thể: Pick-and-Place, Sequential
  Manipulation, tương tác vật thể có khớp và phối hợp hai tay.
- Baseline hiện tại sử dụng Keyword-based Task Mapping, Scripted Expert Policy
  và Motion Planning với CuRobo/MPlib/TOPP-RA; chưa có Visual Perception học,
  chưa có VLA được huấn luyện và chưa dùng camera trong vòng điều khiển.
- 50 tác vụ RoboTwin là danh mục kế thừa; nhóm tập trung vào lớp điều phối,
  quy trình thực nghiệm, kiểm thử và tài liệu.
- Giao diện web là công cụ hỗ trợ thực nghiệm, không phải trọng tâm đóng góp
  thuật toán Robotics.

## 2. Mô hình robot và cơ sở điều khiển

### 2.1. Robot Modeling

Panthera-HT là chuỗi động học nối tiếp 6-DoF gồm `base_link`, `link1`–`link6`
và `tool_link`. Mô hình được mô tả bằng URDF/SRDF và cấu hình riêng cho
SAPIEN, MPlib và CuRobo:

| Tệp | Vai trò |
| --- | --- |
| `panthera_6dof.urdf` | Link, joint, giới hạn khớp, khối lượng, quán tính, collision mesh và TCP |
| `panthera_6dof.srdf` | Nhóm `arm`, nhóm `hand`, end-effector `eef` và các cặp self-collision được bỏ qua |
| `config.yml` | Độ cứng/giảm chấn, homestate, gripper scale, planner và camera tĩnh |
| `curobo.yml` | Collision sphere, self-collision, giới hạn không gian cấu hình và tham số gia tốc/jerk |
| `collision_panthera.yml` | Mô hình collision sphere dùng cho kiểm tra va chạm |

Giới hạn khớp được đọc trực tiếp từ URDF:

| Joint | Giới hạn (rad) | Effort (N·m) | Velocity (rad/s) |
| --- | --- | --- | --- |
| `joint1` | −2.4 … 2.4 | 21 | 4.2 |
| `joint2` | 0.0 … 3.2 | 36 | 5.0 |
| `joint3` | 0.0 … 4.0 | 36 | 5.0 |
| `joint4` | −1.6 … 1.6 | 21 | 4.2 |
| `joint5` | −1.7 … 1.7 | 10 | 3.7 |
| `joint6` | −2.5 … 2.5 | 10 | 3.7 |

Tay gắp dùng `gripper_L_joint` làm khớp chủ động và `gripper_R_joint` là khớp
mimic với hệ số −1. Lệnh gripper được chuẩn hóa về [0, 1]; giá trị 1.0 tương
ứng độ mở 40 mm theo `gripper_scale: [0.0, 0.04]`. `tool_joint` là khớp cố
định tại TCP, và `ee_pose_source: child_link` xác định pose đích được lấy từ
link con của tool frame.

Cấu hình điều khiển dùng độ cứng 1000 và giảm chấn 200 cho cả khớp và gripper;
self-collision của SAPIEN dùng chung bộ lọc với CuRobo. Mô hình Panthera-HT,
URDF/SRDF và các thông số cơ học được kế thừa từ Panthera-HT_RoboTwin; nhóm sử
dụng và tích hợp, không phải tác giả mô hình.

### 2.2. Robot Kinematics

Forward Kinematics xác định pose của End-effector từ vector khớp:

```text
T_ee(q) = T_base · T_1(q1) · T_2(q2) · ... · T_6(q6) · T_tool
```

Trong đó `q = [q1, ..., q6]` là góc khớp, `T_i(q_i)` là biến đổi đồng nhất của
từng khớp, và `T_tool` là biến đổi cố định từ `link6` đến TCP. Các frame được
sử dụng gồm world, base, tool và camera; phép biến đổi giữa chúng được biểu
diễn bằng ma trận đồng nhất 4×4 và quaternion.

Inverse Kinematics tìm cấu hình khớp đưa TCP đến pose đích:

```text
q* = argmin_q || log(T_ee(q)^(-1) · T_target) ||^2
     subject to q_min <= q <= q_max
                và cấu hình không va chạm
```

Bài toán IK có thể có nhiều nghiệm do cấu hình 6-DoF; planner sử dụng thêm
ràng buộc va chạm, giới hạn khớp và null-space để chọn nghiệm phù hợp. Trong
hệ thống hiện tại, FK/IK và kiểm tra va chạm do SAPIEN, MPlib và CuRobo cung
cấp; nhóm cấu hình frame, grasp pose và target pose, không tự phát triển thuật
toán IK.

Grasp pose được xác định từ pose vật thể, hướng tiếp cận và khoảng lùi
Pre-grasp. Với tác vụ đặt vật, `functional_point` của vật thể hoặc tấm lót xác
định pose đích; phép biến đổi giữa tool frame và grasp frame được cấu hình
theo hình học thực tế của Panthera.

### 2.3. Motion Planning

Pipeline Motion Planning gồm:

```text
Target pose
  → Inverse Kinematics
  → Collision Checking
  → Trajectory Optimization / Time Parameterization
  → Joint trajectory
  → Low-level execution
```

| Thành phần | Vai trò trong hệ thống |
| --- | --- |
| CuRobo | Motion Planning song song trên GPU, kiểm tra collision sphere và self-collision |
| MPlib | Motion Planning trong không gian cấu hình; cấu hình Panthera chọn `mplib_screw` |
| TOPP-RA | Tham số hóa quỹ đạo theo thời gian với ràng buộc vận tốc và gia tốc |
| SAPIEN | Mô phỏng động lực học, contact và thực thi quỹ đạo khớp |

Cấu hình CuRobo khai báo `base_link`, `ee_link: tool_link`, danh sách collision
link, self-collision ignore, collision sphere buffer 0.004 m, gia tốc tối đa
2.0 và jerk tối đa 500. Cấu hình Panthera chọn `mplib_screw`; TOPP được gọi
sau khi có đường đi trong không gian khớp để sinh quỹ đạo theo thời gian. Các
thuật toán này thuộc upstream; đóng góp của nhóm là cấu hình, tích hợp và kiểm
chứng pipeline.

## 3. Kiến trúc điều khiển phân tầng

### 3.1. Kiến trúc đề xuất

```mermaid
flowchart TB
    L["Language<br/>Câu lệnh tự nhiên"]
    V["Vision<br/>Hình ảnh và vị trí vật thể"]
    subgraph HL["High-level Control"]
        LU["Language Understanding"]
        VP["Visual Perception"]
        TP["Task Planning"]
    end
    subgraph MP["Motion Planning"]
        GP["Grasp Pose"]
        IK["Inverse Kinematics"]
        CC["Collision Checking"]
        TO["Trajectory Optimization"]
    end
    subgraph LL["Low-level Control"]
        JP["Joint Position"]
        GC["Gripper Control"]
        TE["Trajectory Execution"]
    end
    subgraph RM["Robotic Manipulation"]
        ARM["Panthera-HT 6-DoF"]
        PP["Pick & Place"]
        GR["Grasping"]
        OI["Object Interaction"]
    end
    FB["Feedback & Task Verification<br/>Robot State · Object State · Success Criteria"]
    L --> LU
    V --> VP
    LU --> TP
    VP --> TP
    TP --> GP
    GP --> IK --> CC --> TO
    TO --> JP --> GC --> TE
    TE --> ARM
    ARM --> PP
    ARM --> GR
    ARM --> OI
    ARM --> FB
    FB -.-> TP
```

Kiến trúc đề xuất phân tách quá trình nhận thức, lập kế hoạch và thực thi thành
các tầng chức năng. Language cung cấp câu lệnh tự nhiên; Vision cung cấp hình
ảnh và vị trí vật thể; High-level Control gồm Language Understanding, Visual
Perception và Task Planning; Motion Planning xác định Grasp Pose, IK,
Collision Checking và Trajectory Optimization; Low-level Control thực thi vị
trí khớp, gripper và quỹ đạo; Robotic Manipulation thực hiện Pick & Place,
Grasping và Object Interaction trên Panthera-HT; Feedback & Task Verification
kiểm tra trạng thái robot, trạng thái vật thể và tiêu chí thành công.

Sơ đồ trên là **kiến trúc nghiên cứu đề xuất**. Visual Perception và vòng phản
hồi cấp tác vụ dựa trên vision vẫn cần tích hợp và kiểm chứng; chúng không
đồng nhất với Scripted Expert đang chạy trong baseline.

### 3.2. Trạng thái triển khai

| Tầng | Phương pháp hiện tại | Trạng thái |
| --- | --- | --- |
| Language Understanding | Keyword-based Task Mapping | Đã triển khai |
| Visual Perception | Object detection/grounding từ camera | Chưa triển khai; camera dùng giám sát và thu dữ liệu |
| Task Planning | Scripted Expert Policy theo từng tác vụ | Đã triển khai cho các tác vụ được hỗ trợ |
| Motion Planning | CuRobo, MPlib, TOPP-RA | Đã tích hợp |
| Low-level Control | SAPIEN joint drives và gripper | Đã tích hợp |
| Feedback & Task Verification | Kiểm tra trạng thái vật thể và gripper | Đã triển khai; phản hồi dựa trên vision là định hướng |

Baseline hiện tại không dùng camera trong vòng điều khiển và không có learned
policy. Camera được dùng để giám sát, tái hiện và thu Expert Demonstration;
kiểm chứng tác vụ dựa trên trạng thái mô phỏng của vật thể và gripper.

## 4. Phương pháp triển khai và đóng góp kỹ thuật

Bảng dưới đây tóm tắt các thành phần do nhóm phát triển và phân định với nền
tảng kế thừa:

| Nhóm chức năng | Nội dung nhóm phát triển | Mã nguồn |
| --- | --- | --- |
| Natural Language Control | Chuẩn hóa tiếng Việt/Anh, tính điểm và chọn tác vụ | [`prompt_catalog.py`](webui/prompt_catalog.py) |
| Simulation Orchestration | Quản lý vòng đời Episode, seed, timeout và trạng thái | [`prompt_api.py`](webui/prompt_api.py), [`prompt_collect.py`](webui/prompt_collect.py) |
| Camera và Telemetry Integration | Runtime hook camera, Joint Telemetry và gripper | [`prompt_collect.py`](webui/prompt_collect.py), [`server.py`](webui/server.py) |
| Experimental Interface | Giao diện hỗ trợ quan sát, điều khiển và tái hiện | [`static/index.html`](webui/static/index.html), [`static/app.js`](webui/static/app.js) |
| Automated Testing | Runner, suite core và report tái lập | [`tests/run_sim_tests.py`](webui/tests/run_sim_tests.py) |
| Nền tảng kế thừa | RoboTwin 2.0, SAPIEN, CuRobo, MPlib, TOPP-RA, Panthera model | Không phải đóng góp của nhóm |

### 4.1. Natural Language Control

Natural Language Interface chuẩn hóa câu lệnh tiếng Việt có dấu/không dấu và
tiếng Anh trước khi chuyển sang Task Mapping Engine. Engine tính điểm cho từng
tác vụ trong Dynamic Task Registry và chọn tác vụ có điểm cao nhất.

**Công thức (1). Hàm điểm lựa chọn tác vụ:**

```text
S(t, p) = 60 · I_t(p) + 1.5 · |W_p ∩ W_t| + Σ_{k ∈ K_t(p)} (8 + 2 · n_k)
```

| Ký hiệu | Ý nghĩa |
| --- | --- |
| `t` | Tác vụ cần đánh giá |
| `p` | Câu lệnh đã chuẩn hóa |
| `I_t(p)` | Điều kiện khớp tên tác vụ |
| `W_p` | Tập từ trong câu lệnh |
| `W_t` | Tập từ trong tên tác vụ |
| `K_t(p)` | Các cụm từ khóa khớp |
| `n_k` | Số từ trong cụm từ khóa |

Trong đó `I_t(p)` bằng 1 nếu tên tác vụ xuất hiện trong câu lệnh đã chuẩn hóa
và bằng 0 nếu ngược lại; `|W_p ∩ W_t|` là số token chung giữa câu lệnh và tên
tác vụ. Hệ thống chọn tác vụ có điểm cao nhất và từ chối câu lệnh nếu điểm
dưới 6.0. Các trọng số `60`, `1.5`, `8`, `2` và ngưỡng `6.0` được lấy trực
tiếp từ hàm `_score()` và `resolve()` trong
[`prompt_catalog.py`](webui/prompt_catalog.py).

Dynamic Task Registry tự động nhận diện tác vụ và cấu hình tương thích bằng
cách quét `task_config/*_panthera.yml`, `*_panthera_single.yml` và danh sách
`PANTHERA_SINGLE_ARM_TASKS` trong `collect_data.py`. Phương pháp này là ánh xạ
từ khóa, không phải VLA và không hiểu điều kiện không gian tự do ngoài danh mục
tác vụ.

### 4.2. Task Planning và Robotic Manipulation

Task Planning hiện tại do Scripted Expert Policy của từng tác vụ đảm nhiệm.
Mỗi task script xác định trình tự thao tác bằng các primitive như `grasp_actor`,
`place_actor`, `move_by_displacement` và `back_to_origin`. Các primitive này
gọi Motion Planning để sinh quỹ đạo khớp, sau đó SAPIEN thực thi quỹ đạo.

Ví dụ, `move_pillbottle_pad` thực hiện chuỗi: tiếp cận Pre-grasp → gắp lọ →
nâng vật → di chuyển đến `functional_point` của tấm lót → đặt → kiểm chứng.
`stack_blocks_three` thực hiện chuỗi gắp–đặt tuần tự ba khối, trong đó mục tiêu
của khối sau phụ thuộc vị trí khối trước.

Scripted Expert Policy và các task script được kế thừa từ nền tảng; nhóm cấu
hình, tích hợp và kiểm chứng pipeline, không công bố thuật toán Task Planning
mới. Hành vi thao tác không được học từ dữ liệu và không phải VLA.

### 4.3. Domain Randomization

Hệ thống có hai mức Domain Randomization:

- **Task-level pose randomization:** vị trí và hướng của vật thể được lấy ngẫu
  nhiên trong task script. Ví dụ, lọ thuốc và tấm lót được sinh trong miền
  `x/y` xác định; ba khối trong `stack_blocks_three` được sinh ngẫu nhiên vị trí
  và góc quay quanh trục Z.
- **Config-level domain randomization:** `move_pillbottle_pad_panthera_single.yml`
  bật `random_background`, `cluttered_table` và `random_light`; cấu hình
  `stack_blocks_three_panthera.yml` tắt các yếu tố này và chỉ giữ randomization
  ở mức pose vật thể.

Seed search và fingerprint dữ liệu được dùng để tái lập điều kiện thực nghiệm.
Domain Randomization làm thay đổi điều kiện mô phỏng, không phải số liệu sai số
đo được của nhóm.

### 4.4. Task Verification

Task Verification hiện tại dựa trên trạng thái mô phỏng của vật thể và gripper,
không dựa trên hình ảnh:

- `move_pillbottle_pad` kiểm tra sai lệch vị trí lọ thuốc so với tấm lót theo
  X/Y, cao độ theo Z và trạng thái mở của gripper.
- `stack_blocks_three` kiểm tra vị trí tương đối của từng khối so với khối bên
  dưới, sai lệch cao độ và trạng thái mở của cả hai gripper.

Cơ chế kiểm chứng thuộc task script kế thừa; nhóm sử dụng và tích hợp vào
pipeline đánh giá. Các điều kiện cụ thể được trình bày tại mục 5.1 và 5.2. Cách kiểm chứng này
phù hợp với mô phỏng có ground-truth pose; phản hồi dựa trên vision và kiểm
chứng trong điều kiện nhiễu cảm biến là nội dung nghiên cứu tiếp theo.

### 4.5. Experimental Pipeline

Quy trình thực nghiệm gồm:

```text
Seed search
  → Scripted Expert rollout
  → check_success
  → lưu trajectory
  → replay data collection
  → HDF5 + RGB video + instruction + Joint Telemetry
  → Episode History
```

Mỗi lần thực thi được quản lý bằng Run ID và Episode ID. Dữ liệu được lưu theo
cấu trúc:

```text
RoboTwin/data/prompt_lab/<run-id>/
├── run.json
├── joint_samples.jsonl
└── <task>/<config>/
    ├── data/episodeN.hdf5
    ├── _traj_data/episodeN.pkl
    ├── video/episodeN*.mp4
    ├── instructions/episodeN.json
    ├── scene_info.json
    ├── seed.txt
    └── collection_manifest.json
```

HDF5 lưu trạng thái khớp, end-effector pose và action; `scene_info.json` lưu
thông tin scene; video lưu camera chính và camera cổ tay; instruction lưu mô tả
ngôn ngữ; Joint Telemetry lưu trạng thái khớp và gripper theo thời gian.
Pipeline này cung cấp Expert Demonstration cho nghiên cứu Robot Learning.

### 4.6. Experimental Interface

Giao diện RoboTwin Studio trong `webui/` là công cụ hỗ trợ quan sát camera,
Joint Telemetry và tái hiện Episode; giao diện không tham gia vào vòng điều
khiển và không phải đóng góp thuật toán Robotics. Chi tiết kỹ thuật tại
[`webui/README.md`](webui/README.md).

## 5. Kịch bản thao tác vật thể

Hai bài toán dưới đây được phân tích trực tiếp từ task script kế thừa. Các
thông số là cấu hình và điều kiện thành công trong mã nguồn, không phải số liệu
sai số thực nghiệm do nhóm đo được.

### 5.1. Pick-and-Place — move_pillbottle_pad

Tác vụ yêu cầu gắp lọ thuốc và đặt lên tấm lót. Nguồn:
[`move_pillbottle_pad.py`](RoboTwin/envs/move_pillbottle_pad.py); cấu hình
[`move_pillbottle_pad_panthera_single.yml`](RoboTwin/task_config/move_pillbottle_pad_panthera_single.yml)
và bản hai tay
[`move_pillbottle_pad_panthera.yml`](RoboTwin/task_config/move_pillbottle_pad_panthera.yml).

| Thông số | Giá trị trong source code |
| --- | --- |
| Khối lượng lọ thuốc | 0.05 kg (`set_mass(0.05)`) |
| Kích thước tấm lót | 80 × 80 mm (`half_size=[0.04, 0.04, 0.0005]`) |
| Khoảng cách Pre-grasp | 60 mm (`pre_grasp_dis=0.06`) |
| Dịch chuyển nâng vật | 50 mm (`move_by_displacement(z=0.05)`) |
| Sai lệch cho phép X/Y | 30 mm (`eps1=0.03`) |
| Sai lệch cho phép Z | 5 mm (`0.005`) |
| Trạng thái gripper | Mở khi kiểm chứng |

Trình tự thao tác: sinh ngẫu nhiên vị trí lọ và tấm lót → tiếp cận Pre-grasp →
gắp lọ → nâng 50 mm → di chuyển đến `functional_point` của tấm lót → đặt → kiểm
chứng.

Điều kiện thành công:

```text
|x_object - x_pad| < 0.03
|y_object - y_pad| < 0.03
|z_object - (0.741 + table_z_bias)| < 0.005
gripper_open = True
```

Trong cấu hình hai tay, cả hai gripper phải mở. Giá trị `0.741 + table_z_bias`
là cao độ tham chiếu của mặt bàn trong task script, không phải sai số đo được.

### 5.2. Sequential Manipulation — stack_blocks_three

Tác vụ yêu cầu xếp ba khối lập phương theo thứ tự, trong đó mục tiêu của khối
sau phụ thuộc vị trí khối trước. Nguồn:
[`stack_blocks_three.py`](RoboTwin/envs/stack_blocks_three.py); cấu hình hiện
có là bản hai tay
[`stack_blocks_three_panthera.yml`](RoboTwin/task_config/stack_blocks_three_panthera.yml),
không có cấu hình một tay.

| Thông số | Giá trị trong source code |
| --- | --- |
| Kích thước khối | 50 mm (`half_size=0.025`) |
| Khoảng cách Pre-grasp | 90 mm (`pre_grasp_dis=0.09`) |
| Dịch chuyển nâng vật | 70 mm (`move_by_displacement(z=0.07)`) |
| Khoảng lùi khi đặt | 50 mm (`pre_dis=0.05`) |
| Mục tiêu khối đầu | `[0, -0.13, 0.75 + table_z_bias]` |
| Mục tiêu khối sau | `functional_point` của khối trước |
| Sai lệch X/Y | 25 mm (`eps=[0.025, 0.025, 0.012]`) |
| Sai lệch Z | 12 mm (`eps=[0.025, 0.025, 0.012]`) |
| Trạng thái gripper | Cả hai gripper mở khi kiểm chứng |

Trình tự thao tác: gắp khối đỏ → đặt tại mục tiêu đầu → gắp khối xanh → đặt
lên khối đỏ → gắp khối lam → đặt lên khối xanh. Sau mỗi lần đặt, tay gắp được
nâng lên 70 mm trước khi chuyển sang khối tiếp theo.

Điều kiện thành công:

```text
|p2.x - p1.x| < 0.025
|p2.y - p1.y| < 0.025
|p2.z - (p1.z + 0.05)| < 0.012
|p3.x - p2.x| < 0.025
|p3.y - p2.y| < 0.025
|p3.z - (p2.z + 0.05)| < 0.012
left_gripper_open = True
right_gripper_open = True
```

Bài toán này có chiều sâu hơn Pick-and-Place đơn lẻ vì cần nhiều chuỗi chuyển
động liên tiếp và kiểm chứng vị trí tương đối giữa các vật thể. Việc chỉ có
cấu hình hai tay phản ánh phạm vi hỗ trợ hiện tại của tác vụ.

### 5.3. Thực nghiệm điều khiển robot trong điều kiện khởi tạo ngẫu nhiên

*Robotic Manipulation under Randomized Initial Conditions*

Thực nghiệm khảo sát khả năng thực thi tác vụ Pick-and-Place khi vị trí ban
đầu của vật thể và vị trí mục tiêu thay đổi.

Hệ thống cố định câu lệnh tác vụ và cấu hình robot Panthera-HT 6-DoF, sau đó
thực hiện năm trường hợp với các Random Seed khác nhau. Scripted Expert Policy
xác định trình tự thao tác; Motion Planner tính toán quỹ đạo chuyển động tương
ứng với trạng thái của từng môi trường.

Các vị trí khác nhau trong video đến từ seed và trạng thái mô phỏng, không
phải tọa độ trích xuất từ hình ảnh.

<p align="center">
  <img src="docs/assets/demo-seeds.gif" alt="Thực nghiệm điều khiển robot trong điều kiện khởi tạo ngẫu nhiên" width="720">
</p>

<p align="center">
  <em>Experimental Demonstration: cố định câu lệnh tác vụ và cấu hình, 5
  Random Seeds 0–4 làm thay đổi vị trí lọ thuốc và tấm lót; video dựng từ các
  lần chạy mô phỏng trên nền tảng RoboTwin 2.0 / Panthera-HT_RoboTwin, không
  phải số liệu đánh giá.</em><br>
  <a href="docs/assets/demo-seeds.mp4">Video đầy đủ (MP4, 42 giây)</a>
</p>

#### Thiết lập thực nghiệm

| Thông số | Thiết lập |
| --- | --- |
| Task | Move Pill Bottle to Pad (`move_pillbottle_pad`) |
| Instruction | `gắp lọ thuốc đặt lên tấm lót` |
| Robot | Panthera-HT 6-DoF |
| Configuration | Single-arm (`move_pillbottle_pad_panthera_single`) |
| Random Seed | 0, 1, 2, 3, 4 |
| Biến khảo sát | Object Pose Randomization · Target Pose Randomization |
| Control Policy | Scripted Expert Policy |
| Motion Planning | CuRobo / MPlib |
| Observation | Head Camera, Wrist Camera |
| Proprioception | Joint State, Gripper State |

#### Mục đích nghiên cứu

Thực nghiệm cung cấp cơ sở khảo sát khả năng thích ứng của phương pháp điều
khiển với các trạng thái khởi tạo khác nhau, đồng thời tạo ra các Expert
Demonstration đa dạng về vị trí vật thể và chuyển động robot.

Dữ liệu thu thập được sử dụng làm cơ sở xây dựng tập dữ liệu phục vụ Imitation
Learning và Vision-Language-Action trong các nghiên cứu tiếp theo. Đây là định
hướng khai thác dữ liệu, chưa phải kết quả huấn luyện mô hình.

### 5.4. Thực nghiệm đa dạng tác vụ Robotic Manipulation

Các kịch bản được lựa chọn nhằm khảo sát khả năng điều khiển robot trên những
dạng thao tác có đặc điểm động học và ràng buộc vật lý khác nhau.

**Pick-and-Place Manipulation.** Gắp và di chuyển vật thể đến vị trí mục tiêu
thông qua chuỗi thao tác Grasp, Lift, Transfer và Place. Đánh giá độ chính xác
đặt vật và khả năng lập kế hoạch chuyển động.

**Articulated Object Manipulation.** Tương tác với vật thể có khớp chuyển
động, cụ thể là thao tác mở cửa lò vi sóng. Đánh giá chuyển động dưới ràng
buộc cơ học của vật thể.

**Bimanual Manipulation.** Phối hợp hai cánh tay robot để thực hiện thao tác
gắp hai vật thể. Đánh giá phối hợp chuyển động và mở rộng không gian trạng
thái robot.

Video dưới đây sử dụng dữ liệu thực tế từ repository của nhóm, không dùng hình
ảnh minh họa bên ngoài.

<p align="center">
  <img src="docs/assets/demo-tasks.gif" alt="Pick-and-Place Manipulation, Articulated Object Manipulation và Bimanual Manipulation" width="640">
</p>

<p align="center">
  <em>Video thực tế: Pick-and-Place Manipulation, Articulated Object
  Manipulation và Bimanual Manipulation; dựng từ các lần chạy mô phỏng của
  nhóm, không phải số liệu đánh giá.</em><br>
  <a href="docs/assets/demo.mp4">Video đầy đủ (MP4, 30 giây)</a>
</p>

#### Đặc tả các kịch bản thực nghiệm

| Kịch bản | Phương pháp | Cấu hình | Tiêu chí kiểm chứng |
| --- | --- | --- | --- |
| Move Pill Bottle to Pad | Pick-and-Place Manipulation | Single-arm | Sai lệch vị trí đặt vật |
| Open Microwave | Articulated Object Manipulation | Single-arm | Góc mở cửa đạt ngưỡng |
| Pick Two Bottles | Bimanual Manipulation | Dual-arm | Vị trí và cao độ của hai vật thể |

### 5.5. Liên hệ giữa video thực nghiệm và Robot Learning

```mermaid
flowchart TB
    A["Robotic Manipulation Experiments<br/>Scripted Expert Policy · Motion Planning · Physics Simulation"]
    B["Visual Observation<br/>RGB Camera"]
    C["Proprioception<br/>Joint & Gripper State"]
    D["Language Instruction<br/>Câu lệnh tác vụ"]
    E["Expert Action<br/>Joint Target · Trajectory"]
    F["Multimodal Dataset<br/>State–Action Alignment · Episode · Timestamp"]
    G["Robot Learning<br/>ACT · Diffusion Policy · SmolVLA"]
    H["Learned Policy Evaluation<br/>Task Success Rate · Generalization · Closed-loop Control"]
    A --> B
    A --> C
    A --> D
    A --> E
    B --> F
    C --> F
    D --> F
    E --> F
    F --> G
    G --> H
    H -.-> A
```

Video không chỉ là minh chứng robot chạy được mà còn thể hiện quá trình sinh
dữ liệu chuyển động phục vụ Robot Learning: quan sát thị giác, proprioception,
instruction, Expert Action và Multimodal Dataset.

Sơ đồ trên là định hướng khai thác dữ liệu; repository chưa huấn luyện ACT,
Diffusion Policy hoặc SmolVLA và chưa có learned policy được đánh giá.

## 6. Thiết lập và vận hành hệ thống

Quy trình thiết lập môi trường chi tiết tại
[`docs/INSTALLATION.md`](docs/INSTALLATION.md).

Từ thư mục gốc repository, khởi động web server hỗ trợ thực nghiệm:

```bash
cd webui
ROBOTWIN_DATA_DIR=../RoboTwin/data \
ROBOTWIN_REPO=../RoboTwin \
python3 server.py --host 127.0.0.1 --port 8800
```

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

Mỗi thời điểm chỉ chạy một Episode; GPU cần tối thiểu 4096 MiB VRAM trống.
Hướng dẫn cài đặt, dependency và xử lý sự cố nằm trong tài liệu cài đặt.

## 7. Đánh giá thực nghiệm

### 7.1. Thiết kế thực nghiệm

Thiết kế thực nghiệm hướng tới bốn câu hỏi:

- **RQ1:** Keyword-based Task Mapping có chọn đúng task/config/arm từ câu lệnh
  tiếng Việt và tiếng Anh không?
- **RQ2:** Scripted Expert Policy có hoàn thành tác vụ trong điều kiện vật thể
  được sinh ngẫu nhiên không?
- **RQ3:** Điều kiện `check_success()` của từng task script có được thỏa mãn
  sau khi thực thi không?
- **RQ4:** Dữ liệu thực nghiệm có đầy đủ và tái lập được theo seed không?

Các biến thực nghiệm chính:

| Nhóm | Biến |
| --- | --- |
| Biến độc lập | Tác vụ, cấu hình tay, seed, vị trí vật thể, Domain Randomization |
| Biến phụ thuộc | Task Mapping Accuracy, Task Success Rate, Planning Success Rate, Execution Time, Data Completeness |
| Biến kiểm soát | Mô hình Panthera-HT, planner, task config, timeout, phiên bản simulator |

Quy trình:

1. Chọn task/config/arm và ghi nhận câu lệnh đầu vào.
2. Đặt seed cố định hoặc để collector tìm seed; ghi lại seed thực tế.
3. Chạy Scripted Expert Policy; ghi nhận mọi lần thử, kể cả lần thất bại.
4. Kiểm tra `check_success()` và lưu lý do nếu thất bại.
5. Thu thập HDF5, video, instruction, trajectory và Joint Telemetry.
6. Lặp lại với 10 seed cho mỗi tác vụ trong giai đoạn sơ bộ.

Collector hiện có cơ chế tự tìm seed thành công. Vì vậy, khi tính Success Rate
phải thống kê cả những lần thử thất bại, không chỉ đếm các Episode đã được lưu.
Baseline sử dụng ground-truth pose từ simulator; chưa có Visual Perception
trong vòng đánh giá.

### 7.2. Kiểm thử đã triển khai và đặc tả Test Case

Bộ core định nghĩa bốn Test Case:

| Mã | Kịch bản | Nội dung đánh giá | Robot | Timeout |
| --- | --- | --- | --- | --- |
| TC01 | Move Pill Bottle to Pad | Pick-and-Place, độ chính xác đặt vật | Single-arm | 600 s |
| TC02 | Place A to B (Right) | Spatial Reasoning, quan hệ vị trí | Single-arm | 900 s |
| TC03 | Open Microwave | Articulated Object Manipulation | Single-arm | 900 s |
| TC04 | Pick Two Bottles | Bimanual Manipulation | Dual-arm | 900 s |

#### TC01 — Pick-and-Place

| Thuộc tính | Nội dung |
| --- | --- |
| Task ID | `move_pillbottle_pad` |
| Câu lệnh | `gắp lọ thuốc đặt lên tấm lót` |
| Cấu hình | `move_pillbottle_pad_panthera_single` |
| Robot | Panthera-HT 6-DoF, một tay |
| Đối tượng | Lọ thuốc và tấm lót |
| Camera | Head Camera, Wrist Camera |
| Phương pháp | Scripted Expert Policy |
| Dữ liệu | RGB, Joint State, Gripper State, Trajectory |
| Timeout | 600 s |

Điều kiện thành công:

```text
|x_o - x_g| < 0.03 m
|y_o - y_g| < 0.03 m
|z_o - z_ref| < 0.005 m
gripper_open = True
```

Trong đó `z_ref = 0.741 + table_z_bias`; cấu hình hai tay yêu cầu cả hai
gripper mở. Nguồn:
[`move_pillbottle_pad.py`](RoboTwin/envs/move_pillbottle_pad.py).

#### TC02 — Spatial Relation Manipulation

| Thuộc tính | Nội dung |
| --- | --- |
| Task ID | `place_a2b_right` |
| Câu lệnh | `chuyển vật sang bên phải` |
| Cấu hình | `place_a2b_right_panthera_single` |
| Robot | Panthera-HT 6-DoF, một tay |
| Đối tượng | Vật A và vật B |
| Camera | Head Camera, Wrist Camera |
| Phương pháp | Scripted Expert Policy |
| Dữ liệu | RGB, Joint State, Gripper State, Trajectory |
| Timeout | 900 s |

Điều kiện thành công:

```text
x_A > x_B
0.08 < ||p_A,xy - p_B,xy|| < 0.20 m
|y_A - y_B| < 0.05 m
left_gripper_open = True
right_gripper_open = True
```

Task script đặt mục tiêu tại `x_B + 0.13 m`. Khoảng cách 80–200 mm dùng bất
đẳng thức ngặt, không gồm hai biên. Tọa độ vật thể do simulator cung cấp; chưa
phải kết quả nhận thức thị giác. Nguồn:
[`place_a2b_right.py`](RoboTwin/envs/place_a2b_right.py).

#### TC03 — Articulated Object Manipulation

| Thuộc tính | Nội dung |
| --- | --- |
| Task ID | `open_microwave` |
| Câu lệnh | `mở lò vi sóng` |
| Cấu hình | `open_microwave_panthera_single` |
| Robot | Panthera-HT 6-DoF, một tay |
| Đối tượng | Lò vi sóng có khớp cửa |
| Camera | Head Camera, Wrist Camera |
| Phương pháp | Scripted Expert Policy |
| Dữ liệu | RGB, Joint State, Gripper State, Trajectory |
| Timeout | 900 s |

Điều kiện thành công:

```text
q_door >= 0.6 * q_max
```

`q_max` là giới hạn trên của khớp cửa; `check_success(target=0.6)` là ngưỡng
được dùng trong task script. Nguồn:
[`open_microwave.py`](RoboTwin/envs/open_microwave.py).

#### TC04 — Bimanual Manipulation

| Thuộc tính | Nội dung |
| --- | --- |
| Task ID | `pick_dual_bottles` |
| Câu lệnh | `nhặt hai chai` |
| Cấu hình | `pick_dual_bottles_panthera` |
| Robot | Hai cánh tay Panthera-HT |
| Joint State | 12 góc khớp và 2 trạng thái Gripper |
| Camera | Head, Left Wrist, Right Wrist |
| Phương pháp | Scripted Expert Policy |
| Dữ liệu | RGB, Joint State, Gripper State, Trajectory |
| Timeout | 900 s |

Điều kiện thành công:

```text
|x1 - x1_target| < 0.10 m
|y1 - y1_target| < 0.10 m
|x2 - x2_target| < 0.10 m
|y2 - y2_target| < 0.10 m
z1 > 0.89 m
z2 > 0.89 m
```

Sai lệch X/Y là 100 mm theo từng trục cho mỗi chai; cao độ Functional Point
phải lớn hơn 0.89 m. `check_success()` không kiểm tra trạng thái mở của
gripper; hai trạng thái gripper là dữ liệu thu thập. Nguồn:
[`pick_dual_bottles.py`](RoboTwin/envs/pick_dual_bottles.py).

Các ngưỡng trên được lấy từ task script hiện có, không phải thông số đo được
hoặc tiêu chuẩn độ chính xác mới do nhóm đặt ra.

Bộ test định nghĩa **8 Resolution Tests** cho ánh xạ câu lệnh tiếng Việt và
tiếng Anh, cùng **4 Simulation Test Cases**. Đây là số lượng trường hợp được
định nghĩa, không phải số lượng test đã PASS. Mỗi Simulation Test Case kiểm
tra trạng thái Episode hoàn thành, task/config/arm, `run.json`,
`collection_manifest`, video, HDF5, instruction, Joint Telemetry và Episode
API.

Lần chạy gần nhất ngày 2026-11-30 ghi nhận 8/8 Resolution Tests và 4/4
Simulation Test Cases đạt; báo cáo nằm trong `webui/tests/reports/`. Chưa chạy
lại thực nghiệm sau thay đổi tài liệu.

### 7.3. Khung chỉ tiêu và công thức đánh giá

| Chỉ tiêu | Công thức | Trạng thái |
| --- | --- | --- |
| Task Mapping Accuracy | `N_correct / N_prompts` | Đã đo qua 8 Resolution Tests |
| Task Success Rate | `N_success / N_attempts` | Đo trong 4 Simulation Test Cases, hiện 1 Episode/case |
| Planning Success Rate | `N_plan_success / N_plan_requests` | Đề xuất |
| Grasp Success Rate | `N_grasp_success / N_grasp_attempts` | Đề xuất |
| Execution Time | `(1/N) * Σ t_i` | Đo được thời gian từng Episode; chưa tổng hợp thống kê |
| End-effector Pose Error | `‖p_ee - p_target‖` | Đề xuất |
| Object Localization Error | `‖p_est - p_gt‖` | Đề xuất |
| Safety Constraint Violation Rate | `N_violation / N_episodes` | Đề xuất |
| Recovery Rate | `N_recovered / N_failures` | Đề xuất |

Các phép đo cần được thực hiện trên những kịch bản có cấu hình và seed được
ghi nhận nhằm bảo đảm khả năng tái lập của thực nghiệm. Task Mapping Accuracy
và Task Success Rate đã có trong bộ core; các chỉ tiêu còn lại thuộc khung đề
xuất và chưa được đo trong phiên bản hiện tại.

### 7.4. Kiểm thử mở rộng và thiết kế đối chứng

| Mã | Thực nghiệm | Mục tiêu | Thiết kế/đo lường |
| --- | --- | --- | --- |
| EX01 | Repeatability | Khả năng tái lập chuyển động khi giữ nguyên seed và cấu hình | Lặp N lần với cùng seed; đo Success Rate và độ lệch quỹ đạo |
| EX02 | Generalization | Khả năng thực thi khi thay đổi vị trí vật thể | Dịch vị trí vật thể trong và ngoài miền huấn luyện; đo Success Rate |
| EX03 | Domain Randomization | Ảnh hưởng của nền, ánh sáng và vật thể phụ | Bật/tắt từng yếu tố; so sánh Success Rate và Execution Time |
| EX04 | Collision & Joint Limits | Khả năng tuân thủ ràng buộc an toàn | Ghi nhận va chạm và vi phạm giới hạn khớp; đo Safety Violation Rate |
| EX05 | Error Recovery | Khả năng phục hồi khi lập kế hoạch hoặc gắp vật thất bại | Tiêm lỗi planning/grasp; đo Recovery Rate |

Các thực nghiệm EX01–EX05 là thiết kế đề xuất, chưa được triển khai hoặc chạy
để xác nhận kết quả. Video tại mục 5.3 minh họa cố định câu lệnh tác vụ với 5
Random Seeds khác nhau; đây là minh họa định tính cho EX02, chưa phải phép đo
Generalization.

### 7.5. Kiểm thử dữ liệu và Learned Policy

| Mã | Kiểm thử | Tiêu chí đánh giá | Trạng thái |
| --- | --- | --- | --- |
| DS01 | Dataset Schema | Đúng kích thước State–Action: 7D cho một tay, 14D cho hai tay | Đề xuất |
| DS02 | Temporal Alignment | Đồng bộ timestamp giữa Camera, State và Action | Đề xuất |
| DS03 | Action Integrity | Nhãn hành động hợp lệ và nằm trong giới hạn | Đề xuất |
| DS04 | Episode Integrity | Đầy đủ HDF5, video, instruction và Joint Telemetry | Đề xuất |
| DS05 | Train/Test Split | Không rò rỉ dữ liệu giữa các tập | Đề xuất |
| ML01 | Offline Inference | Sai số dự đoán hành động | Đề xuất |
| ML02 | Closed-loop Rollout | Khả năng thực thi trong simulator | Đề xuất |
| ML03 | Ablation Study | Ảnh hưởng của từng phương thức đầu vào | Đề xuất |

Repository chưa có VLA/SmolVLA được huấn luyện hoặc mô hình Panthera đã huấn
luyện; các kiểm thử DS01–DS05 và ML01–ML03 là thiết kế đề xuất cho giai đoạn
Robot Learning, chưa được triển khai hoặc chạy để xác nhận kết quả.

### 7.6. Biểu mẫu ghi nhận kết quả

| Test case | Số lần thử | Thành công | Thất bại | Success Rate | Mean Time |
| --- | --- | --- | --- | --- | --- |
| TC01 | — | — | — | — | — |
| TC02 | — | — | — | — | — |
| TC03 | — | — | — | — | — |
| TC04 | — | — | — | — | — |

Đề xuất bắt đầu với 10 seed cho mỗi tác vụ trong giai đoạn thực nghiệm sơ bộ,
sau đó mở rộng số lượng mẫu. Cần thống kê cả những lần thử thất bại, không chỉ
đếm các Episode thành công đã được lưu.

### 7.7. Thực thi bộ kiểm thử

```bash
cd webui

# Liệt kê các test case
python3 tests/run_sim_tests.py --list

# Kiểm thử xử lý ngôn ngữ
python3 tests/run_sim_tests.py --suite core --resolve-only

# Kiểm thử Pick-and-Place
python3 tests/run_sim_tests.py --suite core --case move_pillbottle_pad --seed 0

# Kiểm thử toàn bộ
python3 tests/run_sim_tests.py --suite core
```

Yêu cầu: web server Studio đang chạy tại `http://127.0.0.1:8800`, không có
Episode khác đang thực thi và GPU đạt preflight. Runner hiện chạy một Episode
cho mỗi Simulation Test Case; thiết kế 10 seed cho mỗi tác vụ thuộc giai đoạn
thực nghiệm mở rộng. Chi tiết tại [`webui/tests/README.md`](webui/tests/README.md).

## 8. Định hướng nghiên cứu

- Tích hợp Visual Perception để định vị vật thể và cung cấp thông tin cho
  Task Planning, thay vì chỉ dùng ground-truth pose trong mô phỏng.
- Xây dựng Task Planning có cấu trúc và tham số hóa các ràng buộc không gian
  (trái/phải, trên/dưới, vị trí tương đối).
- Nghiên cứu phản hồi cấp tác vụ dựa trên trạng thái robot và vật thể, tiến tới
  Closed-loop Control thay vì chỉ kiểm chứng sau khi kết thúc.
- Huấn luyện và đánh giá Vision-Language-Action (VLA) trên Expert
  Demonstration, bao gồm SmolVLA; đánh giá zero-shot, Fine-tuning và dự đoán
  Action Chunk từ hình ảnh, ngôn ngữ và trạng thái robot.
- Mở rộng cấu hình hai tay sau khi hoàn thiện baseline một tay.
- Bổ sung Safety Constraint Checking trước khi gửi lệnh điều khiển.
- Nghiên cứu Sim-to-Real sau khi hoàn thiện mô phỏng và khung đánh giá.
- Mở rộng khung đánh giá thành benchmark với các chỉ số tại mục 7.3.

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

- Mã nguồn Natural Language Control:
  [`webui/prompt_catalog.py`](webui/prompt_catalog.py).
- [RoboTwin 2.0 repository](https://github.com/RoboTwin-Platform/RoboTwin) —
  simulator, Scripted Expert Policy và Domain Randomization.
- [Panthera-HT_RoboTwin repository](https://github.com/HighTorque-Robotics/Panthera-HT_RoboTwin)
  — mô hình Panthera 6-DoF, cấu hình tác vụ và embodiment.
- Mô hình robot:
  [`panthera_6dof.urdf`](RoboTwin/assets/embodiments/panthera-6dof/panthera_6dof.urdf),
  [`panthera_6dof.srdf`](RoboTwin/assets/embodiments/panthera-6dof/panthera_6dof.srdf),
  [`config.yml`](RoboTwin/assets/embodiments/panthera-6dof/config.yml),
  [`curobo.yml`](RoboTwin/assets/embodiments/panthera-6dof/curobo.yml),
  [`collision_panthera.yml`](RoboTwin/assets/embodiments/panthera-6dof/collision_panthera.yml).
- Task script:
  [`move_pillbottle_pad.py`](RoboTwin/envs/move_pillbottle_pad.py),
  [`stack_blocks_three.py`](RoboTwin/envs/stack_blocks_three.py).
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

Nhóm N07 phát triển lớp điều phối ngôn ngữ, quy trình thực nghiệm, công cụ kiểm
thử, giao diện hỗ trợ và tài liệu tiếng Việt. Xem [`LICENSE`](LICENSE) và tài
liệu của từng dự án gốc để biết điều kiện sử dụng.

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
| Pick-and-Place | Gắp và đặt vật thể |
| Sequential Manipulation | Chuỗi thao tác phụ thuộc trạng thái |
| Grasp Pose | Tư thế gắp |
| Pre-grasp | Tư thế tiếp cận trước khi gắp |
| Task Verification | Kiểm chứng hoàn thành tác vụ |
