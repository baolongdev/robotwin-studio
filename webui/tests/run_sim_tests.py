#!/usr/bin/env python3
"""Run RoboTwin Studio prompt-lab simulation tests through the web API.

The suite is intentionally focused: a few representative environments, one real
recording per case, and assertions against both the API and the files written
by the collector. It never modifies the simulator or task code.

Examples:
    python3 tests/run_sim_tests.py --list
    python3 tests/run_sim_tests.py --suite core --resolve-only
    python3 tests/run_sim_tests.py --suite core
    python3 tests/run_sim_tests.py --suite core --case open_microwave --seed 0
"""

from __future__ import annotations

import argparse
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DEFAULT_SUITE = "core"
RUNNING_STATES = {"starting", "planning", "recording"}
TERMINAL_STATES = {"done", "failed", "cancelled"}
VIDEO_SUFFIX = {
    "head": "",
    "wrist": "_wrist",
    "left_wrist": "_left_wrist",
    "right_wrist": "_right_wrist",
}


class ApiError(RuntimeError):
    pass


def now_iso() -> str:
    return datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")


def api(base_url: str, path: str, method: str = "GET", payload: dict | None = None, timeout: float = 30.0) -> dict:
    url = base_url.rstrip("/") + path
    data = None
    headers = {}
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"
    request = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            body = response.read().decode("utf-8", errors="replace")
            return json.loads(body or "{}")
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        try:
            detail = json.loads(body).get("error", body)
        except ValueError:
            detail = body
        raise ApiError(f"{method} {path} -> HTTP {exc.code}: {detail}") from None
    except (urllib.error.URLError, TimeoutError) as exc:
        raise ApiError(f"{method} {path} -> {exc}") from None


def add_check(checks: list[dict], name: str, ok: bool, detail: str = "") -> bool:
    checks.append({"name": name, "ok": bool(ok), "detail": detail})
    marker = "PASS" if ok else "FAIL"
    suffix = f" — {detail}" if detail else ""
    print(f"    [{marker}] {name}{suffix}")
    return bool(ok)


def resolve_prompt(base_url: str, prompt: str, task: str | None = None) -> dict:
    params = {"prompt": prompt}
    if task:
        params["task"] = task
    data = api(base_url, "/api/resolve?" + urllib.parse.urlencode(params))
    mapping = data.get("mapping")
    if not isinstance(mapping, dict):
        raise ApiError(f"resolve returned no mapping: {data}")
    return mapping


def check_resolution(base_url: str, case: dict, checks: list[dict]) -> bool:
    try:
        mapping = resolve_prompt(base_url, case["prompt"], case.get("task"))
    except ApiError as exc:
        return add_check(checks, "resolution", False, str(exc))
    ok = True
    ok &= add_check(checks, "resolution_task", mapping.get("task") == case["expected_task"],
                    f"{mapping.get('task')} (expected {case['expected_task']})")
    ok &= add_check(checks, "resolution_config", mapping.get("config") == case["expected_config"],
                    f"{mapping.get('config')} (expected {case['expected_config']})")
    ok &= add_check(checks, "resolution_arm", mapping.get("arm_mode") == case["expected_arm"],
                    f"{mapping.get('arm_mode')} (expected {case['expected_arm']})")
    return bool(ok)


def wait_for_idle(base_url: str, wait_s: float) -> None:
    deadline = time.time() + max(0.0, wait_s)
    while True:
        try:
            job = api(base_url, "/api/job/current").get("job")
        except ApiError as exc:
            raise ApiError(f"Cannot read current job: {exc}") from None
        if not job or job.get("state") not in RUNNING_STATES:
            return
        if time.time() >= deadline:
            raise ApiError(
                f"Job {job.get('id')} is still {job.get('state')}; stop it or wait before running tests"
            )
        print(f"  Waiting for active job {job.get('id')} ({job.get('state')})...")
        time.sleep(2)


def start_job(base_url: str, case: dict, args: argparse.Namespace) -> dict:
    seed = case.get("seed", args.seed)
    payload = {
        "prompt": case["prompt"],
        "episodes": int(case.get("episodes", args.episodes)),
        "randomize": not args.no_randomize,
    }
    if case.get("task"):
        payload["task"] = case["task"]
    if case.get("arm"):
        payload["arm"] = case["arm"]
    if seed is not None:
        payload["seed"] = int(seed)
    data = api(base_url, "/api/prompt", "POST", payload, timeout=90)
    job = data.get("job")
    if not isinstance(job, dict) or not job.get("id"):
        raise ApiError(f"prompt start returned no job: {data}")
    return job


