"""Map free-text prompts (Vietnamese or English) onto RoboTwin tasks.

The matching is deliberately simple and offline: normalized keyword phrases per
task, plus direct task-name mentions. The simulator then runs the scripted
CuRobo expert for the matched task; this module never invents new behaviours.
"""

from __future__ import annotations

import re
import unicodedata
from pathlib import Path

# Keywords per task: Vietnamese and English phrasings, matched after
# diacritic-insensitive normalization below.
_RAW_KEYWORDS: dict[str, list[str]] = {
    "adjust_bottle": ["chỉnh chai", "dựng chai", "chai đứng thẳng", "adjust bottle", "bottle upright"],
    "beat_block_hammer": ["đập búa", "gõ búa", "búa vào khối", "dùng búa đập", "beat block with hammer", "hammer block"],
    "blocks_ranking_rgb": ["xếp khối theo màu", "phân loại khối màu", "xếp hạng khối màu", "sắp khối màu", "rank colored blocks", "sort blocks by color"],
    "blocks_ranking_size": ["xếp khối theo kích thước", "phân loại khối to nhỏ", "xếp hạng khối kích thước", "sort blocks by size", "rank blocks size"],
    "click_alarmclock": ["bấm đồng hồ báo thức", "tắt đồng hồ báo thức", "nhấn đồng hồ", "click alarm clock", "press alarm clock"],
    "click_bell": ["bấm chuông", "rung chuông", "nhấn chuông", "click bell", "ring bell"],
    "dump_bin_bigbin": ["đổ thùng rác", "đổ rác", "đổ bin nhỏ vào bin lớn", "dump trash bin", "dump bin"],
    "grab_roller": ["lấy con lăn", "cầm con lăn", "gắp con lăn", "grab roller", "pick roller"],
    "handover_block": ["chuyền khối", "đưa khối sang tay kia", "trao khối", "handover block", "pass block"],
    "handover_mic": ["chuyền micro", "đưa micro", "trao micro", "handover mic", "pass microphone"],
    "hanging_mug": ["treo cốc", "treo ly", "móc cốc", "hanging mug", "hang mug"],
    "lift_pot": ["nâng nồi", "nhấc nồi", "bê nồi", "lift pot", "pick up pot"],
    "move_can_pot": ["cho lon vào nồi", "chuyển lon vào nồi", "đặt lon vào nồi", "move can into pot", "move can pot"],
    "move_pillbottle_pad": ["chai thuốc lên đệm", "gắp chai thuốc", "đặt chai thuốc lên tấm lót", "di chuyển chai thuốc", "chai thuốc", "lọ thuốc", "move pill bottle to pad", "pill bottle", "pillbottle"],
    "move_playingcard_away": ["dời quân bài", "gạt quân bài", "đưa quân bài ra chỗ khác", "move playing card away", "move card away"],
    "move_stapler_pad": ["chuyển dập ghim lên đệm", "đặt dập ghim lên tấm lót", "move stapler to pad", "stapler pad"],
    "open_laptop": ["mở laptop", "mở máy tính xách tay", "mở nắp laptop", "open laptop", "open notebook computer"],
    "open_microwave": ["mở lò vi sóng", "mở cửa lò vi sóng", "open microwave"],
    "pick_diverse_bottles": ["nhặt các chai khác nhau", "nhặt nhiều chai", "gắp các chai", "pick diverse bottles", "pick multiple bottles"],
    "pick_dual_bottles": ["nhặt hai chai", "nhặt 2 chai", "gắp hai chai", "pick two bottles", "pick dual bottles"],
    "place_a2b_left": ["đặt vật từ a sang b bên trái", "chuyển vật sang bên trái", "place a to b left"],
    "place_a2b_right": ["đặt vật từ a sang b bên phải", "chuyển vật sang bên phải", "place a to b right"],
    "place_bread_basket": ["bỏ bánh mì vào giỏ", "đặt bánh mì vào giỏ", "place bread in basket", "bread basket"],
    "place_bread_skillet": ["bỏ bánh mì vào chảo", "đặt bánh mì vào chảo", "place bread in skillet", "bread skillet"],
    "place_burger_fries": ["đặt burger và khoai tây chiên", "xếp burger khoai tây", "place burger and fries", "burger fries"],
    "place_can_basket": ["bỏ lon vào giỏ", "đặt lon vào giỏ", "place can in basket", "can basket"],
    "place_cans_plasticbox": ["bỏ lon vào hộp nhựa", "đặt các lon vào hộp", "place cans in plastic box", "cans plastic box"],
    "place_container_plate": ["đặt hộp lên đĩa", "đặt hộp nhựa lên đĩa", "place container on plate", "container plate"],
    "place_dual_shoes": ["đặt đôi giày", "xếp đôi giày", "đặt hai chiếc giày", "place both shoes", "dual shoes"],
    "place_empty_cup": ["đặt cốc rỗng", "đặt ly rỗng", "place empty cup", "empty cup"],
    "place_fan": ["đặt quạt", "di chuyển quạt", "place fan", "move fan"],
    "place_mouse_pad": ["đặt chuột lên đệm", "chuột máy tính lên tấm lót", "place mouse on pad", "mouse pad"],
    "place_object_basket": ["đặt vật vào giỏ", "bỏ vật vào giỏ", "place object in basket", "object basket"],
    "place_object_scale": ["đặt vật lên cân", "cân vật", "place object on scale", "object scale"],
    "place_object_stand": ["đặt vật lên giá", "đặt vật lên đế", "place object on stand", "object stand"],
    "place_phone_stand": ["đặt điện thoại lên giá", "gắn điện thoại lên đế", "place phone on stand", "phone stand"],
    "place_shoe": ["đặt giày", "đặt một chiếc giày", "place shoe", "place a shoe"],
    "press_stapler": ["bấm dập ghim", "nhấn dập ghim", "press stapler", "staple press"],
    "put_bottles_dustbin": ["bỏ chai vào thùng rác", "vứt chai vào thùng rác", "put bottles in dustbin", "bottles dustbin"],
    "put_object_cabinet": ["cất vật vào tủ", "bỏ vật vào tủ", "put object in cabinet", "object cabinet"],
    "rotate_qrcode": ["xoay mã qr", "xoay qr code", "quay mã qr", "rotate qr code", "rotate qrcode"],
    "scan_object": ["quét vật", "quét mã vật", "scan object", "scan an object"],
    "shake_bottle": ["lắc chai", "lắc lọ", "shake bottle"],
    "shake_bottle_horizontally": ["lắc chai ngang", "lắc ngang chai", "shake bottle horizontally", "horizontal shake"],
    "stack_blocks_three": ["chồng 3 khối", "chồng ba khối", "xếp ba khối", "xếp 3 khối", "stack three blocks", "stack 3 blocks"],
    "stack_blocks_two": ["chồng 2 khối", "chồng hai khối", "xếp hai khối", "xếp 2 khối", "stack two blocks", "stack 2 blocks"],
    "stack_bowls_three": ["chồng 3 bát", "chồng ba bát", "xếp ba bát", "xếp 3 bát", "stack three bowls", "stack 3 bowls"],
    "stack_bowls_two": ["chồng 2 bát", "chồng hai bát", "xếp hai bát", "xếp 2 bát", "stack two bowls", "stack 2 bowls"],
    "stamp_seal": ["đóng dấu", "ấn con dấu", "dập con dấu", "stamp seal", "stamp a seal"],
    "turn_switch": ["bật công tắc", "gạt công tắc", "bấm công tắc", "công tắc", "turn switch", "flip switch"],
}

