#!/usr/bin/env python3
"""RoboTwin Studio server.

Dependency-free HTTP server behind the RoboTwin Studio frontend: task catalogue,
prompt-driven simulation runs with a live camera stream, GPU/run status, and
episode history (grouped per run/episode with thumbnails and replay media).

Routes
------
/                          Studio frontend (static/index.html)
/static/<file>             CSS/JS assets
/api/videos                flat JSON listing of recorded videos (legacy)
/api/episodes              episodes grouped by execution run, with results
/api/tasks                 task catalogue, suggestions, GPU state, current job
/api/info                  data root, repo, GPU threshold, policy availability
/api/resolve               GET prompt/task -> resolved task/config
/api/prompt                POST {prompt, task?, arm?, episodes?, randomize?, seed?}
/api/job/current           current/last job status
/api/job/<id>              job status (progress, live FPS, logs)
/api/job/<id>/cancel       POST -> cancel a running job
/api/reset                 POST -> forget the last job in the UI
/api/gpu                   GPU memory and utilization
/api/live/<id>/<cam>.mjpg  MJPEG live stream (head/wrist/left_wrist/right_wrist)
/api/live/<id>/<cam>.jpg   latest live frame
/api/live/<id>/joints      joint samples for a live/recent job
/api/run-joints/<run-id>   saved joint samples for a prompt-lab run
/media/<relpath>           video stream (HTTP Range supported, needed for seeking)
/thumb/<relpath>           JPEG preview frame, generated on demand with ffmpeg
"""

from __future__ import annotations

import argparse
import hashlib
import json
import mimetypes
import os
import posixpath
import re
import shutil
import subprocess
import sys
import threading
import time
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import prompt_catalog
from prompt_api import GPU_MIN_FREE_MIB, GpuUnavailable, PromptRunner

WEB_DIR = Path(__file__).resolve().parent
STATIC_DIR = WEB_DIR / "static"
THUMB_DIR = WEB_DIR / ".thumbs"
RANGE_RE = re.compile(r"^bytes=(\d*)-(\d*)$")
CHUNK = 256 * 1024
RECORDING_WINDOW_S = 15.0
MEDIA_SUFFIXES = {".mp4", ".webm", ".mov", ".mkv"}
DEFAULT_REPO_DIR = "/home/aclab/blong/Panthera-HT_RoboTwin/RoboTwin"
COLLECT_SCRIPT = WEB_DIR / "prompt_collect.py"

def _is_within(child: Path, parent: Path) -> bool:
    try:
        child.resolve().relative_to(parent.resolve())
        return True
    except ValueError:
        return False


def _episode_info(filename: str, group: str) -> tuple[int, str]:
    stem = Path(filename).stem
    camera = "head"
    for suffix, name in (
        ("_left_wrist", "left_wrist"),
        ("_right_wrist", "right_wrist"),
        ("_wrist", "wrist"),
    ):
        if stem.endswith(suffix):
            camera = name
            stem = stem[: -len(suffix)]
            break
    match = re.search(r"(\d+)\s*$", stem)
    episode = int(match.group(1)) if match else 10**9
    return episode, camera


def _fmt_group(video_path: Path, root: Path) -> str:
    rel = video_path.relative_to(root)
    parts = rel.parts
    if len(parts) >= 3 and parts[-2] == "video":
        return "/".join(parts[:-2])
    if len(parts) >= 2:
        return "/".join(parts[:-1])
    return "."


def scan_videos(root: Path) -> list[dict]:
    videos: list[dict] = []
    now = time.time()
    if not root.is_dir():
        return videos
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if not d.startswith(".")]
        for name in filenames:
            if not name.lower().endswith((".mp4", ".webm", ".mov", ".mkv")):
                continue
            path = Path(dirpath) / name
            try:
                stat = path.stat()
            except OSError:
                continue
            rel = path.relative_to(root).as_posix()
            group = _fmt_group(path, root)
            episode, camera = _episode_info(name, group)
            quoted = urllib.parse.quote(rel)
            videos.append(
                {
                    "id": rel,
                    "name": name,
                    "group": group,
                    "episode": episode,
                    "camera": camera,
                    "size": stat.st_size,
                    "mtime": int(stat.st_mtime),
                    "recording": (now - stat.st_mtime) < RECORDING_WINDOW_S and path.suffix.lower() == ".mp4",
                    "media_url": "/media/" + quoted,
                    "thumb_url": "/thumb/" + quoted,
                }
            )
    videos.sort(key=lambda v: v["mtime"], reverse=True)
    return videos


