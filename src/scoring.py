from __future__ import annotations

import random
from collections import Counter

from .config import SCORING_WEIGHTS


def _popularity_score(poi: dict) -> float:
    score = 0.3
    if poi.get("wikipedia"):
        score += 0.25
    if poi.get("wikidata"):
        score += 0.15
    if poi.get("website"):
        score += 0.15
    if poi.get("description"):
        score += 0.05
    if poi.get("opening_hours"):
        score += 0.1
    return min(score, 1.0)


def _distance_from_center(poi: dict, center_lat: float, center_lon: float) -> float:
    from math import radians, sin, cos, sqrt, atan2

    lat1, lon1 = radians(center_lat), radians(center_lon)
    lat2, lon2 = radians(poi["lat"]), radians(poi["lon"])
    dlat, dlon = lat2 - lat1, lon2 - lon1
    a = sin(dlat / 2) ** 2 + cos(lat1) * cos(lat2) * sin(dlon / 2) ** 2
    return 6371 * 2 * atan2(sqrt(a), sqrt(1 - a))


def score_pois(
    pois: list[dict],
    center_lat: float,
    center_lon: float,
    radius_km: float,
    max_results: int = 30,
    category_weights: dict[str, float] | None = None,
) -> list[dict]:
    if not pois:
        return []

    category_weights = category_weights or {}
    w = SCORING_WEIGHTS

    for poi in pois:
        pop = _popularity_score(poi)
        dist = _distance_from_center(poi, center_lat, center_lon)
        dist_penalty = max(0.0, 1.0 - dist / radius_km)
        jitter = random.uniform(0.0, 0.08)

        base_score = (
            w["popularity"] * pop
            + w["distance_penalty"] * dist_penalty
            + jitter
        )

        pref_weight = category_weights.get(poi["category"], 0.0)
        multiplier = max(0.2, min(2.0, 1.0 + 0.2 * pref_weight))
        poi["score"] = base_score * multiplier

    pois.sort(key=lambda p: p["score"], reverse=True)
    return pois[:max_results]


def diversified_selection(
    pois: list[dict],
    n: int,
    max_per_cat: int = 2,
    excluded_ids: set | None = None,
) -> list[dict]:
    if not pois:
        return []

    excluded_ids = excluded_ids or set()
    available = [p for p in pois if p["osm_id"] not in excluded_ids]
    if not available:
        return []

    by_cat: dict[str, list[dict]] = {}
    for p in available:
        by_cat.setdefault(p["category"], []).append(p)

    for cat in by_cat:
        by_cat[cat].sort(key=lambda p: p.get("score", 0), reverse=True)

    result = []
    picked_ids = set()

    # Phase 1: one from each category (round-robin by score)
    cat_order = sorted(by_cat.keys(), key=lambda c: by_cat[c][0].get("score", 0) if by_cat[c] else 0, reverse=True)
    for cat in cat_order:
        if len(result) >= n:
            break
        for p in by_cat[cat]:
            if p["osm_id"] not in picked_ids:
                result.append(p)
                picked_ids.add(p["osm_id"])
                break

    # Phase 2: second from each category
    if len(result) < n:
        for cat in cat_order:
            if len(result) >= n:
                break
            count_in_result = sum(1 for r in result if r["category"] == cat)
            if count_in_result >= max_per_cat:
                continue
            for p in by_cat[cat]:
                if p["osm_id"] not in picked_ids:
                    result.append(p)
                    picked_ids.add(p["osm_id"])
                    break

    # Phase 3: fill rest with best remaining
    if len(result) < n:
        remaining = sorted(
            [p for p in available if p["osm_id"] not in picked_ids],
            key=lambda p: p.get("score", 0),
            reverse=True,
        )
        for p in remaining:
            if len(result) >= n:
                break
            cat_count = sum(1 for r in result if r["category"] == p["category"])
            if cat_count < max_per_cat + 1:
                result.append(p)
                picked_ids.add(p["osm_id"])

    return result