DUAL_HINTS = [
    "hai tay", "2 tay", "hai canh tay", "ca hai tay", "both arms", "dual arm",
    "dual-arm", "two arms", "two-handed", "two handed",
]
SINGLE_HINTS = ["mot tay", "1 tay", "single arm", "single-arm", "one arm", "one-handed"]

_SAMPLE_PROMPTS = [
    "gắp chai thuốc đặt lên tấm lót",
    "xếp 3 khối chồng lên nhau",
    "mở lò vi sóng",
    "mở laptop",
    "bỏ chai vào thùng rác",
    "bấm công tắc",
    "nhặt hai chai",
    "chồng 3 bát",
]

_DISPLAY_NAMES = {
    "adjust_bottle": "Adjust Bottle",
    "beat_block_hammer": "Beat Block with Hammer",
    "blocks_ranking_rgb": "Rank Blocks by Color",
    "blocks_ranking_size": "Rank Blocks by Size",
    "click_alarmclock": "Press Alarm Clock",
    "click_bell": "Ring the Bell",
    "dump_bin_bigbin": "Dump Trash Bin",
    "grab_roller": "Grab Roller",
    "handover_block": "Handover Block",
    "handover_mic": "Handover Microphone",
    "hanging_mug": "Hang Mug",
    "lift_pot": "Lift Pot",
    "move_can_pot": "Move Can into Pot",
    "move_pillbottle_pad": "Move Pill Bottle to Pad",
    "move_playingcard_away": "Move Playing Card Away",
    "move_stapler_pad": "Move Stapler to Pad",
    "open_laptop": "Open Laptop",
    "open_microwave": "Open Microwave",
    "pick_diverse_bottles": "Pick Diverse Bottles",
    "pick_dual_bottles": "Pick Two Bottles",
    "place_a2b_left": "Place A to B (Left)",
    "place_a2b_right": "Place A to B (Right)",
    "place_bread_basket": "Place Bread in Basket",
    "place_bread_skillet": "Place Bread in Skillet",
    "place_burger_fries": "Place Burger and Fries",
    "place_can_basket": "Place Can in Basket",
    "place_cans_plasticbox": "Place Cans in Plastic Box",
    "place_container_plate": "Place Container on Plate",
    "place_dual_shoes": "Place Pair of Shoes",
    "place_empty_cup": "Place Empty Cup",
    "place_fan": "Place Fan",
    "place_mouse_pad": "Place Mouse on Pad",
    "place_object_basket": "Place Object in Basket",
    "place_object_scale": "Place Object on Scale",
    "place_object_stand": "Place Object on Stand",
    "place_phone_stand": "Place Phone on Stand",
    "place_shoe": "Place Shoe",
    "press_stapler": "Press Stapler",
    "put_bottles_dustbin": "Put Bottles in Dustbin",
    "put_object_cabinet": "Put Object in Cabinet",
    "rotate_qrcode": "Rotate QR Code",
    "scan_object": "Scan Object",
    "shake_bottle": "Shake Bottle",
    "shake_bottle_horizontally": "Shake Bottle Horizontally",
    "stack_blocks_three": "Stack Three Blocks",
    "stack_blocks_two": "Stack Two Blocks",
    "stack_bowls_three": "Stack Three Bowls",
    "stack_bowls_two": "Stack Two Bowls",
    "stamp_seal": "Stamp Seal",
    "turn_switch": "Turn Switch",
}


