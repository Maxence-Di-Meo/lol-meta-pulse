import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = dirname(fileURLToPath(new URL("../package.json", import.meta.url)));
const outputPath = join(projectRoot, "public", "data", "meta-snapshot.json");
const ddragonBase = "https://ddragon.leagueoflegends.com";

await loadDotEnv(join(projectRoot, ".env"));

const apiKey = process.env.RIOT_API_KEY;
const region = process.env.RIOT_REGION ?? "euw1";
const routing = process.env.RIOT_ROUTING ?? "europe";
const queue = process.env.RIOT_QUEUE ?? "RANKED_SOLO_5x5";
const playerLimit = Number(process.env.RIOT_PLAYER_LIMIT ?? 35);
const matchesPerPlayer = Number(process.env.RIOT_MATCHES_PER_PLAYER ?? 10);

if (!apiKey) {
  console.error("Missing RIOT_API_KEY. Copy .env.example to .env and add a Riot development key.");
  process.exit(1);
}

const versions = await fetchJson(`${ddragonBase}/api/versions.json`);
const patch = versions[0];
const patchPrefix = patch.split(".").slice(0, 2).join(".");
const championResponse = await fetchJson(`${ddragonBase}/cdn/${patch}/data/en_US/champion.json`);
const championsById = new Map(Object.values(championResponse.data).map((champion) => [Number(champion.key), champion]));
const league = await riot(`${region}/lol/league/v4/challengerleagues/by-queue/${queue}`);
const entries = [...league.entries].sort((a, b) => b.leaguePoints - a.leaguePoints).slice(0, playerLimit);

console.log(`Collecting ${entries.length} ${region.toUpperCase()} ${queue} players for patch ${patch}...`);

const matchIds = new Set();
for (const entry of entries) {
  const summoner = await riot(`${region}/lol/summoner/v4/summoners/${entry.summonerId}`);
  const ids = await riot(
    `${routing}/lol/match/v5/matches/by-puuid/${summoner.puuid}/ids?queue=420&start=0&count=${matchesPerPlayer}`,
  );

  for (const id of ids) {
    matchIds.add(id);
  }
}

const aggregates = new Map();
const banCounts = new Map();
let acceptedMatches = 0;

for (const id of matchIds) {
  const match = await riot(`${routing}/lol/match/v5/matches/${id}`);

  if (!String(match.info.gameVersion).startsWith(patchPrefix) || match.info.queueId !== 420) {
    continue;
  }

  acceptedMatches += 1;

  for (const team of match.info.teams ?? []) {
    for (const ban of team.bans ?? []) {
      if (ban.championId > 0) {
        banCounts.set(ban.championId, (banCounts.get(ban.championId) ?? 0) + 1);
      }
    }
  }

  for (const participant of match.info.participants) {
    const champion = championsById.get(participant.championId);
    if (!champion) {
      continue;
    }

    const role = normalizeRole(participant.teamPosition || participant.individualPosition);
    const current = aggregates.get(participant.championId) ?? {
      championId: participant.championId,
      championKey: champion.id,
      championName: champion.name,
      roleCounts: new Map(),
      games: 0,
      wins: 0,
    };

    current.games += 1;
    current.wins += participant.win ? 1 : 0;
    current.roleCounts.set(role, (current.roleCounts.get(role) ?? 0) + 1);
    aggregates.set(participant.championId, current);
  }
}

const sampleSize = [...aggregates.values()].reduce((sum, value) => sum + value.games, 0);
const denominator = Math.max(acceptedMatches * 10, 1);
const champions = [...aggregates.values()]
  .filter((value) => value.games >= 3)
  .map((value) => {
    const winRate = (value.wins / value.games) * 100;
    const pickRate = (value.games / denominator) * 100;
    const banRate = ((banCounts.get(value.championId) ?? 0) / denominator) * 100;
    const metaScore = winRate - 50 + pickRate * 0.22 + banRate * 0.18;

    return {
      championId: value.championId,
      championKey: value.championKey,
      championName: value.championName,
      role: primaryRole(value.roleCounts),
      winRate: Number(winRate.toFixed(2)),
      pickRate: Number(pickRate.toFixed(2)),
      banRate: Number(banRate.toFixed(2)),
      games: value.games,
      wins: value.wins,
      tier: pickTier(metaScore),
      trend: 0,
    };
  })
  .sort((a, b) => b.winRate - a.winRate);

const snapshot = {
  generatedAt: new Date().toISOString(),
  patch,
  source: {
    kind: "riot-match-v5-sample",
    label: "Riot Match-V5 sample",
    region: region.toUpperCase(),
    queue,
    sampleSize,
    notes: `Aggregated from ${acceptedMatches} ranked Solo/Duo matches sampled from ${region.toUpperCase()} Challenger players. Riot API rate limits and sampling strategy mean this is an analytical sample, not an official global leaderboard.`,
  },
  champions,
};

await writeFile(outputPath, `${JSON.stringify(snapshot, null, 2)}\n`, "utf8");
console.log(`Wrote ${champions.length} champion rows from ${acceptedMatches} matches to ${outputPath}`);

async function loadDotEnv(path) {
  try {
    const content = await readFile(path, "utf8");
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
      const [key, ...rest] = trimmed.split("=");
      process.env[key] ??= rest.join("=").trim().replace(/^['"]|['"]$/g, "");
    }
  } catch {
    // .env is optional; environment variables may already be provided by CI or shell.
  }
}

async function riot(path) {
  await sleep(90);
  const url = `https://${path}`;
  const response = await fetch(url, {
    headers: {
      "X-Riot-Token": apiKey,
    },
  });

  if (response.status === 429) {
    const retryAfter = Number(response.headers.get("retry-after") ?? 2);
    await sleep((retryAfter + 1) * 1000);
    return riot(path);
  }

  if (!response.ok) {
    throw new Error(`Riot API ${response.status}: ${url}`);
  }

  return response.json();
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Request failed ${response.status}: ${url}`);
  }
  return response.json();
}

function normalizeRole(role) {
  if (role === "TOP" || role === "JUNGLE" || role === "MIDDLE" || role === "BOTTOM" || role === "UTILITY") {
    return role;
  }
  return "MIDDLE";
}

function primaryRole(roleCounts) {
  return [...roleCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "MIDDLE";
}

function pickTier(metaScore) {
  if (metaScore >= 5.2) return "S";
  if (metaScore >= 3) return "A";
  if (metaScore >= 0.8) return "B";
  if (metaScore >= -1) return "C";
  return "D";
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
