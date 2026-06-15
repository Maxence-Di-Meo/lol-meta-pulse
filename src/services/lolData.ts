import type { ChampionStatic, DashboardChampion, DashboardData, MetaSnapshot } from "../data/types";

const DDRAGON_BASE = "https://ddragon.leagueoflegends.com";

type ChampionResponse = {
  data: Record<string, ChampionStatic>;
};

export async function loadDashboardData(): Promise<DashboardData> {
  const versions = await fetchJson<string[]>(`${DDRAGON_BASE}/api/versions.json`);
  const latestPatch = versions[0];
  const [championResponse, snapshot] = await Promise.all([
    fetchJson<ChampionResponse>(`${DDRAGON_BASE}/cdn/${latestPatch}/data/en_US/champion.json`),
    fetchJson<MetaSnapshot>("/data/meta-snapshot.json"),
  ]);

  const staticByKey = new Map(
    Object.values(championResponse.data).map((champion) => [Number(champion.key), champion]),
  );

  const champions: DashboardChampion[] = snapshot.champions
    .map((metric) => {
      const champion = staticByKey.get(metric.championId);
      const imageName = champion?.image.full ?? `${metric.championKey}.png`;
      const metaScore = Number((metric.winRate - 50 + metric.pickRate * 0.22 + metric.banRate * 0.18).toFixed(2));
      const contestRate = Number((metric.pickRate + metric.banRate).toFixed(2));

      return {
        ...metric,
        iconUrl: `${DDRAGON_BASE}/cdn/${latestPatch}/img/champion/${imageName}`,
        title: champion?.title ?? "champion",
        tags: champion?.tags ?? [],
        info: champion?.info ?? { attack: 0, defense: 0, magic: 0, difficulty: 0 },
        metaScore,
        contestRate,
      };
    })
    .sort((a, b) => b.metaScore - a.metaScore);

  return {
    latestPatch,
    snapshot,
    champions,
    loadedAt: new Date().toISOString(),
  };
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Unable to fetch ${url}: ${response.status}`);
  }

  return response.json() as Promise<T>;
}