_STOPWORDS = {"the", "a", "an"}


def normalize(text: str) -> str:
    """Lowercase, strip Vietnamese diacritics and punctuation."""
    text = text.replace("đ", "d").replace("Đ", "D")
    text = unicodedata.normalize("NFD", text)
    text = "".join(ch for ch in text if unicodedata.category(ch) != "Mn")
    text = text.casefold()
    text = re.sub(r"[^a-z0-9]+", " ", text)
    tokens = [token for token in text.split() if token not in _STOPWORDS]
    return " ".join(tokens)


_KEYWORDS = {task: [normalize(phrase) for phrase in phrases] for task, phrases in _RAW_KEYWORDS.items()}


def _single_arm_tasks(repo: Path) -> set[str]:
    source = (repo / "script" / "collect_data.py").read_text(encoding="utf-8")
    match = re.search(r"PANTHERA_SINGLE_ARM_TASKS\s*=\s*frozenset\(\{(.*?)\}\)", source, re.S)
    if not match:
        return set()
    return set(re.findall(r'"([^"]+)"', match.group(1)))


def available_tasks(repo: Path) -> dict[str, dict[str, object]]:
    """Return {task: {single: bool, dual: bool, config_single, config_dual}}."""
    repo = Path(repo)
    config_dir = repo / "task_config"
    single_set = _single_arm_tasks(repo)
    tasks: dict[str, dict[str, object]] = {}
    for path in config_dir.glob("*_panthera.yml"):
        task = path.name[: -len("_panthera.yml")]
        tasks.setdefault(task, {})["dual"] = True
    for path in config_dir.glob("*_panthera_single.yml"):
        task = path.name[: -len("_panthera_single.yml")]
        tasks.setdefault(task, {})["single"] = True
    for task in single_set:
        if (config_dir / f"{task}_panthera.yml").is_file():
            tasks.setdefault(task, {})["single"] = True
    for task, info in tasks.items():
        info["config_dual"] = f"{task}_panthera" if info.get("dual") else None
        info["config_single"] = f"{task}_panthera_single" if info.get("single") else None
    return tasks


