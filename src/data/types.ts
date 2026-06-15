export type Role = "TOP" | "JUNGLE" | "MIDDLE" | "BOTTOM" | "UTILITY";

export type ChampionMetric = {
  championId: number;
  championKey: string;
  championName: string;
  role: Role;
  winRate: number;
  pickRate: number;
  banRate: number;
  games: number;
  wins: number;
  tier: "S" | "A" | "B" | "C" | "D";
  trend: number;
};

export type MetaSnapshot = {
  generatedAt: string;
  patch: string;
  source: {
    kind: "demo-estimate" | "riot-match-v5-sample";
    label: string;
    region: string;
    queue: string;
    sampleSize: number;
    notes: string;
  };
  champions: ChampionMetric[];
};

export type ChampionStatic = {
  id: string;
  key: string;
  name: string;
  title: string;
  blurb: string;
  tags: string[];
  image: {
    full: string;
  };
  info: {
    attack: number;
    defense: number;
    magic: number;
    difficulty: number;
  };
};

export type DashboardChampion = ChampionMetric & {
  iconUrl: string;
  title: string;
  tags: string[];
  info: ChampionStatic["info"];
  metaScore: number;
  contestRate: number;
};

export type DashboardData = {
  latestPatch: string;
  snapshot: MetaSnapshot;
  champions: DashboardChampion[];
  loadedAt: string;
};
