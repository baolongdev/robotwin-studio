#!/usr/bin/env bash
# Record RoboTwin simulation episodes (head + wrist MP4 per episode).
#
# Usage:
#   ./record.sh                                  # 1 episode, move_pillbottle_pad (single arm)
#   ./record.sh --episodes 3                     # 3 episodes
#   ./record.sh --task stack_blocks_two          # another single-arm task
#   ./record.sh --task move_pillbottle_pad --config move_pillbottle_pad_panthera   # dual arm
#   ./record.sh --gpu 0                          # pick GPU
#
# Videos land in <RoboTwin>/data/<task>/<config>/video/ and show up in the
# gallery (http://<host>:8800/) automatically.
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
    *) echo "Unknown argument: $1" >&2; exit 2 ;;
  esac
done

if [[ -z "$CONFIG" ]]; then
  CONFIG="${TASK}_panthera_single"
fi

if [[ ! -x "$ENV_DIR/bin/python" ]]; then
  echo "RoboTwin env not found at $ENV_DIR" >&2
  exit 1
fi
if [[ ! -f "$REPO_DIR/task_config/$CONFIG.yml" ]]; then
  # collect_data.py derives <task>_panthera_single at runtime from
  # <task>_panthera.yml when no explicit single-arm file exists.
  if [[ "$CONFIG" == "${TASK}_panthera_single" && -f "$REPO_DIR/task_config/${TASK}_panthera.yml" ]]; then
    :
  else
    echo "Task config not found: $REPO_DIR/task_config/$CONFIG.yml" >&2
    echo "Available configs:" >&2
    ls "$REPO_DIR/task_config" | grep -E '\.yml$' | grep -v '^_' | sed 's/\.yml$//' | sed 's/^/  /' >&2
    exit 1
  fi
fi

export PATH="$ENV_DIR/bin:$PATH"
export CUDA_HOME="$ENV_DIR"
export CUDA_VISIBLE_DEVICES="$GPU"
export PYTHONWARNINGS="ignore::UserWarning"

cd "$REPO_DIR"
echo "Recording $EPISODES episode(s): task=$TASK config=$CONFIG gpu=$GPU${ROOT:+ root=$ROOT}"
CMD=(python -u script/collect_data.py "$TASK" "$CONFIG" --episode-num "$EPISODES")
if [[ -n "$ROOT" ]]; then
  CMD+=(--save-path "$ROOT")
fi
exec "${CMD[@]}"