CAMERA_ORDER = {"head": 0, "wrist": 1, "left_wrist": 2, "right_wrist": 3}


def _episode_result(video_dir: Path, base: str) -> str | None:
    """Read the collection manifest to report an actual episode result."""
    match = re.search(r"(\d+)$", base)
    if not match:
        return None
    manifest = video_dir.parent / "collection_manifest.json"
    try:
        data = json.loads(manifest.read_text(encoding="utf-8"))
        record = (data.get("episodes") or {}).get(match.group(1)) or {}
    except (OSError, ValueError):
        return None
    replay = record.get("replay_validation") or {}
    hdf5 = record.get("hdf5") or {}
    if replay.get("passed") is True or hdf5.get("passed") is True:
        return "success"
    if replay.get("passed") is False:
        return "failed"
    return None


def _episode_instruction(video_dir: Path, base: str) -> str | None:
    path = video_dir.parent / "instructions" / f"{base}.json"
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    for key in ("seen", "unseen"):
        values = data.get(key) or []
        if values:
            return str(values[0])
    return None


def scan_episodes(root: Path) -> list[dict]:
    """Group camera videos into episodes (one card per episode, not per camera)."""
    groups: dict[tuple[str, str], dict] = {}
    for video in scan_videos(root):
        rel = Path(video["id"])
        video_dir = rel.parent
        stem = rel.stem
        base = stem
        for suffix in ("_left_wrist", "_right_wrist", "_wrist"):
            if base.endswith(suffix):
                base = base[: -len(suffix)]
                break
        key = (video_dir.as_posix(), base)
        entry = groups.get(key)
        if entry is None:
            parts = video_dir.parts
            config, task, run_id = "", "", None
            if "video" in parts:
                video_index = len(parts) - 1 - parts[::-1].index("video")
                config = parts[video_index - 1] if video_index >= 1 else ""
                task = parts[video_index - 2] if video_index >= 2 else ""
                if parts[0] == "prompt_lab" and video_index >= 4:
                    run_id = parts[1]
                    task = parts[2]
                    config = parts[3]
            match = re.search(r"(\d+)$", base)
            entry = {
                "id": f"{video_dir.as_posix()}/{base}",
                "base": base,
                "episode": int(match.group(1)) if match else None,
                "task": task,
                "task_display": prompt_catalog.display_name(task) if task else "Bản ghi",
                "config": config,
                "arm_mode": "single" if config.endswith("_panthera_single") else "dual",
                "run_id": run_id,
                "cameras": [],
                "thumbnail": None,
                "size": 0,
                "mtime": 0,
                "video_dir": video_dir.as_posix(),
            }
            groups[key] = entry
        entry["cameras"].append(
            {
                "camera": video["camera"],
                "name": video["name"],
                "url": video["media_url"],
                "thumb_url": video["thumb_url"],
                "size": video["size"],
            }
        )
        entry["size"] += video["size"]
        entry["mtime"] = max(entry["mtime"], video["mtime"])
        if entry["thumbnail"] is None or video["camera"] == "head":
            entry["thumbnail"] = video["thumb_url"]
    episodes = []
    run_meta_cache: dict[str, dict] = {}
    for entry in groups.values():
        entry["cameras"].sort(key=lambda cam: CAMERA_ORDER.get(cam["camera"], 9))
        entry["camera_count"] = len(entry["cameras"])
        video_dir = Path(root) / entry["video_dir"]
        entry["result"] = _episode_result(video_dir, entry["base"])
        entry["instruction"] = _episode_instruction(video_dir, entry["base"])
        entry["run_prompt"] = None
        entry["run_started"] = None
        entry["joints_url"] = None
        if entry.get("run_id"):
            run_id = entry["run_id"]
            if run_id not in run_meta_cache:
                try:
                    run_meta_cache[run_id] = json.loads(
                        (Path(root) / "prompt_lab" / run_id / "run.json").read_text(encoding="utf-8")
                    )
                except (OSError, ValueError):
                    run_meta_cache[run_id] = {}
            meta = run_meta_cache[run_id]
            entry["run_prompt"] = meta.get("prompt") or None
            entry["run_started"] = meta.get("created_at")
            if (Path(root) / "prompt_lab" / run_id / "joint_samples.jsonl").is_file():
                entry["joints_url"] = "/api/run-joints/" + urllib.parse.quote(run_id)
        del entry["video_dir"]
        episodes.append(entry)
    episodes.sort(key=lambda item: item["mtime"], reverse=True)
    return episodes