def _score(task: str, prompt_norm: str) -> tuple[float, list[str]]:
    score = 0.0
    matched: list[str] = []
    task_phrase = normalize(task.replace("_", " "))
    if task_phrase and task_phrase in prompt_norm:
        score += 60.0
        matched.append(task_phrase)
    prompt_tokens = set(prompt_norm.split())
    name_tokens = set(task_phrase.split())
    overlap = prompt_tokens & name_tokens
    if overlap:
        score += 1.5 * len(overlap)
    for phrase in _KEYWORDS.get(task, []):
        if not phrase:
            continue
        if re.search(r"(?<![a-z0-9])" + re.escape(phrase) + r"(?![a-z0-9])", prompt_norm):
            score += 8.0 + 2.0 * len(phrase.split())
            matched.append(phrase)
    return score, matched


def resolve(prompt: str, repo: Path, force_arm: str | None = None) -> dict:
    """Resolve a prompt to a task/config. Raises ValueError when ambiguous."""
    prompt = (prompt or "").strip()
    if not prompt:
        raise ValueError("Prompt rỗng")
    if len(prompt) > 500:
        raise ValueError("Prompt quá dài (tối đa 500 ký tự)")
    prompt_norm = normalize(prompt)
    tasks = available_tasks(repo)
    scored = []
    for task in tasks:
        score, matched = _score(task, prompt_norm)
        if score > 0:
            scored.append((score, task, matched))
    scored.sort(key=lambda item: (-item[0], item[1]))
    if not scored or scored[0][0] < 6.0:
        raise ValueError(
            "Không khớp task nào. Thử: " + "; ".join(_SAMPLE_PROMPTS[:4])
        )
    best_score, best_task, matched = scored[0]
    info = tasks[best_task]
    arm_mode = _choose_arm(info, force_arm, prompt_norm)
    config = info.get("config_single") if arm_mode == "single" else info.get("config_dual")
    if not config:
        raise ValueError(f"Task {best_task} không có cấu hình {arm_mode}")

    alternatives = [
        {"task": task, "score": round(score, 1)} for score, task, _ in scored[1:5] if task != best_task
    ]
    return {
        "task": best_task,
        "config": config,
        "arm_mode": arm_mode,
        "score": round(best_score, 1),
        "matched": matched[:6],
        "alternatives": alternatives,
        "prompt": prompt,
    }


def _choose_arm(info: dict, force_arm: str | None, prompt_norm: str = "") -> str:
    arm_mode = None
    if force_arm in ("single", "dual"):
        arm_mode = force_arm
    elif any(phrase in prompt_norm for phrase in map(normalize, DUAL_HINTS)):
        arm_mode = "dual"
    elif any(phrase in prompt_norm for phrase in map(normalize, SINGLE_HINTS)):
        arm_mode = "single"
    if arm_mode is None:
        arm_mode = "single" if info.get("single") else "dual"
    if arm_mode == "single" and not info.get("single"):
        arm_mode = "dual"
    if arm_mode == "dual" and not info.get("dual"):
        arm_mode = "single"
    return arm_mode


def display_name(task: str) -> str:
    return _DISPLAY_NAMES.get(task, task.replace("_", " ").title())


def suggestions_for(task: str, limit: int = 3) -> list[str]:
    phrases = _RAW_KEYWORDS.get(task, [])
    vietnamese = [phrase for phrase in phrases if normalize(phrase) != phrase.casefold()]
    chosen = vietnamese or phrases
    result = []
    for phrase in chosen:
        if phrase not in result:
            result.append(phrase)
        if len(result) >= limit:
            break
    return result or [display_name(task)]


def resolve_explicit(task: str, repo: Path, force_arm: str | None = None, prompt: str = "") -> dict:
    """Resolve a task chosen explicitly in the UI (prompt may be empty)."""
    tasks = available_tasks(repo)
    if task not in tasks:
        raise ValueError(f"Task không tồn tại: {task}")
    info = tasks[task]
    arm_mode = _choose_arm(info, force_arm, normalize(prompt))
    config = info.get("config_single") if arm_mode == "single" else info.get("config_dual")
    if not config:
        raise ValueError(f"Task {task} không có cấu hình {arm_mode}")
    return {
        "task": task,
        "config": config,
        "arm_mode": arm_mode,
        "score": None,
        "matched": [],
        "alternatives": [],
        "prompt": prompt,
    }


def resolve_request(
    prompt: str = "", repo: Path | None = None, task: str | None = None, force_arm: str | None = None
) -> dict:
    """Resolve either an explicit task or a free-text prompt."""
    if repo is None:
        raise ValueError("Missing repo path")
    if task:
        return resolve_explicit(task, repo, force_arm=force_arm, prompt=(prompt or "").strip())
    return resolve(prompt or "", repo, force_arm=force_arm)


def sample_prompts() -> list[str]:
    return list(_SAMPLE_PROMPTS)
