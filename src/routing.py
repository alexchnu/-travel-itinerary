from __future__ import annotations

import httpx
import polyline as polyline_lib

from .config import OSRM_BASE_URL

WALKING_SPEED_MS = 5.0 / 3.6  # 5 km/h in m/s


def _walking_duration(distance_m: float) -> float:
    return distance_m / WALKING_SPEED_MS


async def get_distance_matrix(
    points: list[tuple[float, float]],
) -> list[list[float]]:
    if len(points) < 2:
        return [[0.0]]

    coords_str = ";".join(f"{lon},{lat}" for lat, lon in points)
    url = f"{OSRM_BASE_URL}/table/v1/driving/{coords_str}"

    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.get(url, params={"annotations": "distance"})
        resp.raise_for_status()
        data = resp.json()

    if data.get("code") != "Ok":
        raise RuntimeError(f"OSRM table error: {data.get('message', data.get('code'))}")

    distances = data["distances"]
    return [[_walking_duration(d) for d in row] for row in distances]


async def get_route(
    points: list[tuple[float, float]],
) -> dict:
    if len(points) < 2:
        return {"geometry": [], "total_seconds": 0, "legs": []}

    coords_str = ";".join(f"{lon},{lat}" for lat, lon in points)
    url = f"{OSRM_BASE_URL}/route/v1/driving/{coords_str}"

    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.get(
            url,
            params={"overview": "full", "geometries": "polyline", "steps": "false"},
        )
        resp.raise_for_status()
        data = resp.json()

    if data.get("code") != "Ok":
        raise RuntimeError(f"OSRM route error: {data.get('message', data.get('code'))}")

    route = data["routes"][0]
    decoded = polyline_lib.decode(route["geometry"])
    legs = [
        {
            "duration_seconds": _walking_duration(leg["distance"]),
            "distance_meters": leg["distance"],
        }
        for leg in route["legs"]
    ]
    total_distance = route["distance"]

    return {
        "geometry": [[lat, lon] for lat, lon in decoded],
        "total_seconds": _walking_duration(total_distance),
        "total_meters": total_distance,
        "legs": legs,
    }
