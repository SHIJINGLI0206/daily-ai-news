"""Export ranked public trends for the static dashboard."""

import argparse
import asyncio
import logging
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit

from .config import Settings
from .ranking import rank_items
from .schemas import TrendListResponse
from .sources import build_adapters, collect_all

logger = logging.getLogger(__name__)


def is_public_link(href: str) -> bool:
    """Accept web links suitable for rendering in the dashboard."""
    try:
        url = urlsplit(href)
        return url.scheme in {"http", "https"} and bool(url.hostname)
    except ValueError:
        return False


async def collect_snapshot(settings: Settings) -> TrendListResponse:
    """Reuse the API's source adapters and ranking for a standalone build."""
    adapters = build_adapters(settings)
    items, errors = await collect_all(adapters, settings)
    for error in errors:
        logger.warning("Source collection failed: %s", error)

    generated_at = datetime.now(timezone.utc)
    ranked = rank_items(
        (item for item in items if is_public_link(item.href)),
        now=generated_at,
    )
    if not ranked:
        raise SystemExit("No public trends collected. Keeping the previous deployment.")

    return TrendListResponse(
        items=ranked,
        generated_at=generated_at,
        source_count=len(adapters),
    )


def main() -> None:
    """Write the snapshot only after at least one usable trend is collected."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="Path to the trend snapshot JSON")
    output: Path = parser.parse_args().output

    logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
    snapshot = asyncio.run(collect_snapshot(Settings.from_env()))
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(snapshot.model_dump_json() + "\n", encoding="utf-8")
    logger.info("Exported %d trends", len(snapshot.items))


if __name__ == "__main__":
    main()
