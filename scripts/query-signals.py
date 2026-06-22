#!/usr/bin/env python3
"""Query signals from a daily AI Radar snapshot."""

from __future__ import annotations

import argparse
import json
import sys
from datetime import date as calendar_date
from pathlib import Path
from typing import Any, Callable


LEVEL_RANK = {"low": 1, "medium": 2, "high": 3}


def positive_integer(value: str) -> int:
    count = int(value)
    if count < 1:
        raise argparse.ArgumentTypeError("must be greater than zero")
    return count


def iso_date(value: str) -> str:
    try:
        parsed = calendar_date.fromisoformat(value)
    except ValueError as error:
        raise argparse.ArgumentTypeError("must use YYYY-MM-DD") from error
    if parsed.isoformat() != value:
        raise argparse.ArgumentTypeError("must use YYYY-MM-DD")
    return value


def latest_date(snapshots_dir: Path) -> str:
    dates = sorted(path.stem for path in snapshots_dir.glob("????-??-??.json"))
    if not dates:
        raise FileNotFoundError(f"no daily snapshots found in {snapshots_dir}")
    return dates[-1]


def load_signals(snapshots_dir: Path, date: str) -> list[dict[str, Any]]:
    snapshot_path = snapshots_dir / f"{date}.json"
    with snapshot_path.open(encoding="utf-8") as snapshot_file:
        snapshot = json.load(snapshot_file)

    signals = snapshot.get("signals")
    if not isinstance(signals, list):
        raise ValueError(f"{snapshot_path} does not contain a signals array")
    return signals


def order_signals(
    signals: list[dict[str, Any]], order: str
) -> list[dict[str, Any]]:
    if order == "original":
        return list(signals)

    field, direction = order.rsplit("-", 1)
    reverse = direction == "desc"
    key_functions: dict[str, Callable[[dict[str, Any]], Any]] = {
        "impact": lambda signal: LEVEL_RANK.get(
            signal.get("impact", {}).get("level"), 0
        ),
        "evidence": lambda signal: LEVEL_RANK.get(
            signal.get("evidence", {}).get("strength"), 0
        ),
        "title": lambda signal: signal.get("title", "").casefold(),
        "category": lambda signal: signal.get("category", "").casefold(),
    }
    return sorted(signals, key=key_functions[field], reverse=reverse)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Return N signals from an AI Radar daily JSON snapshot."
    )
    parser.add_argument(
        "--date",
        type=iso_date,
        help="Snapshot date in YYYY-MM-DD format. Defaults to the latest available date.",
    )
    parser.add_argument(
        "--count",
        "-n",
        type=positive_integer,
        default=5,
        help="Maximum number of signals to return (default: 5).",
    )
    parser.add_argument(
        "--order",
        choices=(
            "original",
            "impact-desc",
            "impact-asc",
            "evidence-desc",
            "evidence-asc",
            "title-asc",
            "title-desc",
            "category-asc",
            "category-desc",
        ),
        default="original",
        help="Signal ordering (default: original).",
    )
    parser.add_argument(
        "--snapshots-dir",
        type=Path,
        default=Path("snapshots/daily"),
        help="Directory containing daily snapshots (default: snapshots/daily).",
    )
    return parser


def main() -> int:
    args = build_parser().parse_args()

    try:
        date = args.date or latest_date(args.snapshots_dir)
        signals = load_signals(args.snapshots_dir, date)
        selected = order_signals(signals, args.order)[: args.count]
    except (FileNotFoundError, json.JSONDecodeError, OSError, ValueError) as error:
        print(f"error: {error}", file=sys.stderr)
        return 1

    json.dump(selected, sys.stdout, ensure_ascii=False, indent=2)
    sys.stdout.write("\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
