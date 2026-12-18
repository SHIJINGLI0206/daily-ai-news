import { hotModels, hotPapers, media, risingRepos, topics, trends } from "./seed-data";
import type { ModelItem, PaperItem, RepoItem, TrendCategory, TrendItem } from "./types";

export interface TrendFilters {
  category?: TrendCategory | "All";
  query?: string;
}

export interface TrendService {
  listTrends(filters?: TrendFilters): Promise<TrendItem[]>;
  listModels(): Promise<ModelItem[]>;
  listPapers(): Promise<PaperItem[]>;
  listRepos(): Promise<RepoItem[]>;
  listTopics(): Promise<string[]>;
}

export const mockTrendService: TrendService = {
  async listTrends(filters = {}) {
    const query = filters.query?.trim().toLowerCase();
    return trends.filter((trend) => {
      const matchesCategory = !filters.category || filters.category === "All" || trend.category === filters.category;
      const matchesQuery = !query || `${trend.title} ${trend.summary} ${trend.tags.join(" ")}`.toLowerCase().includes(query);
      return matchesCategory && matchesQuery;
    });
  },
  async listModels() { return hotModels; },
  async listPapers() { return hotPapers; },
  async listRepos() { return risingRepos; },
  async listTopics() { return topics; },
};

export interface TrendFeedPayload {
  items: (Omit<TrendItem, "sourceKind"> & { source_kind: TrendItem["sourceKind"] })[];
  generated_at: string;
}

export interface TrendFeed {
  items: TrendItem[];
  generatedAt: string;
}

export function decodeTrendFeed(payload: TrendFeedPayload): TrendFeed {
  return {
    items: payload.items.map(({ source_kind, ...item }) => ({ ...item, sourceKind: source_kind })),
    generatedAt: payload.generated_at,
  };
}

export async function fetchTrendFeed(signal?: AbortSignal, filters: TrendFilters = {}): Promise<TrendFeed | null> {
  const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "");
  if (!apiBase) return null;
  const params = new URLSearchParams();
  if (filters.category && filters.category !== "All") params.set("category", filters.category);
  if (filters.query) params.set("query", filters.query);
  const response = await fetch(`${apiBase}/trends?${params.toString()}`, { signal });
  if (!response.ok) throw new Error(`Trend API request failed: ${response.status}`);
  return decodeTrendFeed(await response.json() as TrendFeedPayload);
}

export async function fetchTrendsFromApi(filters: TrendFilters = {}): Promise<TrendItem[]> {
  const feed = await fetchTrendFeed(undefined, filters);
  return feed?.items ?? mockTrendService.listTrends(filters);
}

export const contentSources = { trends, models: hotModels, papers: hotPapers, repos: risingRepos, media };
