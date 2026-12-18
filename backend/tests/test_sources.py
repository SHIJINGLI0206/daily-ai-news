from datetime import datetime, timedelta, timezone

import httpx
import pytest

from app.config import Settings
from app.ranking import rank_items
from app.sources import (
    AnthropicNewsAdapter,
    DeepSeekNewsAdapter,
    FeedConfig,
    HuggingFaceAdapter,
    RSSAdapter,
    XAINewsAdapter,
)


@pytest.mark.asyncio
async def test_rss_keeps_only_recent_dated_stories_in_publication_order() -> None:
    now = datetime.now(timezone.utc)
    newest = now - timedelta(hours=2)
    older = now - timedelta(days=3)
    stale = now - timedelta(days=8)
    future = now + timedelta(days=1)
    feed = f"""<feed xmlns="http://www.w3.org/2005/Atom">
        <entry><title>Older story</title><link href="/older"/>
            <published>{older.isoformat()}</published></entry>
        <entry><title>Update only</title><link href="/updated"/>
            <updated>{newest.isoformat()}</updated></entry>
        <entry><title>Invalid date</title><link href="/invalid"/>
            <published>unknown</published></entry>
        <entry><title>Stale story</title><link href="/stale"/>
            <published>{stale.isoformat()}</published></entry>
        <entry><title>Future story</title><link href="/future"/>
            <published>{future.isoformat()}</published></entry>
        <entry><title>Newest story</title><link rel="self" href="/metadata"/>
            <link href="/newest"/><published>{newest.isoformat()}</published></entry>
    </feed>"""
    adapter = RSSAdapter(
        FeedConfig("test", "Test publisher", "https://example.com/feed", "Models"),
        Settings.from_env(),
    )
    transport = httpx.MockTransport(lambda _: httpx.Response(200, text=feed))
    async with httpx.AsyncClient(transport=transport) as client:
        items = await adapter.collect(client)

    assert [item.title for item in items] == ["Newest story", "Older story"]
    assert items[0].href == "https://example.com/newest"
    assert rank_items(items, now)[0].published == newest.isoformat()


@pytest.mark.asyncio
async def test_downloads_do_not_make_an_old_model_a_new_release() -> None:
    model_data = [
        {"id": "example/old-model", "downloads": 50_000, "createdAt": "2022-03-02T23:29:04Z"},
        {"id": "example/missing-date", "downloads": 90_000},
    ]
    transport = httpx.MockTransport(lambda _: httpx.Response(200, json=model_data))
    async with httpx.AsyncClient(transport=transport) as client:
        items = await HuggingFaceAdapter(Settings.from_env()).collect(client)

    assert [item.title for item in items] == ["example/old-model"]
    assert items[0].published_at.date().isoformat() == "2022-03-02"
    assert items[0].metrics["signal"] == "50,000 downloads"


@pytest.mark.asyncio
async def test_anthropic_uses_dated_announcements_from_official_links() -> None:
    now = datetime.now(timezone.utc)
    yesterday = now - timedelta(days=1)
    recent = yesterday.strftime("%b %d, %Y")
    stale = (now - timedelta(days=8)).strftime("%b %d, %Y")
    feed = f"""<ul>
        <li data-listing-row="stale">
            <a href="/news/stale"><h3>Old announcement</h3></a><time>{stale}</time>
        </li>
        <li data-listing-row="latest">
            <a href="/release"><span><h3>New announcement</h3></span></a><time>{recent}</time>
        </li>
        <li data-listing-row="external">
            <a href="https://example.com/news"><h3>Unofficial headline</h3></a><time>{recent}</time>
        </li>
        <li data-listing-row="undated"><a href="/news/undated"><h3>Missing date</h3></a></li>
    </ul>"""
    transport = httpx.MockTransport(lambda _: httpx.Response(200, text=feed))
    async with httpx.AsyncClient(transport=transport) as client:
        items = await AnthropicNewsAdapter(Settings.from_env()).collect(client)

    assert [item.title for item in items] == ["New announcement"]
    assert items[0].source == "Anthropic"
    assert items[0].href == "https://www.anthropic.com/release"
    assert items[0].published_at.date() == yesterday.date()


@pytest.mark.asyncio
async def test_xai_preserves_the_date_and_link_from_the_original_post() -> None:
    now = datetime.now(timezone.utc)
    published = (now - timedelta(days=2)).date()
    stale = (now - timedelta(days=8)).date()
    pages = {
        "/news": f"""
            <a href="/news/current" data-track="news.featured.current">Read the post</a>
            <a href="/news/undated" data-track="news.card.undated">Undated</a>
            <a href="/news/old" data-track="news.list.old"><time datetime="{stale}">Old</time></a>
        """,
        "/news/current": f'<article><time datetime="{published}"></time><h1>Actual headline</h1></article>',
        "/news/undated": "<article><h1>Missing publication date</h1></article>",
    }
    transport = httpx.MockTransport(lambda request: httpx.Response(200, text=pages[request.url.path]))
    async with httpx.AsyncClient(transport=transport) as client:
        items = await XAINewsAdapter(Settings.from_env()).collect(client)

    assert [item.title for item in items] == ["Actual headline"]
    assert items[0].href == "https://grok.com/news/current"
    assert items[0].published_at.date() == published


@pytest.mark.asyncio
async def test_deepseek_pairs_index_date_with_original_announcement() -> None:
    now = datetime.now(timezone.utc)
    published = now - timedelta(days=2)
    stale = now - timedelta(days=8)
    pages = {
        "/": '<nav><a class="ds-section-tab" href="/news/latest-release/">News</a></nav>',
        "/news/latest-release/": f"""
            <aside>
              <a href="/news/previous/" class="menu__link">Older release {stale:%Y/%m/%d}</a>
              <a href="/news/latest-release/" class="menu__link">Latest release {published:%Y/%m/%d}</a>
            </aside>
            <h1>Original release headline</h1>
        """,
    }
    transport = httpx.MockTransport(lambda request: httpx.Response(200, text=pages[request.url.path]))
    async with httpx.AsyncClient(transport=transport) as client:
        items = await DeepSeekNewsAdapter(Settings.from_env()).collect(client)

    assert [item.title for item in items] == ["Original release headline"]
    assert items[0].href == "https://api-docs.deepseek.com/news/latest-release/"
    assert items[0].published_at.date() == published.date()
