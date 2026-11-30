# Cài đặt môi trường RoboTwin Studio

Tài liệu này mô tả môi trường tham chiếu đã dùng để chạy RoboTwin Studio:
Python 3.10.20, PyTorch 2.7.1 + CUDA 12.8, SAPIEN 3.0.0b1, MPlib 0.2.1 và
CuRobo 0.7.8. Các phiên bản bám theo hướng dẫn của Panthera-HT_RoboTwin
upstream; không tự ý nâng cấp dependency khi chưa kiểm chứng.

> **Lưu ý:** các lệnh dưới đây phản ánh môi trường tham chiếu và README upstream.
> Chưa chạy lại toàn bộ quy trình trên một máy mới. Nếu có khác biệt, README và
> script cài đặt của upstream là nguồn đối chiếu chính.

## 1. Yêu cầu hệ thống

- Linux x86_64, NVIDIA GPU có driver tương thích CUDA 12.8.
- `git`, `unzip`; Vulkan loader (`libvulkan1`) cho SAPIEN.
- FFmpeg để mã hóa video.
- Conda hoặc Miniconda.
- Dung lượng trống cho asset RoboTwin, môi trường Conda và dữ liệu ghi ra.
- Nên có ít nhất 8 GB VRAM; Studio preflight yêu cầu tối thiểu 4096 MiB trống
  trước khi bắt đầu một job.

Kiểm tra nhanh:

```bash
nvidia-smi
command -v git
command -v unzip
command -v ffmpeg
nvcc --version || true
```

`nvidia-smi` hiển thị phiên bản CUDA tương thích của driver, không thay thế cho
phiên bản `nvcc` dùng để biên dịch CuRobo.

## 2. Lấy mã nguồn

```bash
git clone <repo-url> robotwin-studio
cd robotwin-studio

export REPO_ROOT="$(pwd)"
export ROBOTWIN_DIR="$REPO_ROOT/RoboTwin"
```

Mọi lệnh cài đặt simulator bên dưới chạy trong `RoboTwin/`:

```bash
cd "$ROBOTWIN_DIR"
```

## 3. Tạo môi trường RoboTwin

### 3.1. Conda và Python

```bash
conda create -n RoboTwin python=3.10.20 -y
conda activate RoboTwin
python --version
```

Nếu Conda báo lỗi điều khoản dịch vụ của kênh mặc định, dùng conda-forge với
`--override-channels` thay vì chấp nhận thay đổi phiên bản:

```bash
conda create -n RoboTwin --override-channels -c conda-forge python=3.10.20 -y
```

FFmpeg chỉ cần cài nếu `command -v ffmpeg` không có kết quả:

```bash
conda install -y -c conda-forge ffmpeg=7
```

### 3.2. PyTorch và CUDA compiler

```bash
python -m pip install torch==2.7.1 torchvision==0.22.1 \
  --index-url https://download.pytorch.org/whl/cu128

python -c "import torch; print(torch.__version__, torch.version.cuda, torch.cuda.is_available())"
```

CuRobo biên dịch CUDA extension, nên `nvcc` phải khớp CUDA 12.8 của PyTorch.
Nếu `nvcc --version` không có hoặc không phải 12.8, cài compiler trong Conda:

```bash
conda install -y -c nvidia/label/cuda-12.8.0 cuda-compiler=12.8
hash -r
nvcc --version
```

Đặt compiler của môi trường lên trước PATH khi build:

```bash
export CUDA_HOME="$CONDA_PREFIX"
export PATH="$CONDA_PREFIX/bin:$PATH"
```

### 3.3. Dependency Python

