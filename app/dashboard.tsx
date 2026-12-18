"use client";

import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  ChevronDown,
  CircleHelp,
  Clock3,
  ExternalLink,
  FileText,
  Flame,
  Github,
  LayoutDashboard,
  Library,
  Menu,
  Radio,
  Search,
  Settings2,
  Sparkles,
  Star,
  Tags,
  Users,
  X,
  Zap,
} from "lucide-react";
import { topics } from "@/lib/seed-data";
import { fetchTrendFeed, type TrendFeed } from "@/lib/services";
import type { TrendCategory, TrendItem } from "@/lib/types";

const navItems = [
  { label: "Today", icon: LayoutDashboard },
  { label: "Models", icon: Sparkles },
  { label: "Papers", icon: FileText },
  { label: "GitHub", icon: Github },
];

const utilityItems = [
  { label: "Topics", icon: Tags },
  { label: "Saved", icon: Bookmark },
  { label: "History", icon: Clock3 },
];

const categories: Array<"All" | TrendCategory> = ["All", "Agents", "Models", "Infrastructure", "Research", "Creative"];
const featuredPublishers = ["Anthropic", "Meta", "xAI", "DeepSeek"];
const briefPreviewSize = 10;
const newsWindowMs = 7 * 24 * 60 * 60 * 1000;
const briefDate = new Intl.DateTimeFormat("en-NZ", { dateStyle: "full", timeZone: "Pacific/Auckland" });
const briefTime = new Intl.DateTimeFormat("en-NZ", { timeStyle: "short", timeZone: "Pacific/Auckland" });
const publicationDate = new Intl.DateTimeFormat("en-NZ", { dateStyle: "medium", timeZone: "UTC" });

function formatPublicationDate(value: string) {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? publicationDate.format(timestamp) : "";
}

function IconButton({ label, active, children, onClick }: { label: string; active?: boolean; children: React.ReactNode; onClick?: () => void }) {
  return <button aria-label={label} className={`icon-button ${active ? "icon-button-active" : ""}`} onClick={onClick}>{children}</button>;
}

