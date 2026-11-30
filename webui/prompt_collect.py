#!/usr/bin/env python3
"""Run RoboTwin collection episodes, emitting live JPEG frames for the web.

The live-frame hook is monkey-patched at runtime instead of editing
``envs/_base_task.py``: the collector fingerprints that file, and touching it
would invalidate every previously recorded dataset. This wrapper is not part of
the fingerprint and only adds a read-only camera overlay.

Supported per-run options: episode count, start seed, and disabling domain
randomization. Everything else follows the task configuration.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
from pathlib import Path

REPO = Path(
    os.environ.get("ROBOTWIN_DIR", "/home/aclab/blong/Panthera-HT_RoboTwin/RoboTwin")
).resolve()
sys.path.insert(0, str(REPO))
sys.path.insert(0, str(REPO / "script"))

import envs._base_task as base_task  # noqa: E402

LIVE_DIR = os.environ.get("ROBOTWIN_LIVE_DIR")
_last_frame = 0.0
_frame_count = 0
_joint_file = None
_CAMERA_FILES = (
    ("head_camera", "head.jpg"),
    ("wrist_camera", "wrist.jpg"),
    ("left_camera", "left_wrist.jpg"),
    ("right_camera", "right_wrist.jpg"),
)


def _record_joints(task, now: float) -> None:
    """Append one joint sample (radians) to joints.jsonl for the live chart."""
    global _joint_file
    robot = getattr(task, "robot", None)
    if robot is None or LIVE_DIR is None:
        return
    try:
        left = [float(value) for value in robot.get_left_arm_jointState()]
    except Exception:
        return
    sample = {
        "t": now,
        "ep": int(getattr(task, "ep_num", 0) or 0),
        "frame": int(getattr(task, "FRAME_IDX", 0) or 0),
        "left": left[:-1],
        "left_grip": left[-1],
    }
    if not getattr(task, "single_arm_mode", False):
        try:
            right = [float(value) for value in robot.get_right_arm_jointState()]
            sample["right"] = right[:-1]
            sample["right_grip"] = right[-1]
        except Exception:
            pass
    try:
        if _joint_file is None:
            _joint_file = open(  # noqa: SIM115 - process-lifetime handle
                Path(LIVE_DIR) / "joints.jsonl", "a", encoding="utf-8", buffering=1
            )
        _joint_file.write(json.dumps(sample, separators=(",", ":")) + "\n")
    except OSError:
        pass


def _write_atomic(path: Path, data: bytes) -> None:
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_bytes(data)
    os.replace(tmp, path)


def _emit_live_frames(task) -> None:
    global _last_frame, _frame_count
    if not LIVE_DIR:
        return
    now = time.time()
    if now - _last_frame < 0.08:
        return
    cameras = getattr(task, "cameras", None)
    if cameras is None or not hasattr(task, "robot"):
        return
    _last_frame = now
    try:
        import cv2

        task._update_render()
        cameras.update_picture()
        rgb = cameras.get_rgb()
        for camera_name, filename in _CAMERA_FILES:
            frame = rgb.get(camera_name, {}).get("rgb")
            if frame is None:
                continue
            tmp_path = os.path.join(LIVE_DIR, filename[:-4] + ".tmp.jpg")
            ok = cv2.imwrite(
                tmp_path,
                cv2.cvtColor(frame, cv2.COLOR_RGB2BGR),
                [cv2.IMWRITE_JPEG_QUALITY, 82],
            )
            if ok:
                os.replace(tmp_path, os.path.join(LIVE_DIR, filename))
        _record_joints(task, now)
        _frame_count += 1
        _write_atomic(
            Path(LIVE_DIR) / "meta.json",
            json.dumps(
                {
                    "frames": _frame_count,
                    "ts": now,
                    "episode": getattr(task, "ep_num", None),
                    "frame_index": getattr(task, "FRAME_IDX", None),
                }
            ).encode("utf-8"),
        )
    except Exception:
        # The live overlay must never break data collection.
        pass


_original_step_scene = base_task.Base_Task._step_scene


def _step_scene(self):
    _original_step_scene(self)
    _emit_live_frames(self)


base_task.Base_Task._step_scene = _step_scene


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("task_name")
    parser.add_argument("task_config")
    parser.add_argument("--episode-num", type=int, default=None)
    parser.add_argument("--save-path", type=str, default=None)
    parser.add_argument("--start-seed", type=int, default=None)
    parser.add_argument("--no-randomization", action="store_true")
    args = parser.parse_args()

    import collect_data

    task, run_args = collect_data.prepare_task_and_args(args.task_name, args.task_config)
    if args.episode_num is not None:
        if args.episode_num < 1:
            raise ValueError("Số lượt thực hiện phải lớn hơn hoặc bằng 1.")
        run_args["episode_num"] = args.episode_num
    if args.save_path is not None:
        run_args["data_root"] = os.path.abspath(args.save_path)
        run_args["save_path"] = os.path.join(
            run_args["data_root"], str(run_args["task_name"]), run_args["task_config"]
        )
    if args.start_seed is not None:
        if args.start_seed < 0:
            raise ValueError("Seed bắt đầu phải là số nguyên không âm.")
        run_args["start_seed"] = int(args.start_seed)
    if args.no_randomization:
        randomization = run_args.get("domain_randomization") or {}
        randomization.update(
            {
                "random_background": False,
                "cluttered_table": False,
                "random_light": False,
                "random_table_height": 0,
                "random_head_camera_dis": 0,
                "crazy_random_light_rate": 0,
            }
        )
        run_args["domain_randomization"] = randomization

    import torch.multiprocessing as mp

    mp.set_start_method("spawn", force=True)
    collect_data.run(task, run_args)


if __name__ == "__main__":
    main()
