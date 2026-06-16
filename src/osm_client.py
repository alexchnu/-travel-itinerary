from __future__ import annotations

import httpx

from .config import OVERPASS_URL, POI_CATEGORIES, TAG_VISIT_MINUTES


def _build_overpass_query(
    lat: float, lon: float, radius_m: float, categories: list[str]
) -> str:
    tag_filters = []
    for cat in categories:
        cat_cfg = POI_CATEGORIES.get(cat)
        if not cat_cfg:
            continue
        for tag_dict in cat_cfg["osm_tags"]:
            for key, value in tag_dict.items():
                selector = f'["{key}"="{value}"]' if value != "*" else f'["{key}"]'
                tag_filters.append(
                    f"  node{selector}(around:{radius_m},{lat},{lon});\n"
                    f"  way{selector}(around:{radius_m},{lat},{lon});\n"
                    f"  relation{selector}(around:{radius_m},{lat},{lon});"
                )

    body = "\n".join(tag_filters)
    return f"[out:json][timeout:30];\n(\n{body}\n);\nout center tags;"


def _classify_element(tags: dict) -> str | None:
    for cat_id, cat_cfg in POI_CATEGORIES.items():
        for tag_dict in cat_cfg["osm_tags"]:
            for key, value in tag_dict.items():
                if key in tags:
                    if value == "*" or tags[key] == value:
                        return cat_id
    return None


def _get_visit_minutes(tags: dict, category: str) -> int:
    for key in ["tourism", "amenity", "historic", "leisure", "shop"]:
        val = tags.get(key)
        if val and val in TAG_VISIT_MINUTES:
            return TAG_VISIT_MINUTES[val]
    return POI_CATEGORIES[category]["visit_minutes"]


def _extract_coords(element: dict) -> tuple[float, float] | None:
    if element["type"] == "node":
        return element.get("lat"), element.get("lon")
    center = element.get("center")
    if center:
        return center.get("lat"), center.get("lon")
    return None


async def fetch_pois(
    lat: float,
    lon: float,
    radius_km: float,
    categories: list[str],
) -> list[dict]:
    import asyncio

    radius_m = radius_km * 1000
    query = _build_overpass_query(lat, lon, radius_m, categories)

    headers = {"User-Agent": "TravelItineraryGenerator/2.0"}
    data = None
    for attempt in range(3):
        try:
            async with httpx.AsyncClient(timeout=40, headers=headers) as client:
                resp = await client.post(OVERPASS_URL, data={"data": query})
                if resp.status_code == 429 or resp.status_code == 504:
                    await asyncio.sleep(2 * (attempt + 1))
                    continue
                resp.raise_for_status()
                data = resp.json()
                break
        except (httpx.TimeoutException, httpx.ConnectError):
            if attempt < 2:
                await asyncio.sleep(2 * (attempt + 1))
                continue
            raise

    if data is None:
        return []

    seen_names: set[str] = set()
    pois = []

    for el in data.get("elements", []):
        tags = el.get("tags", {})
        name = tags.get("name")
        if not name or name in seen_names:
            continue
        seen_names.add(name)

        coords = _extract_coords(el)
        if not coords or coords[0] is None:
            continue

        category = _classify_element(tags)
        if not category or category not in categories:
            continue

        pois.append(
            {
                "osm_id": el["id"],
                "name": name,
                "lat": coords[0],
                "lon": coords[1],
                "category": category,
                "category_label": POI_CATEGORIES[category]["label"],
                "icon": POI_CATEGORIES[category]["icon"],
                "visit_minutes": _get_visit_minutes(tags, category),
                "opening_hours": tags.get("opening_hours"),
                "wikipedia": tags.get("wikipedia"),
                "wikidata": tags.get("wikidata"),
                "website": tags.get("website"),
                "description": tags.get("description"),
            }
        )

    return pois