def poll_job(base_url: str, job_id: str, timeout_s: float, poll_s: float) -> tuple[dict, bool]:
    started = time.time()
    last_state = None
    timed_out = False
    job = {}
    while True:
        job = api(base_url, f"/api/job/{job_id}", timeout=30)
        state = job.get("state")
        if state != last_state:
            progress = job.get("progress") or {}
            episode = progress.get("episode")
            frame = progress.get("frame")
            extra = []
            if episode is not None:
                extra.append(f"ep {episode + 1}/{job.get('episodes') or 1}")
            if frame is not None:
                extra.append(f"frame {frame}")
            print(f"    state={state}" + (" · " + " · ".join(extra) if extra else ""))
            last_state = state
        if state in TERMINAL_STATES:
            break
        if time.time() - started > timeout_s:
            timed_out = True
            print("    timeout — cancelling job")
            try:
                api(base_url, f"/api/job/{job_id}/cancel", "POST", {}, timeout=30)
            except ApiError as exc:
                print(f"    cancel failed: {exc}")
            # Give the runner a moment to reap the process so the next case can start.
            deadline = time.time() + 30
            while time.time() < deadline:
                try:
                    job = api(base_url, f"/api/job/{job_id}", timeout=15)
                except ApiError:
                    break
                if job.get("state") in TERMINAL_STATES:
                    break
                time.sleep(1)
            break
        time.sleep(max(0.5, poll_s))
    return job, timed_out


def check_files(job: dict, case: dict, episodes: int, checks: list[dict]) -> dict:
    task = case["expected_task"]
    config = case["expected_config"]
    cameras = case["expected_cameras"]
    artifacts: dict[str, object] = {"run_root": job.get("run_root")}
    run_root = Path(job.get("run_root") or "")
    if not job.get("run_root"):
        add_check(checks, "run_root", False, "job.run_root missing")
        return artifacts
    add_check(checks, "run_root", run_root.is_dir(), str(run_root))
    if not run_root.is_dir():
        return artifacts

    add_check(checks, "run.json", (run_root / "run.json").is_file(), "run.json")
    task_dir = run_root / task / config
    artifacts["task_dir"] = str(task_dir)
    add_check(checks, "collection_manifest", (task_dir / "collection_manifest.json").is_file(),
              str(task_dir / "collection_manifest.json"))

    hdf5_ok = True
    video_ok = True
    instruction_ok = True
    for episode in range(episodes):
        hdf5 = task_dir / "data" / f"episode{episode}.hdf5"
        hdf5_ok &= hdf5.is_file() and hdf5.stat().st_size > 0
        instr = task_dir / "instructions" / f"episode{episode}.json"
        instruction_ok &= instr.is_file() and instr.stat().st_size > 0
        for camera in cameras:
            suffix = VIDEO_SUFFIX.get(camera, "_" + camera)
            video = task_dir / "video" / f"episode{episode}{suffix}.mp4"
            video_ok &= video.is_file() and video.stat().st_size > 0
    add_check(checks, "hdf5_files", hdf5_ok, f"{episodes} episode(s) trong data/")
    add_check(checks, "video_files", video_ok, f"cameras={','.join(cameras)}")
    add_check(checks, "instruction_files", instruction_ok, f"{episodes} instruction(s)")

    joints = run_root / "joint_samples.jsonl"
    joint_count = 0
    if joints.is_file():
        try:
            joint_count = sum(1 for line in joints.read_text(encoding="utf-8").splitlines() if line.strip())
        except OSError:
            joint_count = 0
    add_check(checks, "joint_samples", joint_count > 0, f"{joint_count} sample(s)")
    artifacts["joint_samples"] = joint_count

    seed_path = task_dir / "seed.txt"
    artifacts["seed"] = seed_path.read_text(encoding="utf-8").strip() if seed_path.is_file() else None
    return artifacts