function Sidebar({ active, setActive, savedCount, mobileOpen, closeMobile, coverage, feedStatus }: { active: string; setActive: (item: string) => void; savedCount: number; mobileOpen: boolean; closeMobile: () => void; coverage: string; feedStatus: string }) {
  return (
    <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
      <div className="sidebar-brand">
        <div className="brand-mark"><Radio size={16} strokeWidth={2.5} /></div>
        <span>AI Radar</span>
        <button className="mobile-close" onClick={closeMobile} aria-label="Close menu"><X size={16} /></button>
      </div>

      <div className="workspace-switcher">
        <div className="workspace-avatar">J</div>
        <div><strong>Personal radar</strong><span>Daily workspace</span></div>
        <ChevronDown size={14} className="muted-icon" />
      </div>

      <div className="nav-section-label">Monitor</div>
      <nav className="nav-list" aria-label="Primary navigation">
        {navItems.map(({ label, icon: NavIcon }) => (
          <button key={label} className={`nav-item ${active === label ? "nav-item-active" : ""}`} onClick={() => { setActive(label); closeMobile(); }}>
            <NavIcon size={16} /><span>{label}</span>{label === "Today" && <span className="nav-pulse" />}
          </button>
        ))}
      </nav>

      <div className="nav-section-label nav-label-spaced">Library</div>
      <nav className="nav-list" aria-label="Library navigation">
        {utilityItems.map(({ label, icon: NavIcon }) => (
          <button key={label} className={`nav-item ${active === label ? "nav-item-active" : ""}`} onClick={() => { setActive(label); closeMobile(); }}>
            <NavIcon size={16} /><span>{label}</span>{label === "Saved" && savedCount > 0 && <span className="nav-count">{savedCount}</span>}
          </button>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="coverage-card">
          <div className="coverage-icon"><Zap size={14} /></div>
          <div><strong>Daily coverage</strong><span>{coverage}</span></div>
          <span className="live-dot" />
        </div>
        <button className="nav-item"><Settings2 size={16} /><span>Settings</span></button>
        <button className="nav-item"><CircleHelp size={16} /><span>Help center</span></button>
        <div className="sidebar-footer"><span className="status-dot" />{feedStatus} <span className="version">v0.1</span></div>
      </div>
    </aside>
  );
}

function TrendCard({ trend, saved, onSave }: { trend: TrendItem; saved: boolean; onSave: () => void }) {
  const date = formatPublicationDate(trend.published);
  const dateLabel = trend.sourceKind === "Hugging Face" ? "Listed "
    : trend.sourceKind === "GitHub" ? "Created " : "";

  return (
    <article className="trend-card">
      <div className="trend-main">
        <div className="trend-card-topline"><span className={`source-badge ${trend.sourceKind.toLowerCase().replace(" ", "-")}`}>{trend.source}</span>{date && <time className="published" dateTime={trend.published}>{dateLabel}{date}</time>}</div>
        <a className="trend-title" href={trend.href} target="_blank" rel="noreferrer">{trend.title}<ExternalLink size={14} /></a>
        {trend.summary && <p className="trend-summary">{trend.summary}</p>}
        <div className="trend-footer"><div className="tag-list">{trend.tags.map((tag) => <span key={tag}>{tag}</span>)}</div></div>
      </div>
      <div className="trend-score-wrap"><IconButton label={saved ? "Remove bookmark" : "Save trend"} active={saved} onClick={onSave}><Bookmark size={15} fill={saved ? "currentColor" : "none"} /></IconButton></div>
    </article>
  );
}

export default function Dashboard({ initialFeed }: { initialFeed: TrendFeed | null }) {
  const [activeNav, setActiveNav] = useState("Today");
  const [selectedCategory, setSelectedCategory] = useState<"All" | TrendCategory>("All");
  const [query, setQuery] = useState("");
  const [saved, setSaved] = useState<string[]>([]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showAllSignals, setShowAllSignals] = useState(false);
  const [feed, setFeed] = useState(initialFeed);
  const trendItems = feed?.items ?? [];

  useEffect(() => {
    const controller = new AbortController();

    fetchTrendFeed(controller.signal)
      .then((result) => {
        if (result?.items.length) setFeed(result);
      })
      .catch(() => undefined);

    return () => controller.abort();
  }, []);

  const snapshotTime = feed ? Date.parse(feed.generatedAt) : 0;
  const publicationOrder = trendItems
    .filter((trend) => {
      const timestamp = Date.parse(trend.published);
      return timestamp >= snapshotTime - newsWindowMs && timestamp <= snapshotTime;
    })
    .sort((first, second) => Date.parse(second.published) - Date.parse(first.published));
  const news = publicationOrder.filter((trend) => trend.sourceKind === "Product");
  const publisherUpdates = featuredPublishers
    .map((publisher) => news.find((story) => story.source === publisher))
    .filter((story) => story !== undefined);
  const researchTrends = publicationOrder.filter((trend) => trend.sourceKind === "Research");
  const modelTrends = trendItems.filter((trend) => trend.sourceKind === "Hugging Face");
  const repoTrends = trendItems.filter((trend) => trend.sourceKind === "GitHub");
  const views = {
    Models: { items: modelTrends, title: "Popular on Hugging Face" },
    Papers: { items: researchTrends, title: "Recent arXiv preprints" },
    GitHub: { items: repoTrends, title: "New GitHub repositories" },
    Saved: { items: trendItems.filter((trend) => saved.includes(trend.id)), title: "Saved signals" },
  };
  const view = views[activeNav as keyof typeof views] ?? { items: news, title: "Latest AI news" };
  const filteredTrends = view.items.filter((trend) => {
    const categoryMatch = selectedCategory === "All" || trend.category === selectedCategory;
    const queryMatch = !query || `${trend.source} ${trend.title} ${trend.summary} ${trend.tags.join(" ")}`.toLowerCase().includes(query.toLowerCase());
    return categoryMatch && queryMatch;
  });
  const visibleTrends = showAllSignals ? filteredTrends : filteredTrends.slice(0, briefPreviewSize);

  const toggleSave = (id: string) => setSaved((items) => items.includes(id) ? items.filter((item) => item !== id) : [...items, id]);

  const date = feed ? briefDate.format(snapshotTime) : "";
  const feedStatus = feed ? `Feed checked ${briefTime.format(snapshotTime)} NZ time` : "Feed unavailable";
  const sourceCount = new Set(trendItems.map((trend) => trend.source)).size;
  const publisherCount = new Set(news.map((trend) => trend.source)).size;
  const coverage = `${news.length} news stories · ${publisherCount} publishers`;
  const models = modelTrends.slice(0, 4).map((trend) => ({
    name: trend.title,
    org: trend.source,
    detail: trend.tags.at(-1),
    momentum: trend.signal,
    accent: "cyan",
    href: trend.href,
  }));
  const papers = researchTrends.slice(0, 3).map((trend) => ({
    title: trend.title,
    authors: trend.source,
    note: trend.summary,
    metric: formatPublicationDate(trend.published),
    href: trend.href,
  }));
  const repos = repoTrends.slice(0, 3).map((trend) => ({
    name: trend.title,
    description: trend.summary,
    stars: trend.signal.replace(/ stars$/, ""),
    language: trend.tags[0],
    href: trend.href,
  }));

  return (
    <div className="app-shell">
      <Sidebar active={activeNav} setActive={(item) => { setActiveNav(item); setSelectedCategory("All"); setShowAllSignals(false); }} savedCount={saved.length} mobileOpen={mobileOpen} closeMobile={() => setMobileOpen(false)} coverage={coverage} feedStatus={feedStatus} />
      {mobileOpen && <button className="mobile-scrim" onClick={() => setMobileOpen(false)} aria-label="Close navigation" />}

      <main className="main-content">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu size={19} /></button>
          <div className="breadcrumb"><span>Workspace</span><span className="breadcrumb-separator">/</span><strong>{activeNav === "Today" ? "Today’s radar" : activeNav}</strong></div>
          <div className="topbar-actions">
            <label className="global-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search the radar" /><kbd>⌘ K</kbd></label>
            <span className="topbar-divider" /><span className="date-button"><Clock3 size={15} /> {date}</span><div className="user-avatar">JS</div>
          </div>
        </header>

        <div className="content-wrap">
          <section className="hero-section">
            <div><div className="eyebrow"><span className="eyebrow-dot" /> {date}</div><h1>Good morning, Jing.<br /><em>Here’s what moved.</em></h1><p className="hero-copy">Publisher announcements from the seven days before the last refresh. Publication dates are shown in UTC.</p></div>
            <div className="hero-meta"><span>{feedStatus}</span></div>
          </section>

          <section className="metric-grid" aria-label="Daily overview">
            <div className="metric-card metric-highlight"><div className="metric-icon"><Flame size={16} /></div><div><span>News stories</span><strong>{news.length}</strong></div></div>
            <div className="metric-card"><div className="metric-icon cyan"><Sparkles size={16} /></div><div><span>Popular models</span><strong>{modelTrends.length}</strong></div></div>
            <div className="metric-card"><div className="metric-icon violet"><FileText size={16} /></div><div><span>Recent preprints</span><strong>{researchTrends.length}</strong></div></div>
            <div className="metric-card"><div className="metric-icon lime"><Users size={16} /></div><div><span>Sources in this edition</span><strong>{sourceCount}</strong></div></div>
          </section>

          <div className="section-heading"><div><div className="section-kicker"><span className="section-number">01</span> DAILY SIGNALS</div><h2>{view.title}</h2></div>{filteredTrends.length > briefPreviewSize && <div className="section-heading-actions"><button className="text-button" onClick={() => setShowAllSignals(!showAllSignals)}><Library size={14} /> {showAllSignals ? "Show fewer signals" : `View all ${filteredTrends.length} signals`} <ArrowUpRight size={14} /></button></div>}</div>
          <div className="category-tabs" role="tablist" aria-label="Trend categories">{categories.filter((category) => category === "All" || view.items.some((trend) => trend.category === category)).map((category) => <button key={category} className={selectedCategory === category ? "category-active" : ""} onClick={() => setSelectedCategory(category)}>{category}{category === "All" && <span>{view.items.length}</span>}</button>)}</div>

          <section className="dashboard-grid">
            <div className="trend-feed">{visibleTrends.length ? visibleTrends.map((trend) => <TrendCard key={trend.id} trend={trend} saved={saved.includes(trend.id)} onSave={() => toggleSave(trend.id)} />) : <div className="empty-state"><Search size={20} /><strong>{!feed ? "No feed available" : view.items.length ? "No matching results" : "No entries in this edition"}</strong>{view.items.length > 0 && <button onClick={() => { setQuery(""); setSelectedCategory("All"); }}>Clear filters</button>}</div>}</div>
            <aside className="right-rail">
              {publisherUpdates.length > 0 && (
                <section className="rail-card" aria-labelledby="publisher-updates-heading">
                  <div className="rail-header"><h3 id="publisher-updates-heading">Latest publisher announcements</h3></div>
                  <ul className="publisher-updates">
                    {publisherUpdates.map((story) => (
                      <li key={story.id}>
                        <span>{story.source} · <time dateTime={story.published}>{formatPublicationDate(story.published)}</time></span>
                        <a href={story.href} target="_blank" rel="noreferrer">{story.title} <ArrowUpRight size={14} /></a>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <section className="rail-card model-card"><div className="rail-header"><div><div className="section-kicker"><span className="section-number">02</span> DOWNLOADS</div><h3>Popular on Hugging Face</h3></div></div><p className="rail-intro">Models selected by download count.</p><div className="model-list">{!models.length && <p className="rail-intro">No model signals in this edition.</p>}{models.map((model, index) => <a href={model.href} target="_blank" rel="noreferrer" className="model-row" key={model.name}><span className={`model-index model-${model.accent}`}>{String(index + 1).padStart(2, "0")}</span><span className="model-orb" /><span className="model-copy"><strong>{model.name}</strong><small>{model.org} · {model.detail}</small></span><span className={`model-momentum ${model.momentum === "new" ? "new" : ""}`}>{model.momentum}</span></a>)}</div><a href="https://huggingface.co/models?sort=downloads" target="_blank" rel="noreferrer" className="rail-link">Browse models by downloads <ArrowUpRight size={14} /></a></section>
              <section className="rail-card topic-card"><div className="rail-header"><div><div className="section-kicker"><span className="section-number">03</span> YOUR RADAR</div><h3>Explore topics</h3></div><Tags size={16} className="muted-icon" /></div><div className="topic-cloud">{topics.map((topic, index) => <button key={topic} className={`topic-chip topic-${index % 4}`} onClick={() => { setQuery(topic); setSelectedCategory("All"); }}>{topic}</button>)}</div></section>
            </aside>
          </section>

          <section className="lower-grid">
            <section className="panel"><div className="panel-header"><div><div className="section-kicker"><span className="section-number">04</span> RESEARCH DESK</div><h3>Recent arXiv preprints</h3></div><a className="panel-action" href="https://arxiv.org/" target="_blank" rel="noreferrer">Open library <ArrowUpRight size={14} /></a></div><div className="paper-list">{!papers.length && <p className="rail-intro">No research picks in this edition.</p>}{papers.map((paper, index) => <a className="paper-row" href={paper.href} target="_blank" rel="noreferrer" key={paper.title}><span className="paper-index">0{index + 1}</span><span className="paper-copy"><strong>{paper.title}</strong><span>{paper.authors}</span><small>{paper.note}</small></span><span className="paper-metric">{paper.metric}</span><ExternalLink size={14} className="paper-link" /></a>)}</div></section>
            <section className="panel"><div className="panel-header"><div><div className="section-kicker"><span className="section-number">05</span> BUILDER SIGNAL</div><h3>New GitHub repositories</h3></div><a className="panel-action" href="https://github.com/topics/artificial-intelligence" target="_blank" rel="noreferrer">Browse AI repositories <ArrowUpRight size={14} /></a></div><div className="repo-list">{!repos.length && <p className="rail-intro">No repository signals in this edition.</p>}{repos.map((repo) => <a href={repo.href} target="_blank" rel="noreferrer" className="repo-row" key={repo.name}><div className="repo-icon"><Github size={16} /></div><div className="repo-copy"><strong>{repo.name}</strong><span>{repo.description}</span></div><div className="repo-stats"><span><Star size={12} /> {repo.stars}</span><small>{repo.language}</small></div></a>)}</div></section>
          </section>

          <footer className="page-footer"><span>AI Radar <span className="footer-dot">·</span> A calmer way to keep up.</span><span><a href="https://github.com/SHIJINGLI0206/daily-ai-news" target="_blank" rel="noreferrer">View source <ExternalLink size={11} /></a></span></footer>
        </div>
      </main>
    </div>
  );
}
