from __future__ import annotations

import asyncio
import re
from urllib.parse import quote

import httpx

_cache: dict[str, dict] = {}
_semaphore = asyncio.Semaphore(5)

HEADERS = {"User-Agent": "TravelItineraryGenerator/2.0"}


def _parse_wikipedia_tag(tag: str) -> tuple[str, str]:
    match = re.match(r"^([a-z]{2,3}):(.+)$", tag)
    if match:
        return match.group(1), match.group(2)
    return "en", tag


async def _fetch_summary(lang: str, title: str, client: httpx.AsyncClient) -> dict:
    cache_key = f"{lang}:{title}"
    if cache_key in _cache:
        return _cache[cache_key]

    url = f"https://{lang}.wikipedia.org/api/rest_v1/page/summary/{quote(title, safe='')}"
    try:
        async with _semaphore:
            resp = await client.get(url)
        if resp.status_code != 200:
            return {}
        data = resp.json()
        result = {}
        if data.get("extract"):
            extract = data["extract"]
            if len(extract) > 200:
                extract = extract[:197].rsplit(" ", 1)[0] + "..."
            result["excerpt"] = extract
        if data.get("thumbnail", {}).get("source"):
            result["image_url"] = data["thumbnail"]["source"]
        if data.get("content_urls", {}).get("desktop", {}).get("page"):
            result["wiki_url"] = data["content_urls"]["desktop"]["page"]
        _cache[cache_key] = result
        return result
    except Exception:
        return {}


async def _fetch_via_wikidata(qid: str, client: httpx.AsyncClient) -> dict:
    cache_key = f"wd:{qid}"
    if cache_key in _cache:
        return _cache[cache_key]

    url = f"https://www.wikidata.org/w/api.php"
    params = {
        "action": "wbgetentities",
        "ids": qid,
        "props": "sitelinks",
        "format": "json",
    }
    try:
        async with _semaphore:
            resp = await client.get(url, params=params)
        if resp.status_code != 200:
            return {}
        data = resp.json()
        entity = data.get("entities", {}).get(qid, {})
        sitelinks = entity.get("sitelinks", {})

        for wiki_key in ["enwiki", "ukwiki", "dewiki", "frwiki", "eswiki", "plwiki"]:
            if wiki_key in sitelinks:
                lang = wiki_key.replace("wiki", "")
                title = sitelinks[wiki_key]["title"]
                result = await _fetch_summary(lang, title, client)
                _cache[cache_key] = result
                return result
        return {}
    except Exception:
        return {}


async def _enrich_single(poi: dict, client: httpx.AsyncClient) -> dict:
    if poi.get("wikipedia"):
        lang, title = _parse_wikipedia_tag(poi["wikipedia"])
        result = await _fetch_summary(lang, title, client)
        if result:
            poi.update(result)
            return poi

    if poi.get("wikidata"):
        result = await _fetch_via_wikidata(poi["wikidata"], client)
        if result:
            poi.update(result)

    return poi


async def enrich_pois(pois: list[dict]) -> list[dict]:
    async with httpx.AsyncClient(timeout=10, headers=HEADERS) as client:
        tasks = [_enrich_single(poi, client) for poi in pois]
        return await asyncio.gather(*tasks)