_thumb_locks: dict[str, threading.Lock] = {}
_thumb_locks_guard = threading.Lock()


def _lock_for(key: str) -> threading.Lock:
    with _thumb_locks_guard:
        lock = _thumb_locks.get(key)
        if lock is None:
            lock = _thumb_locks[key] = threading.Lock()
        return lock


def thumbnail_for(video: Path) -> Path | None:
    """Return a cached JPEG thumbnail path, generating it if needed."""
    ffmpeg = shutil.which("ffmpeg")
    if ffmpeg is None:
        return None
    try:
        stat = video.stat()
    except OSError:
        return None
    key = hashlib.sha1(
        f"{video.resolve()}|{stat.st_mtime_ns}|{stat.st_size}".encode()
    ).hexdigest()[:32]
    out = THUMB_DIR / f"{key}.jpg"
    if out.is_file() and out.stat().st_size > 0:
        return out
    lock = _lock_for(key)
    with lock:
        if out.is_file() and out.stat().st_size > 0:
            return out
        THUMB_DIR.mkdir(parents=True, exist_ok=True)
        tmp = out.with_suffix(".tmp.jpg")
        for seek in ("0.6", "0"):
            cmd = [
                ffmpeg,
                "-v",
                "error",
                "-y",
                "-ss",
                seek,
                "-i",
                str(video),
                "-frames:v",
                "1",
                "-vf",
                "scale=560:-2",
                "-q:v",
                "4",
                str(tmp),
            ]
            try:
                subprocess.run(
                    cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=25
                )
            except (OSError, subprocess.TimeoutExpired):
                continue
            if tmp.is_file() and tmp.stat().st_size > 0:
                os.replace(tmp, out)
                return out
            if tmp.exists():
                tmp.unlink(missing_ok=True)
    return None