```bash
python -m pip install \
  numpy==1.26.4 scipy==1.10.1 sapien==3.0.0b1 mplib==0.2.1 \
  transforms3d==0.4.2 trimesh==4.4.3 open3d==0.18.0 \
  gymnasium==0.29.1 toppra==0.6.9 h5py==3.16.0 \
  opencv-python==4.11.0.86 imageio==2.34.2 \
  Pillow==11.3.0 PyYAML==6.0.3 huggingface-hub==0.25.0 \
  warp-lang==1.12.0 setuptools==69.5.1 setuptools-scm==10.2.1 \
  wheel==0.47.0 ninja==1.13.0
```

`open3d` phải có mặt vì module camera import trực tiếp khi khởi động.
PyTorch3D chỉ cần cho point cloud/DP3; nếu không cài, dòng
`missing pytorch3d` trong log là bình thường.

### 3.4. CuRobo 0.7.8

Panthera hiện dùng source CuRobo đặt tại `envs/curobo` và cài editable:

```bash
test -d envs/curobo/.git || \
git clone --branch v0.7.8 --depth 1 \
  https://github.com/NVlabs/curobo.git envs/curobo

test "$(git -C envs/curobo rev-parse HEAD)" = \
  "d64c4b005459db10c5dd867d8b30a87d5bda9bdb"

python -m pip install -e envs/curobo --no-build-isolation
```

### 3.5. SAPIEN và MPlib compatibility patches

Áp dụng các patch đi kèm quy trình cài RoboTwin upstream:

```bash
SAPIEN_LOCATION=$(python -m pip show sapien | awk '/^Location:/{print $2}')/sapien
sed -i -E \
  's/("r")(\))( as)/\1, encoding="utf-8") as/g' \
  "$SAPIEN_LOCATION/wrapper/urdf_loader.py"

MPLIB_LOCATION=$(python -m pip show mplib | awk '/^Location:/{print $2}')/mplib
sed -i -E \
  's/(if np.linalg.norm\(delta_twist\) < 1e-4 )(or collide )(or not within_joint_limit:)/\1\3/g' \
  "$MPLIB_LOCATION/planner.py"
```

Không chạy `bash script/_install.sh` như một quy trình cài đặt đầy đủ: script
upstream có thể cài dependency khác phiên bản và clone lại `envs/curobo`.

### 3.6. Kiểm tra dependency

```bash
python -c "import torch, sapien, mplib, curobo, open3d, cv2, h5py, toppra; print(torch.__version__, torch.version.cuda, torch.cuda.is_available(), curobo.__version__)"
python -m pip show nvidia-curobo | grep -E "Version|Editable project location"
ffmpeg -version
python -m pip check
```

## 4. Tải asset

Từ thư mục `RoboTwin/`:

```bash
command -v unzip
bash script/_download_assets.sh
```

Script tải và giải nén asset; không giải nén thủ công lại các file zip.
Panthera cần tối thiểu:

```text
assets/embodiments/panthera-6dof/
├── panthera_6dof.urdf
├── panthera_6dof.srdf
├── config.yml
├── curobo.yml
├── collision_panthera.yml
└── meshes/
```

Kiểm tra nhanh:

```bash
test -f assets/embodiments/panthera-6dof/panthera_6dof.urdf
test -f assets/embodiments/panthera-6dof/panthera_6dof.srdf
test -f assets/embodiments/panthera-6dof/config.yml
test -f assets/embodiments/panthera-6dof/curobo.yml
test -d assets/embodiments/panthera-6dof/meshes
```

## 5. Chạy thử simulator

### 5.1. Thu thập một episode

Từ thư mục `RoboTwin/`:

```bash
conda activate RoboTwin
python -u script/collect_data.py \
  move_pillbottle_pad \
  move_pillbottle_pad_panthera_single
```

Bản hai tay:

```bash
python -u script/collect_data.py \
  move_pillbottle_pad \
  move_pillbottle_pad_panthera
```

Dữ liệu nằm trong `data/<task>/<config>/`. Với prompt lab, dữ liệu nằm trong
`data/prompt_lab/<run-id>/`.

### 5.2. Phát lại một episode

