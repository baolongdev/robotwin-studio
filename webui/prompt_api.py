"""Prompt-driven RoboTwin runs for the video gallery.

A prompt is mapped to one of the repository's scripted tasks; the CuRobo expert
then plans and executes it while `ROBOTWIN_LIVE_DIR` makes the simulator write
JPEG frames for the web live view.
"""

from __future__ import annotations

import json
import os
import re
import shutil
import signal
import subprocess
import threading
import time
import urllib.parse
from pathlib import Path

import prompt_catalog

ANSI_RE = re.compile(r"\x1b\[[0-9;]*m")
JOB_TIMEOUT_S = 15 * 60
JOB_TIMEOUT_PER_EXTRA_EPISODE_S = 5 * 60
JOB_TIMEOUT_MAX_S = 60 * 60
MAX_KEPT_JOBS = 20
MAX_LOG_LINES = 120
GPU_MIN_FREE_MIB = int(os.environ.get("ROBOTWIN_GPU_MIN_FREE_MIB", "4096"))
CAMERAS = {"head": "head.jpg", "wrist": "wrist.jpg", "left_wrist": "left_wrist.jpg", "right_wrist": "right_wrist.jpg"}
TERMINAL_STATES = {"done", "failed", "cancelled"}


class GpuUnavailable(RuntimeError):
    """Raised when another workload leaves too little VRAM to start a run."""


def _clean(line: str) -> str:
    return ANSI_RE.sub("", line).strip()


def gpu_memory() -> dict | None:
    """Return memory and utilization for the selected GPU."""
    device = (os.environ.get("CUDA_VISIBLE_DEVICES") or "0").split(",")[0].strip() or "0"
    try:
        result = subprocess.run(
            [
                "nvidia-smi",
                "--query-gpu=memory.total,memory.used,memory.free,utilization.gpu",
                "--format=csv,noheader,nounits",
                "-i",
                device,
            ],
            capture_output=True,
            text=True,
            timeout=5,
        )
    except (OSError, subprocess.TimeoutExpired):
        return None
    if result.returncode != 0 or not result.stdout.strip():
        return None
    try:
        total, used, free, utilization = (
            int(value) for value in result.stdout.strip().splitlines()[0].split(",")
        )
    except ValueError:
        return None
    return {
        "total_mib": total,
        "used_mib": used,
        "free_mib": free,
        "utilization": utilization,
    }


class Job:
    def __init__(
        self, job_id: str, prompt: str, mapping: dict, live_dir: Path, options: dict | None = None
    ):
        self.id = job_id
        self.prompt = prompt
        self.mapping = mapping
        self.live_dir = live_dir
        self.options = options or {}
        self.state = "starting"
        self.message = "Đang khởi động tiến trình mô phỏng…"
        self.created_at = time.time()
        self.started_at: float | None = None
        self.ended_at: float | None = None
        self.log_tail: list[str] = []
        self.videos: list[dict] = []
        self.instruction: str | None = None
        self.error: str | None = None
        self.cancelled = False
        self.proc: subprocess.Popen | None = None
        self.lock = threading.Lock()
        self.progress = {"episode": None, "frame": None}
        self.timeout_s = JOB_TIMEOUT_S
        self._live_prev: tuple[int, float] | None = None
        self._live_last: dict | None = None

    def set_state(self, state: str, message: str | None = None) -> None:
        with self.lock:
            self.state = state
            if message:
                self.message = message
            if state in TERMINAL_STATES and self.ended_at is None:
                self.ended_at = time.time()

    def add_log(self, line: str) -> None:
        with self.lock:
            self.log_tail.append(line)
            if len(self.log_tail) > MAX_LOG_LINES:
                self.log_tail = self.log_tail[-MAX_LOG_LINES:]

    def frames(self) -> list[str]:
        return [name for name, filename in CAMERAS.items() if (self.live_dir / filename).is_file()]

    def live_status(self) -> dict | None:
        path = self.live_dir / "meta.json"
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            frames = int(data["frames"])
            ts = float(data["ts"])
        except (OSError, ValueError, KeyError, TypeError):
            return self._live_last
        fps = None
        if self._live_prev is not None:
            prev_frames, prev_ts = self._live_prev
            if ts > prev_ts and frames >= prev_frames:
                fps = round((frames - prev_frames) / (ts - prev_ts), 1)
        self._live_prev = (frames, ts)
        status = {
            "frames": frames,
            "ts": ts,
            "age": round(max(0.0, time.time() - ts), 2),
            "fps": fps,
            "episode": data.get("episode"),
            "frame_index": data.get("frame_index"),
        }
        self._live_last = status
        return status

    def to_dict(self) -> dict:
        now = time.time()
        end = self.ended_at or now
        start = self.started_at or self.created_at
        return {
            "id": self.id,
            "prompt": self.prompt,
            "task": self.mapping["task"],
            "config": self.mapping["config"],
            "arm_mode": self.mapping["arm_mode"],
            "score": self.mapping.get("score"),
            "matched": self.mapping.get("matched", []),
            "alternatives": self.mapping.get("alternatives", []),
            "state": self.state,
            "message": self.message,
            "started_at": self.started_at,
            "ended_at": self.ended_at,
            "elapsed": round(max(0.0, end - start), 1),
            "frames": self.frames(),
            "videos": list(self.videos),
            "instruction": self.instruction,
            "error": self.error,
            "episodes": int(self.options.get("episodes", 1)),
            "seed": self.options.get("seed"),
            "randomize": bool(self.options.get("randomize", True)),
            "run_root": self.options.get("run_root"),
            "progress": dict(self.progress),
            "live": self.live_status(),
            "log_tail": list(self.log_tail[-MAX_LOG_LINES:]),
        }


