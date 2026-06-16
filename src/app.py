from __future__ import annotations

from datetime import datetime, time
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from .config import MAX_RADIUS_KM, POI_CATEGORIES
from .enrichment import enrich_pois
from .hours import is_open
from .osm_client import fetch_pois
from .scoring import score_pois, diversified_selection
from .routing import get_route

STATIC_DIR = Path(__file__).resolve().parent.parent / "static"

app = FastAPI(title="Travel Itinerary Planner")
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


class ExploreRequest(BaseModel):
    lat: float
    lon: float
    radius_km: float = 3.0
    categories: list[str] = []
    category_weights: dict[str, float] = {}
    shown_osm_ids: list[int] = []


class NearbyRequest(BaseModel):
    lat: float
    lon: float
    radius_km: float = 1.5
    categories: list[str] = []
    excluded_osm_ids: list[int] = []
    category_weights: dict[str, float] = {}
    shown_osm_ids: list[int] = []


class RouteRequest(BaseModel):
    points: list[list[float]]


def _parse_time_now() -> tuple[int, time]:
    now = datetime.now()
    return now.weekday(), now.time()


@app.get("/")
async def index():
    return FileResponse(str(STATIC_DIR / "index.html"))


@app.get("/api/categories")
async def get_categories():
    return {
        cat_id: {"label": cfg["label"], "icon": cfg["icon"]}
        for cat_id, cfg in POI_CATEGORIES.items()
    }


@app.post("/api/pois/explore")
async def explore_pois(req: ExploreRequest):
    if req.radius_km > MAX_RADIUS_KM:
        raise HTTPException(400, f"Radius must be ≤ {MAX_RADIUS_KM} km")

    cats = req.categories or list(POI_CATEGORIES.keys())
    try:
        pois = await fetch_pois(req.lat, req.lon, req.radius_km, cats)
    except Exception:
        raise HTTPException(503, "Map data service temporarily unavailable, please retry")
    if not pois:
        raise HTTPException(404, "No places found in this area")

    weekday, now_time = _parse_time_now()
    for poi in pois:
        poi["is_open"] = is_open(poi.get("opening_hours"), weekday, now_time)

    scored = score_pois(
        pois, req.lat, req.lon, req.radius_km,
        max_results=50,
        category_weights=req.category_weights,
    )

    shown = set(req.shown_osm_ids)
    diverse = diversified_selection(scored, 12, max_per_cat=2, excluded_ids=shown)
    await enrich_pois(diverse)
    return {"pois": diverse}


@app.post("/api/pois/nearby")
async def nearby_pois(req: NearbyRequest):
    cats = req.categories or list(POI_CATEGORIES.keys())
    try:
        pois = await fetch_pois(req.lat, req.lon, req.radius_km, cats)
    except Exception:
        raise HTTPException(503, "Map data service temporarily unavailable, please retry")

    excluded = set(req.excluded_osm_ids)
    pois = [p for p in pois if p["osm_id"] not in excluded]

    if not pois:
        raise HTTPException(404, "No more places nearby")

    weekday, now_time = _parse_time_now()
    for poi in pois:
        poi["is_open"] = is_open(poi.get("opening_hours"), weekday, now_time)

    scored = score_pois(
        pois, req.lat, req.lon, req.radius_km,
        max_results=40,
        category_weights=req.category_weights,
    )

    shown = set(req.shown_osm_ids) | excluded
    diverse = diversified_selection(scored, 8, max_per_cat=2, excluded_ids=shown)
    await enrich_pois(diverse)
    return {"pois": diverse}


@app.post("/api/route")
async def compute_route(req: RouteRequest):
    if len(req.points) < 2:
        return {"geometry": [], "total_seconds": 0, "total_meters": 0, "legs": []}

    points = [(p[0], p[1]) for p in req.points]
    route = await get_route(points)
    return route