```bash
python script/replay_data.py \
  data/move_pillbottle_pad/move_pillbottle_pad_panthera_single/data/episode0.hdf5
```

Giữ HDF5, `_traj_data/episodeN.pkl` và `seed.txt` cùng episode khi phát lại.

## 6. Chạy RoboTwin Studio WebUI

Từ thư mục gốc repository:

```bash
cd webui

ROBOTWIN_DATA_DIR=../RoboTwin/data \
ROBOTWIN_REPO=../RoboTwin \
python3 server.py --host 127.0.0.1 --port 8800
```

Mở `http://127.0.0.1:8800/`. Nếu truy cập từ máy khác, dùng SSH port-forward
thay vì mở công khai IP nội bộ.

Có thể dùng biến môi trường tương đương:

```bash
export ROBOTWIN_DATA_DIR="$REPO_ROOT/RoboTwin/data"
export ROBOTWIN_REPO="$REPO_ROOT/RoboTwin"
cd "$REPO_ROOT/webui"
python3 server.py --host 127.0.0.1 --port 8800
```

Server dùng Python stdlib; không cần cài thêm web framework.

### 6.1. Ghi dữ liệu bằng script

Từ thư mục `webui/`:

```bash
ROBOTWIN_DIR=../RoboTwin \
ROBOTWIN_ENV_DIR="${ROBOTWIN_ENV_DIR:-$HOME/.conda/envs/RoboTwin}" \
./record.sh --task move_pillbottle_pad --episodes 1
```

## 7. Kiểm thử

Từ thư mục `webui/`:

```bash
python3 tests/run_sim_tests.py --suite core --resolve-only
python3 tests/run_sim_tests.py --suite core
```

Bộ core chạy 4 môi trường và kiểm tra video, HDF5, instruction, dữ liệu khớp,
episode API. Test ghi thêm dữ liệu vào `RoboTwin/data/prompt_lab/`; xem
[`../webui/tests/README.md`](../webui/tests/README.md).

## 8. Sự cố thường gặp

### `nvcc` và PyTorch lệch phiên bản

```bash
nvcc --version
python -c "import torch; print(torch.version.cuda)"
```

Hai giá trị phải cùng CUDA 12.8. Cài `cuda-compiler=12.8` trong env và đặt
`$CONDA_PREFIX/bin` trước PATH; không sửa số phiên bản trong source.

### `left_planner` hoặc `right_planner` không tồn tại

Thường là planner khởi tạo thất bại do hết VRAM, không phải lỗi thuộc tính.
Kiểm tra GPU bằng `nvidia-smi`, chờ process khác giải phóng VRAM rồi chạy lại.
Studio cũng fail-fast khi phát hiện lỗi này.

### `missing pytorch3d`

Đây là cảnh báo dự kiến với cấu hình RGB mặc định. Chỉ cài PyTorch3D khi cần
point cloud/DP3.

### Lỗi Vulkan/SAPIEN

Kiểm tra driver NVIDIA, Vulkan loader và asset Panthera. Không cài
`mesa-vulkan-drivers` trên máy NVIDIA chỉ để chạy mặc định.

### OpenCV/numpy

Giữ `numpy==1.26.4` và `opencv-python==4.11.0.86`. Nếu `pip check` báo xung đột
với OpenCV 5, gỡ bản OpenCV sai thay vì nâng numpy.

### GPU đang được chia sẻ

Studio từ chối job nếu còn dưới 4096 MiB VRAM. Đây là bảo vệ để tránh khởi tạo
planner dở dang; đợi GPU trống rồi chạy lại.

## 9. Ghi công

Quy trình cài đặt dựa trên hướng dẫn của
[Panthera-HT_RoboTwin](https://github.com/HighTorque-Robotics/Panthera-HT_RoboTwin)
và [RoboTwin 2.0](https://github.com/RoboTwin-Platform/RoboTwin). Giữ nguyên
giấy phép và ghi công của các dự án upstream.