class Handler(BaseHTTPRequestHandler):
    server_version = "RoboTwinGallery/1.0"
    protocol_version = "HTTP/1.1"

    # --- helpers -----------------------------------------------------
    def _root(self) -> Path:
        return self.server.root  # type: ignore[attr-defined]

    def _send_headers(
        self, code: int, content_type: str, length: int | None = None, **extra: str
    ) -> None:
        self.send_response(code)
        self.send_header("Content-Type", content_type)
        if length is not None:
            self.send_header("Content-Length", str(length))
        for key, value in extra.items():
            self.send_header(key.replace("_", "-"), value)
        self.end_headers()

    def _send_json(self, data: dict, code: int = 200) -> None:
        body = json.dumps(data, ensure_ascii=False).encode()
        self._send_headers(code, "application/json; charset=utf-8", len(body), Cache_Control="no-store")
        self.wfile.write(body)

    def _error(self, code: int, message: str) -> None:
        body = message.encode()
        self._send_headers(code, "text/plain; charset=utf-8", len(body))
        if self.command != "HEAD":
            self.wfile.write(body)

    def _runner(self) -> PromptRunner:
        return self.server.runner  # type: ignore[attr-defined]

    def _serve_static(self, rel: str) -> None:
        rel = posixpath.normpath("/" + rel).lstrip("/")
        if not rel:
            self._error(404, "Không tìm thấy tài nguyên.")
            return
        path = STATIC_DIR / rel
        if not _is_within(path, STATIC_DIR) or not path.is_file():
            self._error(404, "Không tìm thấy tài nguyên.")
            return
        try:
            body = path.read_bytes()
        except OSError:
            self._error(404, "Không tìm thấy tài nguyên.")
            return
        ctype = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        if ctype.startswith("text/") or ctype in ("application/javascript", "application/json"):
            ctype += "; charset=utf-8"
        self._send_headers(200, ctype, len(body), Cache_Control="no-cache")
        if self.command != "HEAD":
            self.wfile.write(body)

    def _read_json(self) -> dict:
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            raise ValueError("Độ dài nội dung không hợp lệ")
        if length <= 0 or length > 64 * 1024:
            raise ValueError("Nội dung yêu cầu rỗng hoặc quá lớn")
        raw = self.rfile.read(length)
        try:
            data = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, ValueError):
            raise ValueError("Nội dung yêu cầu phải là JSON")
        if not isinstance(data, dict):
            raise ValueError("Nội dung yêu cầu phải là JSON object")
        return data

    def _resolve(self, prefix: str) -> Path | None:
        raw = self.path.split("?", 1)[0]
        if not raw.startswith(prefix):
            return None
        rel = urllib.parse.unquote(raw[len(prefix):])
        rel = posixpath.normpath("/" + rel).lstrip("/")
        if not rel or rel.startswith(".."):
            return None
        path = self._root() / rel
        if path.suffix.lower() not in MEDIA_SUFFIXES:
            return None
        if not _is_within(path, self._root()) or not path.is_file():
            return None
        return path

    # --- routes ------------------------------------------------------
    def do_GET(self) -> None:  # noqa: N802
        path = self.path.split("?", 1)[0]
        if path in ("/", "/index.html"):
            self._serve_static("index.html")
            return
        if path.startswith("/static/"):
            self._serve_static(urllib.parse.unquote(path[len("/static/"):]))
            return
        if path == "/api/videos":
            root = self._root()
            self._send_json(
                {
                    "root": str(root),
                    "generated_at": int(time.time()),
                    "videos": scan_videos(root),
                }
            )
            return
        if path == "/api/episodes":
            root = self._root()
            self._send_json(
                {
                    "root": str(root),
                    "generated_at": int(time.time()),
                    "episodes": scan_episodes(root),
                }
            )
            return
        if path == "/api/info":
            runner = self._runner()
            self._send_json(
                {
                    "data_root": str(self._root()),
                    "repo": str(runner.repo_dir),
                    "gpu_min_free_mib": GPU_MIN_FREE_MIB,
                    "policies": [
                        {
                            "id": "scripted",
                            "label": "Điều khiển theo kịch bản",
                            "available": True,
                            "reason": "Bộ điều khiển CuRobo chạy theo tác vụ RoboTwin",
                        },
                        {
                            "id": "smolvla",
                            "label": "SmolVLA",
                            "available": False,
                            "reason": "Chưa cấu hình model/checkpoint SmolVLA cho Panthera",
                        },
                        {
                            "id": "replay",
                            "label": "Phát lại",
                            "available": True,
                            "reason": "Phát lại bản ghi trong lịch sử ở khu làm việc",
                        },
                    ],
                }
            )
            return
        if path == "/api/resolve":
            query = urllib.parse.parse_qs(self.path.split("?", 1)[1] if "?" in self.path else "")
            prompt = (query.get("prompt") or [""])[0]
            task = (query.get("task") or [""])[0] or None
            arm = (query.get("arm") or [""])[0] or None
            try:
                mapping = self._runner().resolve(prompt, task=task, force_arm=arm)
            except ValueError as exc:
                self._send_json({"error": str(exc)}, code=400)
                return
            mapping["display"] = prompt_catalog.display_name(mapping["task"])
            self._send_json({"mapping": mapping})
            return
        if path == "/favicon.ico":
            self._send_headers(204, "image/x-icon", 0)
            return
        if path == "/api/tasks":
            runner = self._runner()
            current = runner.current()
            self._send_json(
                {
                    "tasks": runner.catalog(),
                    "samples": runner.samples(),
                    "gpu": runner.gpu(),
                    "current": current.to_dict() if current else None,
                }
            )
            return
        if path == "/api/gpu":
            self._send_json({"gpu": self._runner().gpu()})
            return
        if path == "/api/job/current":
            current = self._runner().current()
            self._send_json({"job": current.to_dict() if current else None})
            return
        job_match = re.match(r"^/api/job/([A-Za-z0-9._-]+)$", path)
        if job_match:
            job = self._runner().get(job_match.group(1))
            if job is None:
                self._send_json({"error": "Không tìm thấy phiên chạy."}, code=404)
                return
            self._send_json(job.to_dict())
            return
        joints_match = re.match(r"^/api/live/([A-Za-z0-9._-]+)/joints$", path)
        if joints_match:
            limit = 6000
            if "?" in self.path:
                query = urllib.parse.parse_qs(self.path.split("?", 1)[1])
                try:
                    limit = max(1, min(50000, int((query.get("limit") or [limit])[0])))
                except ValueError:
                    pass
            data = self._runner().live_joints(joints_match.group(1), limit=limit)
            if data is None:
                self._send_json({"samples": [], "count": 0, "arm_mode": None})
                return
            self._send_json(data)
            return
        run_joints_match = re.match(r"^/api/run-joints/([A-Za-z0-9._-]+)$", path)
        if run_joints_match:
            limit = 20000
            if "?" in self.path:
                query = urllib.parse.parse_qs(self.path.split("?", 1)[1])
                try:
                    limit = max(1, min(50000, int((query.get("limit") or [limit])[0])))
                except ValueError:
                    pass
            data = self._runner().run_joints(run_joints_match.group(1), limit=limit)
            if data is None:
                self._send_json({"samples": [], "count": 0, "arm_mode": None})
                return
            self._send_json(data)
            return
        live_match = re.match(
            r"^/api/live/([A-Za-z0-9._-]+)/(head|wrist|left_wrist|right_wrist)\.(jpg|mjpg)$", path
        )
        if live_match:
            job_id, camera, ext = live_match.groups()
            if self._runner().get(job_id) is None:
                self._error(404, "Không tìm thấy phiên chạy.")
                return
            if ext == "jpg":
                self._serve_live_frame(job_id, camera)
            else:
                self._serve_mjpeg(job_id, camera)
            return
        if path.startswith("/thumb/"):
            video = self._resolve("/thumb/")
            if video is None:
                self._error(404, "Không tìm thấy tài nguyên.")
                return
            thumb = thumbnail_for(video)
            if thumb is None:
                self._error(404, "Không có ảnh thu nhỏ.")
                return
            try:
                data = thumb.read_bytes()
            except OSError:
                self._error(404, "Không có ảnh thu nhỏ.")
                return
            self._send_headers(
                200,
                "image/jpeg",
                len(data),
                Cache_Control="public, max-age=3600",
            )
            self.wfile.write(data)
            return
        if path.startswith("/media/"):
            video = self._resolve("/media/")
            if video is None:
                self._error(404, "Không tìm thấy tài nguyên.")
                return
            self._serve_media(video)
            return
        self._error(404, "Không tìm thấy tài nguyên.")

    def do_HEAD(self) -> None:  # noqa: N802
        path = self.path.split("?", 1)[0]
        if path.startswith("/media/"):
            video = self._resolve("/media/")
            if video is None:
                self._error(404, "Không tìm thấy tài nguyên.")
                return
            self._serve_media(video, head_only=True)
            return
        self._error(404, "Không tìm thấy tài nguyên.")

    def do_POST(self) -> None:  # noqa: N802
        path = self.path.split("?", 1)[0]
        try:
            if path == "/api/prompt":
                data = self._read_json()
                prompt = str(data.get("prompt", "")).strip()
                force_arm = data.get("arm")
                if force_arm not in (None, "", "single", "dual"):
                    force_arm = None
                task = data.get("task") or None
                config = data.get("config") or None
                episodes = data.get("episodes", 1)
                randomize = data.get("randomize", True)
                seed = data.get("seed")
                if seed in ("", "auto"):
                    seed = None
                try:
                    job = self._runner().start(
                        prompt,
                        force_arm=force_arm,
                        task=task,
                        config=config,
                        episodes=episodes,
                        randomize=bool(randomize),
                        seed=seed,
                    )
                except GpuUnavailable as exc:
                    self._send_json({"error": str(exc), "gpu": self._runner().gpu()}, code=503)
                    return
                except RuntimeError as exc:
                    active = self._runner().active()
                    self._send_json(
                        {"error": str(exc), "job": active.to_dict() if active else None},
                        code=409,
                    )
                    return
                except ValueError as exc:
                    self._send_json({"error": str(exc)}, code=400)
                    return
                self._send_json({"job": job.to_dict()})
                return
            if path == "/api/reset":
                try:
                    self._runner().clear()
                except RuntimeError as exc:
                    self._send_json({"error": str(exc)}, code=409)
                    return
                self._send_json({"ok": True})
                return
            cancel_match = re.match(r"^/api/job/([A-Za-z0-9._-]+)/cancel$", path)
            if cancel_match:
                job = self._runner().cancel(cancel_match.group(1))
                if job is None:
                    self._send_json({"error": "Không tìm thấy phiên chạy."}, code=404)
                    return
                self._send_json({"job": job.to_dict()})
                return
            self._error(404, "Không tìm thấy tài nguyên.")
        except ValueError as exc:
            self._send_json({"error": str(exc)}, code=400)
        except Exception as exc:  # pragma: no cover - defensive
            self._send_json({"error": f"Lỗi máy chủ: {exc}"}, code=500)

    def _serve_live_frame(self, job_id: str, camera: str) -> None:
        path = self._runner().live_path(job_id, camera)
        if path is None:
            self._error(404, "Chưa có khung hình camera.")
            return
        try:
            data = path.read_bytes()
        except OSError:
            self._error(404, "Chưa có khung hình camera.")
            return
        self._send_headers(
            200, "image/jpeg", len(data), Cache_Control="no-store", Pragma="no-cache"
        )
        self.wfile.write(data)

    def _serve_mjpeg(self, job_id: str, camera: str) -> None:
        runner = self._runner()
        self.send_response(200)
        self.send_header("Content-Type", "multipart/x-mixed-replace; boundary=frame")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Connection", "close")
        self.end_headers()
        self.close_connection = True
        last_stamp = None
        sent = False
        started = time.time()
        try:
            while time.time() - started < 3600:
                path = runner.live_path(job_id, camera)
                if path is not None:
                    try:
                        stamp = path.stat().st_mtime_ns
                        if stamp != last_stamp:
                            data = path.read_bytes()
                            last_stamp = stamp
                            header = (
                                b"--frame\r\nContent-Type: image/jpeg\r\nContent-Length: "
                                + str(len(data)).encode()
                                + b"\r\n\r\n"
                            )
                            self.wfile.write(header + data + b"\r\n")
                            self.wfile.flush()
                            sent = True
                    except OSError:
                        pass
                if not runner.streaming(job_id):
                    if sent or time.time() - started > 5.0:
                        break
                time.sleep(0.08)
        except (BrokenPipeError, ConnectionResetError, OSError):
            pass

    def _serve_media(self, path: Path, head_only: bool = False) -> None:
        try:
            size = path.stat().st_size
        except OSError:
            self._error(404, "Không tìm thấy tài nguyên.")
            return
        ctype = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        start, end = 0, size - 1
        status = 200
        range_header = self.headers.get("Range")
        if range_header:
            match = RANGE_RE.match(range_header.strip())
            if not match:
                self.send_response(416)
                self.send_header("Content-Range", f"bytes */{size}")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            first, last = match.groups()
            if first:
                start = int(first)
                end = int(last) if last else size - 1
            elif last:
                start = max(0, size - int(last))
                end = size - 1
            if start >= size or start > end:
                self.send_response(416)
                self.send_header("Content-Range", f"bytes */{size}")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            end = min(end, size - 1)
            status = 206
        length = end - start + 1
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(length))
        self.send_header("Cache-Control", "no-cache")
        if status == 206:
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.end_headers()
        if head_only:
            return
        try:
            with open(path, "rb") as fh:
                fh.seek(start)
                remaining = length
                while remaining > 0:
                    chunk = fh.read(min(CHUNK, remaining))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    remaining -= len(chunk)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def log_message(self, fmt: str, *args) -> None:  # noqa: D401
        sys.stderr.write(
            "%s %s\n" % (time.strftime("%H:%M:%S"), fmt % args)
        )