def check_episode_api(base_url: str, job: dict, case: dict, episodes: int, checks: list[dict]) -> list[dict]:
    try:
        data = api(base_url, "/api/episodes")
    except ApiError as exc:
        add_check(checks, "episode_api", False, str(exc))
        return []
    items = data.get("episodes") or []
    matches = [
        item for item in items
        if item.get("run_id") == job.get("id")
        and item.get("task") == case["expected_task"]
        and item.get("config") == case["expected_config"]
    ]
    add_check(checks, "episode_api_count", len(matches) >= episodes,
              f"{len(matches)} matching episode(s)")
    result_ok = bool(matches) and all(item.get("result") == "success" for item in matches)
    add_check(checks, "episode_api_result", result_ok,
              ", ".join(str(item.get("result")) for item in matches) or "missing")
    camera_ok = bool(matches) and all(
        int(item.get("camera_count") or 0) >= len(case["expected_cameras"]) for item in matches
    )
    add_check(checks, "episode_api_cameras", camera_ok,
              ", ".join(str(item.get("camera_count")) for item in matches) or "missing")
    joints_ok = bool(matches) and all(bool(item.get("joints_url")) for item in matches)
    add_check(checks, "episode_api_joints", joints_ok, "joints_url present")
    return matches


def run_case(base_url: str, case: dict, defaults: dict, args: argparse.Namespace, report_dir: Path) -> dict:
    case_id = case["id"]
    episodes = int(case.get("episodes", args.episodes))
    seed = case.get("seed", args.seed)
    timeout_s = float(args.timeout if args.timeout is not None else case.get("timeout_s", defaults.get("timeout_s", 900)))
    poll_s = float(args.poll if args.poll is not None else defaults.get("poll_s", 2))
    checks: list[dict] = []
    started = time.time()
    print(f"\n[{case_id}] {case['prompt']}")
    print(f"  expect {case['expected_task']} / {case['expected_config']} / {case['expected_arm']} · episodes={episodes} · seed={seed if seed is not None else 'auto'}")

    resolved_ok = check_resolution(base_url, case, checks)
    result = {
        "id": case_id,
        "prompt": case["prompt"],
        "expected": {
            "task": case["expected_task"],
            "config": case["expected_config"],
            "arm": case["expected_arm"],
            "cameras": case["expected_cameras"],
        },
        "episodes": episodes,
        "seed_requested": seed,
        "checks": checks,
        "job": None,
        "artifacts": {},
        "log_tail": [],
        "ok": False,
        "duration_s": 0.0,
    }
    if not resolved_ok:
        result["duration_s"] = round(time.time() - started, 1)
        print("  resolution failed — skipping simulation")
        return result

    try:
        wait_for_idle(base_url, min(30.0, args.wait_idle))
    except ApiError as exc:
        add_check(checks, "start_job", False, str(exc))
        result["duration_s"] = round(time.time() - started, 1)
        return result

    try:
        job = start_job(base_url, case, args)
    except ApiError as exc:
        add_check(checks, "start_job", False, str(exc))
        result["duration_s"] = round(time.time() - started, 1)
        return result
    job_id = job["id"]
    result["job_id"] = job_id
    print(f"  job {job_id}")
    try:
        final_job, timed_out = poll_job(base_url, job_id, timeout_s, poll_s)
    except ApiError as exc:
        add_check(checks, "poll_job", False, str(exc))
        result["duration_s"] = round(time.time() - started, 1)
        return result

    result["job"] = {
        key: final_job.get(key)
        for key in ("id", "state", "task", "config", "arm_mode", "elapsed", "episodes",
                    "seed", "run_root", "error", "instruction", "videos", "frames", "progress")
    }
    if final_job.get("log_tail"):
        result["log_tail"] = final_job["log_tail"][-60:]
    job_path = report_dir / "jobs" / f"{case_id}.json"
    job_path.parent.mkdir(parents=True, exist_ok=True)
    job_path.write_text(json.dumps(final_job, ensure_ascii=False, indent=2), encoding="utf-8")

    state = final_job.get("state")
    add_check(checks, "job_done", state == "done", f"state={state}" + (" (timeout)" if timed_out else ""))
    add_check(checks, "job_task", final_job.get("task") == case["expected_task"], str(final_job.get("task")))
    add_check(checks, "job_config", final_job.get("config") == case["expected_config"], str(final_job.get("config")))
    add_check(checks, "job_arm", final_job.get("arm_mode") == case["expected_arm"], str(final_job.get("arm_mode")))
    add_check(checks, "job_error", not final_job.get("error"), str(final_job.get("error") or ""))
    instruction = final_job.get("instruction")
    add_check(checks, "instruction", bool(instruction), str(instruction or "missing"))
    videos = final_job.get("videos") or []
    video_cameras = {item.get("camera") for item in videos if isinstance(item, dict)}
    expected_cameras = set(case["expected_cameras"])
    add_check(checks, "job_videos", expected_cameras.issubset(video_cameras),
              f"got={','.join(sorted(str(c) for c in video_cameras))} expected={','.join(sorted(expected_cameras))}")

    if state == "done":
        result["artifacts"] = check_files(final_job, case, episodes, checks)
        result["episodes_api"] = check_episode_api(base_url, final_job, case, episodes, checks)

    result["ok"] = all(check["ok"] for check in checks)
    result["duration_s"] = round(time.time() - started, 1)
    print(f"  {'PASS' if result['ok'] else 'FAIL'} in {result['duration_s']}s")
    return result


