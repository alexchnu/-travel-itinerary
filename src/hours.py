from __future__ import annotations

import re
from datetime import time

DAY_MAP = {"mo": 0, "tu": 1, "we": 2, "th": 3, "fr": 4, "sa": 5, "su": 6}
DAY_NAMES = ["mo", "tu", "we", "th", "fr", "sa", "su"]


def _parse_time(t: str) -> time | None:
    t = t.strip()
    match = re.match(r"^(\d{1,2}):(\d{2})$", t)
    if not match:
        return None
    h, m = int(match.group(1)), int(match.group(2))
    if h == 24:
        h = 23
        m = 59
    if 0 <= h <= 23 and 0 <= m <= 59:
        return time(h, m)
    return None


def _expand_day_range(day_spec: str) -> set[int]:
    day_spec = day_spec.strip().lower()
    days: set[int] = set()

    for part in day_spec.split(","):
        part = part.strip()
        if "-" in part:
            start_str, end_str = part.split("-", 1)
            start = DAY_MAP.get(start_str.strip())
            end = DAY_MAP.get(end_str.strip())
            if start is not None and end is not None:
                if start <= end:
                    days.update(range(start, end + 1))
                else:
                    days.update(range(start, 7))
                    days.update(range(0, end + 1))
        else:
            d = DAY_MAP.get(part)
            if d is not None:
                days.add(d)

    return days


def is_open(opening_hours: str | None, weekday: int, check_time: time) -> bool | None:
    if not opening_hours:
        return None

    oh = opening_hours.strip()

    if oh.lower() in ("24/7", "mo-su 00:00-24:00"):
        return True

    if "sunrise" in oh.lower() or "sunset" in oh.lower() or "dawn" in oh.lower():
        return None

    if "off" == oh.lower() or "closed" == oh.lower():
        return False

    rules = [r.strip() for r in oh.split(";") if r.strip()]

    for rule in reversed(rules):
        rule_lower = rule.lower().strip()

        if rule_lower == "ph off" or rule_lower.startswith("ph "):
            continue

        time_match = re.search(r"(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})", rule)
        if not time_match:
            continue

        open_t = _parse_time(time_match.group(1))
        close_t = _parse_time(time_match.group(2))
        if not open_t or not close_t:
            continue

        day_part = rule[: time_match.start()].strip().rstrip(",")

        if day_part:
            applicable_days = _expand_day_range(day_part)
        else:
            applicable_days = set(range(7))

        if weekday not in applicable_days:
            continue

        if open_t <= close_t:
            if open_t <= check_time <= close_t:
                return True
        else:
            if check_time >= open_t or check_time <= close_t:
                return True

        return False

    return None