class GalleryServer(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True

    def __init__(self, addr, root: Path, runner: PromptRunner):
        super().__init__(addr, Handler)
        self.root = root
        self.runner = runner


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--root",
        default=os.environ.get(
            "ROBOTWIN_DATA_DIR",
            "/home/aclab/blong/Panthera-HT_RoboTwin/RoboTwin/data",
        ),
        help="Directory containing recorded RoboTwin data",
    )
    parser.add_argument("--host", default=os.environ.get("HOST", "0.0.0.0"))
    parser.add_argument("--port", type=int, default=int(os.environ.get("PORT", "8800")))
    parser.add_argument(
        "--repo",
        default=os.environ.get("ROBOTWIN_REPO", DEFAULT_REPO_DIR),
        help="Thư mục mã nguồn RoboTwin (cho prompt lab)",
    )
    args = parser.parse_args()

    root = Path(args.root).expanduser().resolve()
    repo = Path(args.repo).expanduser().resolve()
    THUMB_DIR.mkdir(parents=True, exist_ok=True)
    runner = PromptRunner(repo, WEB_DIR, COLLECT_SCRIPT)
    server = GalleryServer((args.host, args.port), root, runner)
    print(
        f"RoboTwin video gallery: http://{args.host}:{args.port}/  "
        f"(data: {root}, repo: {repo})",
        flush=True,
    )
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
