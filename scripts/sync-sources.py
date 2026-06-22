#!/usr/bin/env python3
"""Sync active AI Radar sources from Notion into config/sources.json."""

from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


DEFAULT_SOURCE = {
    "name": "OpenAI News",
    "type": "Fuente oficial",
    "url": "https://openai.com/news/",
    "notes": "Fallback minimo cuando Notion y cache local no estan disponibles.",
    "last_reviewed": None,
}


def utc_now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def load_cache(path: Path) -> dict[str, Any] | None:
    try:
        with path.open(encoding="utf-8") as cache_file:
            cache = json.load(cache_file)
    except (FileNotFoundError, json.JSONDecodeError, OSError):
        return None

    if isinstance(cache.get("sources"), list) and cache["sources"]:
        return cache
    return None


def query_notion_sources(api_key: str, database_id: str, api_base_url: str) -> list[dict[str, Any]]:
    payload = {
        "filter": {
            "property": "Status",
            "select": {
                "equals": "Activa",
            },
        },
        "page_size": 100,
    }
    results: list[dict[str, Any]] = []
    next_cursor: str | None = None

    while True:
        if next_cursor:
            payload["start_cursor"] = next_cursor

        request = urllib.request.Request(
            f"{api_base_url.rstrip('/')}/databases/{database_id}/query",
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "authorization": f"Bearer {api_key}",
                "content-type": "application/json",
                "notion-version": "2022-06-28",
            },
            method="POST",
        )
        with urllib.request.urlopen(request, timeout=20) as response:
            body = json.loads(response.read().decode("utf-8"))

        results.extend(body.get("results", []))
        next_cursor = body.get("next_cursor")
        if not body.get("has_more") or not next_cursor:
            break

    return [source for source in map(page_to_source, results) if source]


def page_to_source(page: dict[str, Any]) -> dict[str, Any] | None:
    properties = page.get("properties", {})
    name = title_text(properties.get("Source"))
    source_type = select_name(properties.get("Type"))
    url = url_value(properties.get("URL"))
    if not name or not source_type or not url:
        return None

    return {
        "name": name,
        "type": source_type,
        "url": url,
        "notes": rich_text(properties.get("Notes")),
        "last_reviewed": date_start(properties.get("Last Reviewed")),
    }


def title_text(property_value: dict[str, Any] | None) -> str:
    return "".join(part.get("plain_text", "") for part in property_value_or(property_value).get("title", [])).strip()


def rich_text(property_value: dict[str, Any] | None) -> str:
    return "".join(part.get("plain_text", "") for part in property_value_or(property_value).get("rich_text", [])).strip()


def select_name(property_value: dict[str, Any] | None) -> str:
    selected = property_value_or(property_value).get("select")
    return selected.get("name", "") if isinstance(selected, dict) else ""


def url_value(property_value: dict[str, Any] | None) -> str:
    value = property_value_or(property_value).get("url")
    return value if isinstance(value, str) else ""


def date_start(property_value: dict[str, Any] | None) -> str | None:
    date_value = property_value_or(property_value).get("date")
    if isinstance(date_value, dict):
        return date_value.get("start")
    return None


def property_value_or(property_value: dict[str, Any] | None) -> dict[str, Any]:
    return property_value if isinstance(property_value, dict) else {}


def build_sources_config(
    sources: list[dict[str, Any]],
    generated_at: str,
    cache: dict[str, Any] | None,
    database_id: str | None,
) -> dict[str, Any]:
    sorted_sources = sorted(sources, key=lambda source: (source["type"], source["name"]))
    source_metadata = cache.get("source", {}) if cache else {}
    return {
        "version": 1,
        "generated_at": generated_at,
        "source": {
            "kind": "notion",
            "database": "AI Radar Sources",
            "database_url": source_metadata.get("database_url") or notion_database_url(database_id),
            "data_source_url": source_metadata.get("data_source_url") or "",
        },
        "sources": sorted_sources,
    }


def notion_database_url(database_id: str | None) -> str:
    return f"https://www.notion.so/{database_id.replace('-', '')}" if database_id else ""


def write_json(path: Path, payload: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Sync active AI Radar sources from Notion.")
    parser.add_argument("--output", type=Path, default=Path("config/sources.json"))
    parser.add_argument("--cache", type=Path, default=Path("config/sources.json"))
    return parser


def main() -> int:
    args = build_parser().parse_args()
    generated_at = utc_now()
    cache = load_cache(args.cache)
    api_key = os.environ.get("NOTION_API_KEY", "")
    database_id = os.environ.get("NOTION_DATABASE_ID", "")
    api_base_url = os.environ.get("NOTION_API_BASE_URL", "https://api.notion.com/v1")

    source_fallback = {
        "used": False,
    }

    try:
        if not api_key or not database_id:
            raise RuntimeError("NOTION_API_KEY and NOTION_DATABASE_ID are required")
        sources = query_notion_sources(api_key, database_id, api_base_url)
        if not sources:
            raise RuntimeError("Notion returned no active sources")
    except (RuntimeError, urllib.error.URLError, urllib.error.HTTPError, TimeoutError) as error:
        source_fallback = {
            "used": True,
            "reason": str(error),
        }
        if cache:
            source_fallback["cache_generated_at"] = cache.get("generated_at")
            sources = cache["sources"]
        else:
            sources = [DEFAULT_SOURCE]

    config = build_sources_config(sources, generated_at, cache, database_id)
    write_json(args.output, config)
    json.dump(
        {
            "source_fallback": source_fallback,
            "source_count": len(config["sources"]),
            "output": str(args.output),
        },
        sys.stdout,
        ensure_ascii=False,
        indent=2,
    )
    sys.stdout.write("\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