def write_reports(report_dir: Path, report: dict) -> None:
    report_dir.mkdir(parents=True, exist_ok=True)
    (report_dir / "report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    lines = [
        f"# RoboTwin Studio — `{report['suite']}` simulation suite",
        "",
        f"- Started: {report.get('started_at')}",
        f"- Finished: {report.get('finished_at')}",
        f"- Base URL: {report.get('base_url')}",
        f"- GPU: `{json.dumps(report.get('gpu'), ensure_ascii=False)}`",
        "",
        "## Resolution",
        "",
        "| Prompt | Task | Result |",
        "| --- | --- | --- |",
    ]
    for item in report.get("resolution", []):
        lines.append(f"| {item['prompt']} | {item.get('task') or '—'} | {'PASS' if item['ok'] else 'FAIL'} |")
    lines += [
        "",
        "## Simulation cases",
        "",
        "| Case | Task | Episodes | Result | Duration | Job |",
        "| --- | --- | ---: | --- | ---: | --- |",
    ]
    for case in report.get("cases", []):
        lines.append(
            f"| {case['id']} | {case['expected']['task']} | {case['episodes']} | "
            f"{'PASS' if case['ok'] else 'FAIL'} | {case['duration_s']}s | {case.get('job_id') or '—'} |"
        )
    failed = [case for case in report.get("cases", []) if not case["ok"]]
    if failed:
        lines += ["", "## Failed checks", ""]
        for case in failed:
            lines.append(f"### {case['id']}")
            for check in case.get("checks", []):
                if not check["ok"]:
                    lines.append(f"- `{check['name']}`: {check['detail']}")
            if case.get("log_tail"):
                lines += ["", "```text", *case["log_tail"][-30:], "```"]
            lines.append("")
    (report_dir / "report.md").write_text("\n".join(lines) + "\n", encoding="utf-8")


