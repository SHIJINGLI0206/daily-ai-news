import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { decodeTrendFeed, type TrendFeedPayload } from "@/lib/services";
import Dashboard from "./dashboard";

export default async function Home() {
  const snapshot = await readFile(join(process.cwd(), "data", "trends.json"), "utf8")
    .catch((error: NodeJS.ErrnoException) => {
      if (error.code !== "ENOENT") throw error;
      return null;
    });

  return (
    <Dashboard
      initialFeed={snapshot ? decodeTrendFeed(JSON.parse(snapshot) as TrendFeedPayload) : null}
    />
  );
}
