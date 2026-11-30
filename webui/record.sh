#!/usr/bin/env bash
# Ghi episode mô phỏng RoboTwin (mỗi episode có MP4 camera chính + cổ tay).
#
# Cách dùng:
#   ./record.sh                                  # 1 lượt, move_pillbottle_pad (một tay)
#   ./record.sh --episodes 3                     # 3 lượt
#   ./record.sh --task stack_blocks_two          # tác vụ một tay khác
#   ./record.sh --task move_pillbottle_pad --config move_pillbottle_pad_panthera   # hai tay
#   ./record.sh --gpu 0                          # chọn GPU
#
# Video lưu ở <RoboTwin>/data/<task>/<config>/video/ và tự hiện trong
# lịch sử tại http://<host>:8800/.
set -euo pipefail

EPISODES=1
TASK=move_pillbottle_pad
CONFIG=""
GPU="${CUDA_VISIBLE_DEVICES:-0}"
ENV_DIR="${ROBOTWIN_ENV_DIR:-/home/aclab/.conda/envs/RoboTwin}"
REPO_DIR="${ROBOTWIN_DIR:-/home/aclab/blong/Panthera-HT_RoboTwin/RoboTwin}"
ROOT=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    -n|--episodes) EPISODES="$2"; shift 2 ;;
    -t|--task)     TASK="$2"; shift 2 ;;
    -c|--config)   CONFIG="$2"; shift 2 ;;
    -g|--gpu)      GPU="$2"; shift 2 ;;
    -r|--root)     ROOT="$2"; shift 2 ;;
    -h|--help)     sed -n '2,12p' "$0"; exit 0 ;;
    *) echo "Tham số không hợp lệ: $1" >&2; exit 2 ;;
  esac
done

if [[ -z "$CONFIG" ]]; then
  CONFIG="${TASK}_panthera_single"
fi

if [[ ! -x "$ENV_DIR/bin/python" ]]; then
  echo "Không tìm thấy môi trường RoboTwin tại $ENV_DIR" >&2
  exit 1
fi
if [[ ! -f "$REPO_DIR/task_config/$CONFIG.yml" ]]; then
  # collect_data.py derives <task>_panthera_single at runtime from
  # <task>_panthera.yml when no explicit single-arm file exists.
  if [[ "$CONFIG" == "${TASK}_panthera_single" && -f "$REPO_DIR/task_config/${TASK}_panthera.yml" ]]; then
    :
  else
    echo "Không tìm thấy cấu hình tác vụ: $REPO_DIR/task_config/$CONFIG.yml" >&2
    echo "Các cấu hình có sẵn:" >&2
    ls "$REPO_DIR/task_config" | grep -E '\.yml$' | grep -v '^_' | sed 's/\.yml$//' | sed 's/^/  /' >&2
    exit 1
  fi
fi

export PATH="$ENV_DIR/bin:$PATH"
export CUDA_HOME="$ENV_DIR"
export CUDA_VISIBLE_DEVICES="$GPU"
export PYTHONWARNINGS="ignore::UserWarning"

cd "$REPO_DIR"
echo "Đang ghi $EPISODES lượt: tác vụ=$TASK cấu hình=$CONFIG GPU=$GPU${ROOT:+ root=$ROOT}"
CMD=(python -u script/collect_data.py "$TASK" "$CONFIG" --episode-num "$EPISODES")
if [[ -n "$ROOT" ]]; then
  CMD+=(--save-path "$ROOT")
fi
exec "${CMD[@]}"