def parse_args(argv=None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--base-url", default="http://127.0.0.1:8800", help="RoboTwin Studio URL")
    parser.add_argument("--suite", default=DEFAULT_SUITE, help="Suite name in tests/suites or a JSON path")
    parser.add_argument("--case", action="append", default=[], help="Run only this case id (repeatable)")
    parser.add_argument("--resolve-only", action="store_true", help="Only check prompt resolution; do not run simulation")
    parser.add_argument("--list", action="store_true", help="List suite cases and exit")
    parser.add_argument("--seed", type=int, default=None, help="Override start seed for all cases (default: auto)")
    parser.add_argument("--episodes", type=int, default=1, help="Episodes per case (default: 1)")
    parser.add_argument("--timeout", type=float, default=None, help="Per-case timeout in seconds")
    parser.add_argument("--poll", type=float, default=None, help="Polling interval in seconds")
    parser.add_argument("--wait-idle", type=float, default=60, help="Wait time for another running job (default: 60s)")
    parser.add_argument("--allow-low-gpu", action="store_true", help="Start even if the GPU preflight is not OK")
    parser.add_argument("--no-randomize", action="store_true", help="Disable domain randomization")
    parser.add_argument("--stop-on-fail", action="store_true", help="Stop after the first failed case")
    parser.add_argument("--report-dir", default=None, help="Report directory (default: tests/reports/<suite>-<timestamp>)")
    return parser.parse_args(argv)


def load_suite(name_or_path: str) -> tuple[Path, dict]:
    path = Path(name_or_path)
    if not path.is_file():
        path = ROOT / "suites" / f"{name_or_path}.json"
    if not path.is_file():
        raise SystemExit(f"Suite not found: {name_or_path}")
    return path, json.loads(path.read_text(encoding="utf-8"))


def main(argv=None) -> int:
    args = parse_args(argv)
    suite_path, suite = load_suite(args.suite)
    cases = suite.get("cases", [])
    if args.case:
        wanted = set(args.case)
        cases = [case for case in cases if case["id"] in wanted]
        missing = wanted - {case["id"] for case in cases}
        if missing:
            raise SystemExit("Unknown case id(s): " + ", ".join(sorted(missing)))
    resolution_cases = suite.get("resolution_cases", [])

    if args.list:
        print(f"Suite: {suite.get('name', suite_path.stem)} — {suite.get('description', '')}")
        for case in cases:
            print(f"  {case['id']}: {case['prompt']} -> {case['expected_task']} / {case['expected_config']}")
        print(f"Resolution cases: {len(resolution_cases)}")
        return 0

    base_url = args.base_url.rstrip("/")
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    report_dir = Path(args.report_dir) if args.report_dir else ROOT / "reports" / f"{suite.get('name', 'suite')}-{stamp}"
    report_dir.mkdir(parents=True, exist_ok=True)
    report: dict = {
        "suite": suite.get("name", suite_path.stem),
        "started_at": now_iso(),
        "base_url": base_url,
        "args": vars(args),
        "gpu": None,
        "resolution": [],
        "cases": [],
    }

    print(f"RoboTwin Studio · {report['suite']} suite")
    print(f"base: {base_url}")
    try:
        info = api(base_url, "/api/info")
        gpu = api(base_url, "/api/gpu").get("gpu")
        report["gpu"] = gpu
        print(f"repo: {info.get('repo')}")
        print(f"gpu: {gpu}")
    except ApiError as exc:
        print(f"SETUP FAILED: {exc}", file=sys.stderr)
        report["finished_at"] = now_iso()
        write_reports(report_dir, report)
        return 2

    resolution_ok = True
    print(f"\nResolution checks ({len(resolution_cases)}):")
    for item in resolution_cases:
        checks: list[dict] = []
        ok = check_resolution(base_url, item, checks)
        resolution_ok &= ok
        report["resolution"].append({
            "prompt": item["prompt"],
            "task": item["expected_task"],
            "expected_config": item["expected_config"],
            "ok": ok,
            "checks": checks,
        })
        print(f"  {'PASS' if ok else 'FAIL'}  {item['prompt']} -> {item['expected_task']}")

    if args.resolve_only:
        report["finished_at"] = now_iso()
        write_reports(report_dir, report)
        print(f"\nResolution-only report: {report_dir / 'report.md'}")
        return 0 if resolution_ok else 1

    if not (gpu or {}).get("ok") and not args.allow_low_gpu:
        print(f"\nSETUP FAILED: GPU preflight not OK: {gpu}", file=sys.stderr)
        report["finished_at"] = now_iso()
        write_reports(report_dir, report)
        return 2

    try:
        wait_for_idle(base_url, args.wait_idle)
    except ApiError as exc:
        print(f"\nSETUP FAILED: {exc}", file=sys.stderr)
        report["finished_at"] = now_iso()
        write_reports(report_dir, report)
        return 2

    all_ok = resolution_ok
    for index, case in enumerate(cases, 1):
        print(f"\nCase {index}/{len(cases)}")
        result = run_case(base_url, case, suite.get("defaults", {}), args, report_dir)
        report["cases"].append(result)
        all_ok &= result["ok"]
        if not result["ok"] and args.stop_on_fail:
            print("\nStopping after failure (--stop-on-fail)")
            break

    report["finished_at"] = now_iso()
    report["ok"] = all_ok
    write_reports(report_dir, report)

    passed = sum(1 for case in report["cases"] if case["ok"])
    print(f"\nSummary: {passed}/{len(report['cases'])} case(s) passed"
          + ("" if resolution_ok else " · resolution cases failed"))
    print(f"Report: {report_dir / 'report.md'}")
    if report["cases"]:
        print("Jobs artifact JSON: " + str(report_dir / "jobs"))
    return 0 if all_ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