class PromptRunner:
    def __init__(self, repo_dir: Path, web_dir: Path, collect_script: Path):
        self.repo_dir = Path(repo_dir).resolve()
        self.web_dir = Path(web_dir).resolve()
        self.collect_script = Path(collect_script).resolve()
        self.live_root = self.web_dir / ".live"
        self.live_root.mkdir(parents=True, exist_ok=True)
        self.jobs: dict[str, Job] = {}
        self.active_id: str | None = None
        self.last_id: str | None = None
        self.lock = threading.Lock()
        self._cleanup_old_dirs()

    # ------------------------------------------------------------------ utils
    def _cleanup_old_dirs(self) -> None:
        dirs = sorted(
            (p for p in self.live_root.iterdir() if p.is_dir()),
            key=lambda p: p.stat().st_mtime,
            reverse=True,
        )
        for path in dirs[MAX_KEPT_JOBS:]:
            shutil.rmtree(path, ignore_errors=True)

    def catalog(self) -> list[dict]:
        tasks = prompt_catalog.available_tasks(self.repo_dir)
        return [
            {
                "task": task,
                "display": prompt_catalog.display_name(task),
                "single": bool(info.get("single")),
                "dual": bool(info.get("dual")),
                "config_single": info.get("config_single"),
                "config_dual": info.get("config_dual"),
                "suggestions": prompt_catalog.suggestions_for(task),
            }
            for task, info in sorted(tasks.items())
        ]

    def samples(self) -> list[str]:
        return prompt_catalog.sample_prompts()

    def resolve(self, prompt: str, task: str | None = None, force_arm: str | None = None) -> dict:
        return prompt_catalog.resolve_request(
            prompt or "", self.repo_dir, task=task, force_arm=force_arm
        )

    # ------------------------------------------------------------------- jobs
    def current(self) -> Job | None:
        with self.lock:
            if self.active_id:
                return self.jobs.get(self.active_id)
            if self.last_id:
                return self.jobs.get(self.last_id)
        return None

    def get(self, job_id: str) -> Job | None:
        with self.lock:
            return self.jobs.get(job_id)

    def active(self) -> Job | None:
        with self.lock:
            if self.active_id:
                return self.jobs.get(self.active_id)
        return None

    def gpu(self) -> dict | None:
        info = gpu_memory()
        if info is not None:
            info["min_free_mib"] = GPU_MIN_FREE_MIB
            info["ok"] = info["free_mib"] >= GPU_MIN_FREE_MIB
        return info

    def start(
        self,
        prompt: str,
        force_arm: str | None = None,
        task: str | None = None,
        config: str | None = None,
        episodes: int = 1,
        randomize: bool = True,
        seed: int | None = None,
    ) -> Job:
        if self.active() is not None:
            raise RuntimeError("Đang có một lượt chạy khác. Hãy đợi hoặc dừng lượt đó trước.")
        info = gpu_memory()
        if info is not None and info["free_mib"] < GPU_MIN_FREE_MIB:
            raise GpuUnavailable(
                f"GPU chỉ còn {info['free_mib']} MiB VRAM trống (cần tối thiểu "
                f"{GPU_MIN_FREE_MIB} MiB). Tiến trình khác đang chiếm GPU "
                f"({info['used_mib']}/{info['total_mib']} MiB). Đợi GPU trống rồi chạy lại."
            )
        try:
            episodes = int(episodes)
        except (TypeError, ValueError):
            raise ValueError("Số episode không hợp lệ")
        if not 1 <= episodes <= 10:
            raise ValueError("Số episode phải từ 1 đến 10")
        if seed is not None:
            try:
                seed = int(seed)
            except (TypeError, ValueError):
                raise ValueError("Seed không hợp lệ")
            if seed < 0:
                raise ValueError("Seed phải là số nguyên không âm")
        mapping = prompt_catalog.resolve_request(
            prompt or "", self.repo_dir, task=task, force_arm=force_arm
        )
        if config:
            allowed = {
                prompt_catalog.available_tasks(self.repo_dir)
                .get(mapping["task"], {})
                .get("config_single"),
                prompt_catalog.available_tasks(self.repo_dir)
                .get(mapping["task"], {})
                .get("config_dual"),
            }
            if config not in allowed:
                raise ValueError(f"Cấu hình {config} không thuộc tác vụ {mapping['task']}")
            mapping["config"] = config
            mapping["arm_mode"] = "single" if config.endswith("_single") else "dual"
        job_id = time.strftime("%Y%m%d-%H%M%S") + "-" + os.urandom(3).hex()
        run_root = self._run_root_for(job_id)
        options = {
            "episodes": episodes,
            "randomize": bool(randomize),
            "seed": seed,
            "run_root": str(run_root),
        }
        job = Job(job_id, prompt, mapping, self.live_root / job_id, options=options)
        job.timeout_s = min(
            JOB_TIMEOUT_MAX_S,
            JOB_TIMEOUT_S + JOB_TIMEOUT_PER_EXTRA_EPISODE_S * (episodes - 1),
        )
        job.live_dir.mkdir(parents=True, exist_ok=False)
        run_root.mkdir(parents=True, exist_ok=True)
        (run_root / "run.json").write_text(
            json.dumps(
                {
                    "id": job_id,
                    "prompt": prompt,
                    "task": mapping["task"],
                    "config": mapping["config"],
                    "arm_mode": mapping["arm_mode"],
                    "episodes": episodes,
                    "randomize": bool(randomize),
                    "seed": seed,
                    "created_at": time.time(),
                },
                ensure_ascii=False,
                indent=2,
            ),
            encoding="utf-8",
        )

        env = os.environ.copy()
        env_dir = env.get("ROBOTWIN_ENV_DIR", "/home/aclab/.conda/envs/RoboTwin")
        env["PATH"] = f"{env_dir}/bin:" + env.get("PATH", "")
        env["CUDA_HOME"] = env.get("CUDA_HOME", env_dir)
        env["CUDA_VISIBLE_DEVICES"] = env.get("CUDA_VISIBLE_DEVICES", "0")
        env["ROBOTWIN_LIVE_DIR"] = str(job.live_dir)
        env["PYTHONUNBUFFERED"] = "1"
        env["PYTHONWARNINGS"] = "ignore::UserWarning"

        cmd = [
            f"{env_dir}/bin/python",
            "-u",
            str(self.collect_script),
            mapping["task"],
            mapping["config"],
            "--episode-num",
            str(episodes),
            "--save-path",
            str(run_root),
        ]
        if seed is not None:
            cmd += ["--start-seed", str(seed)]
        if not randomize:
            cmd.append("--no-randomization")
        log_path = job.live_dir / "run.log"
        stdout = open(log_path, "w", encoding="utf-8")
        proc = subprocess.Popen(
            cmd,
            cwd=str(self.repo_dir),
            env=env,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1,
            start_new_session=True,
        )
        job.proc = proc
        job.started_at = time.time()

        with self.lock:
            self.jobs[job_id] = job
            self.active_id = job_id
            self.last_id = job_id
        threading.Thread(target=self._watch, args=(job, proc, stdout), daemon=True).start()
        threading.Thread(target=self._timeout, args=(job,), daemon=True).start()
        return job

    def cancel(self, job_id: str) -> Job | None:
        job = self.get(job_id)
        if job is None:
            return None
        if job.state not in TERMINAL_STATES:
            job.cancelled = True
            job.set_state("cancelled", "Đã dừng theo yêu cầu.")
            self._kill(job)
        return job

    def clear(self) -> None:
        """Forget the last job in the UI without touching recordings."""
        if self.active() is not None:
            raise RuntimeError("Không thể đặt lại khi tác vụ đang chạy.")
        with self.lock:
            self.last_id = None

    # --------------------------------------------------------------- internals
    @staticmethod
    def _kill(job: Job) -> None:
        proc = job.proc
        if proc is None or proc.poll() is not None:
            return
        try:
            os.killpg(os.getpgid(proc.pid), signal.SIGTERM)
        except (ProcessLookupError, PermissionError):
            try:
                proc.terminate()
            except ProcessLookupError:
                pass

    def _timeout(self, job: Job) -> None:
        deadline = time.time() + job.timeout_s
        while time.time() < deadline:
            if job.state in TERMINAL_STATES:
                return
            time.sleep(2.0)
        if job.state not in TERMINAL_STATES:
            minutes = job.timeout_s // 60
            job.error = f"Quá thời gian chờ ({minutes} phút) — tác vụ có thể cần thêm seed."
            job.set_state("failed", job.error)
            self._kill(job)

    def _watch(self, job: Job, proc: subprocess.Popen, log_file) -> None:
        try:
            assert proc.stdout is not None
            for raw in proc.stdout:
                line = _clean(raw)
                if not line:
                    continue
                log_file.write(raw)
                log_file.flush()
                job.add_log(line)
                self._interpret(job, line)
            rc = proc.wait()
        except Exception as exc:  # pragma: no cover - defensive
            job.error = f"Lỗi đọc nhật ký: {exc}"
            rc = -1
        finally:
            log_file.close()

        self._persist_joints(job)

        if job.cancelled:
            job.set_state("cancelled", "Đã dừng.")
        elif rc != 0:
            job.error = job.error or f"Tiến trình kết thúc với mã {rc}."
            job.set_state("failed", job.error)
        else:
            videos = self._collect_videos(job)
            job.videos = videos
            job.instruction = self._instruction(job)
            if videos:
                job.error = None
                job.set_state("done", "Hoàn thành — video đã được lưu vào lịch sử.")
            else:
                job.error = "Không tìm thấy video mới sau khi chạy."
                job.set_state("failed", job.error)
        with self.lock:
            if self.active_id == job.id:
                self.active_id = None
        self._write_status(job)

    def _interpret(self, job: Job, line: str) -> None:
        if job.state in TERMINAL_STATES:
            return
        low = line.lower()
        if "out of memory" in low:
            job.error = (
                "GPU hết VRAM (CUDA out of memory). Tiến trình khác đang chiếm GPU — "
                "đợi GPU trống rồi chạy lại."
            )
            job.set_state("failed", job.error)
            self._kill(job)
            return
        if "has no attribute 'left_planner'" in low or "has no attribute 'right_planner'" in low:
            job.error = (
                "Không khởi tạo được bộ lập kế hoạch CuRobo, nên robot thiếu left_planner "
                "(thường do hết VRAM khi khởi tạo). Đợi GPU trống rồi chạy lại."
            )
            job.set_state("failed", job.error)
            self._kill(job)
            return
        if "traceback" in low or "error:" in low:
            # Failed seeds are retried by the collector, so keep running and
            # let the exit code decide the final state.
            job.error = line[:500]
            job.message = "Gặp lỗi trong mô phỏng — đang thử tiếp…"
            return
        save_match = re.search(r"saving:\s*episode\s*=\s*(\d+)\s+index\s*=\s*(\d+)", low)
        if save_match:
            episode = int(save_match.group(1))
            job.progress = {
                "episode": episode,
                "frame": int(save_match.group(2)),
            }
            if job.state == "recording":
                total = int(job.options.get("episodes", 1))
                job.set_state(
                    "recording",
                    f"Đang ghi dữ liệu — lượt {episode + 1}/{total} (camera chính + cổ tay)…",
                )
        if "start data collection" in low:
            job.set_state("recording", "Đang ghi dữ liệu (camera chính + cổ tay)…")
        elif "simulate data episode" in low:
            seed_match = re.search(r"simulate data episode\s+(\d+).*seed\s*=\s*(\d+)", low)
            if seed_match:
                job.progress["episode"] = int(seed_match.group(1))
                job.progress["seed"] = int(seed_match.group(2))
            if job.state == "recording":
                return
            if "fail" in low:
                job.set_state("planning", "Seed ngẫu nhiên chưa đạt — đang thử seed tiếp theo…")
            elif "success" in low:
                job.set_state("planning", "Đã lập kế hoạch — chuẩn bị ghi dữ liệu…")
        elif "video is saved" in low:
            job.set_state("recording", "Đang mã hóa video…")
        elif "task name:" in low:
            if job.state == "starting":
                job.set_state("planning", "Đang nạp cảnh và lập kế hoạch bằng CuRobo…")
        elif "render well" in low:
            if job.state == "starting":
                job.set_state("planning", "Renderer sẵn sàng — đang nạp cảnh…")

    def _persist_joints(self, job: Job) -> None:
        """Copy live joint samples next to the recording for replay charts."""
        source = job.live_dir / "joints.jsonl"
        if not source.is_file():
            return
        try:
            target = self._run_root(job) / "joint_samples.jsonl"
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, target)
        except OSError:
            pass

    @staticmethod
    def _read_joint_samples(path: Path, limit: int) -> dict | None:
        if not path.is_file():
            return None
        from collections import deque

        lines: deque[str] = deque(maxlen=limit)
        try:
            with path.open("r", encoding="utf-8") as handle:
                for line in handle:
                    if line.strip():
                        lines.append(line)
        except OSError:
            return None
        samples = []
        for line in lines:
            try:
                sample = json.loads(line)
            except ValueError:
                continue
            if isinstance(sample, dict) and "left" in sample:
                samples.append(sample)
        arm_mode = "dual" if any("right" in sample for sample in samples) else "single"
        return {"samples": samples, "count": len(samples), "arm_mode": arm_mode}

    def live_joints(self, job_id: str, limit: int = 6000) -> dict | None:
        job = self.get(job_id)
        if job is None:
            return None
        return self._read_joint_samples(job.live_dir / "joints.jsonl", limit)

    def run_joints(self, run_id: str, limit: int = 20000) -> dict | None:
        return self._read_joint_samples(
            self.repo_dir / "data" / "prompt_lab" / run_id / "joint_samples.jsonl", limit
        )

    def _run_root_for(self, job_id: str) -> Path:
        return self.repo_dir / "data" / "prompt_lab" / job_id

    def _run_root(self, job: Job) -> Path:
        root = job.options.get("run_root")
        return Path(root) if root else self._run_root_for(job.id)

    @staticmethod
    def _video_episode(name: str) -> tuple[int, str]:
        stem = Path(name).stem
        camera = "head"
        for suffix, label in (
            ("_left_wrist", "left_wrist"),
            ("_right_wrist", "right_wrist"),
            ("_wrist", "wrist"),
        ):
            if stem.endswith(suffix):
                camel = suffix
                stem = stem[: -len(camel)]
                camera = label
                break
        match = re.search(r"(\d+)\s*$", stem)
        episode = int(match.group(1)) if match else 10**9
        return episode, camera

    def _collect_videos(self, job: Job) -> list[dict]:
        video_dir = self._run_root(job) / job.mapping["task"] / job.mapping["config"] / "video"
        if not video_dir.is_dir():
            return []
        cutoff = (job.started_at or job.created_at) - 30.0
        files = [
            p
            for p in video_dir.glob("*.mp4")
            if p.is_file() and p.stat().st_mtime >= cutoff
        ]
        files.sort(key=lambda p: self._video_episode(p.name))
        videos = []
        data_root = self.repo_dir / "data"
        for path in files:
            try:
                rel = path.relative_to(data_root).as_posix()
            except ValueError:
                continue
            episode, camera = self._video_episode(path.name)
            videos.append(
                {
                    "name": path.name,
                    "size": path.stat().st_size,
                    "url": "/media/" + urllib.parse.quote(rel),
                    "episode": episode,
                    "camera": camera,
                }
            )
        return videos

    def _instruction(self, job: Job) -> str | None:
        instr_dir = self._run_root(job) / job.mapping["task"] / job.mapping["config"] / "instructions"
        if not instr_dir.is_dir():
            return None
        files = sorted(instr_dir.glob("episode*.json"), key=lambda p: p.stat().st_mtime, reverse=True)
        for path in files:
            try:
                data = json.loads(path.read_text(encoding="utf-8"))
            except (OSError, ValueError):
                continue
            for key in ("seen", "unseen"):
                values = data.get(key) or []
                if values:
                    return str(values[0])
        return None

    def _write_status(self, job: Job) -> None:
        try:
            (job.live_dir / "status.json").write_text(
                json.dumps(job.to_dict(), ensure_ascii=False, indent=2), encoding="utf-8"
            )
        except OSError:
            pass

    # ------------------------------------------------------------------- live
    def live_path(self, job_id: str, camera: str) -> Path | None:
        filename = CAMERAS.get(camera)
        if filename is None:
            return None
        job = self.get(job_id)
        if job is None:
            return None
        path = job.live_dir / filename
        return path if path.is_file() else None

    def streaming(self, job_id: str) -> bool:
        job = self.get(job_id)
        return job is not None and job.state not in TERMINAL_STATES
