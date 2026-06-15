import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = dirname(fileURLToPath(new URL("../package.json", import.meta.url)));
const outputPath = join(projectRoot, "public", "data", "meta-snapshot.json");
const ddragonBase = "https://ddragon.leagueoflegends.com";

const jungleChampions = new Set([
  "Amumu",
  "Bel'Veth",
  "Briar",
  "Diana",
  "Ekko",
  "Elise",
  "Evelynn",
  "Fiddlesticks",
  "Graves",
  "Hecarim",
  "Ivern",
  "Jarvan IV",
  "Karthus",
  "Kayn",
  "Kha'Zix",
  "Kindred",
  "Lee Sin",
  "Lillia",
  "Master Yi",
  "Nidalee",
  "Nocturne",
  "Nunu & Willump",
  "Rammus",
  "Rek'Sai",
  "Sejuani",
  "Shaco",
  "Skarner",
  "Taliyah",
  "Udyr",
  "Vi",
  "Viego",
  "Volibear",
  "Warwick",
  "Wukong",
  "Xin Zhao",
  "Zac",
]);

const supportChampions = new Set([
  "Alistar",
  "Bard",
  "Blitzcrank",
  "Braum",
  "Janna",
  "Leona",
  "Lulu",
  "Milio",
  "Morgana",
  "Nami",
  "Nautilus",
  "Pyke",
  "Rakan",
  "Rell",
  "Renata Glasc",
  "Senna",
  "Seraphine",
  "Sona",
  "Soraka",
  "Tahm Kench",
  "Taric",
  "Thresh",
  "Yuumi",
  "Zilean",
  "Zyra",
]);

const midChampions = new Set([
  "Ahri",
  "Akali",
  "Anivia",
  "Annie",
  "Aurelion Sol",
  "Azir",
  "Cassiopeia",
  "Fizz",
  "Hwei",
  "Katarina",
  "LeBlanc",
  "Lissandra",
  "Lux",
  "Malzahar",
  "Naafiri",
  "Orianna",
  "Qiyana",
  "Ryze",
  "Syndra",
  "Sylas",
  "Talon",
  "Twisted Fate",
  "Veigar",
  "Vel'Koz",
  "Vex",
  "Viktor",
  "Xerath",
  "Yasuo",
  "Yone",
  "Zed",
  "Ziggs",
  "Zoe",
]);

const bottomChampions = new Set([
  "Aphelios",
  "Ashe",
  "Caitlyn",
  "Draven",
  "Ezreal",
  "Jhin",
  "Jinx",
  "Kai'Sa",
  "Kalista",
  "Kog'Maw",
  "Lucian",
  "Miss Fortune",
  "Nilah",
  "Samira",
  "Sivir",
  "Smolder",
  "Tristana",
  "Twitch",
  "Varus",
  "Vayne",
  "Xayah",
  "Zeri",
]);

function hash(input) {
  let value = 2166136261;
  for (const char of input) {
    value ^= char.charCodeAt(0);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function chooseRole(champion) {
  if (supportChampions.has(champion.name)) return "UTILITY";
  if (bottomChampions.has(champion.name)) return "BOTTOM";
  if (jungleChampions.has(champion.name)) return "JUNGLE";
  if (midChampions.has(champion.name)) return "MIDDLE";
  if (champion.tags.includes("Mage") && champion.info.magic >= champion.info.attack) return "MIDDLE";
  if (champion.tags.includes("Marksman")) return "BOTTOM";
  if (champion.tags.includes("Support")) return "UTILITY";
  return champion.tags.includes("Assassin") && hash(champion.name) % 3 === 0 ? "JUNGLE" : "TOP";
}

function pickTier(metaScore) {
  if (metaScore >= 5.2) return "S";
  if (metaScore >= 3) return "A";
  if (metaScore >= 0.8) return "B";
  if (metaScore >= -1) return "C";
  return "D";
}

const versions = await fetchJson(`${ddragonBase}/api/versions.json`);
const patch = versions[0];
const championResponse = await fetchJson(`${ddragonBase}/cdn/${patch}/data/en_US/champion.json`);
const champions = Object.values(championResponse.data);

const metrics = champions.map((champion) => {
  const championHash = hash(`${patch}:${champion.name}`);
  const role = chooseRole(champion);
  const rolePickBoost = role === "BOTTOM" ? 1.25 : role === "UTILITY" ? 0.95 : role === "JUNGLE" ? 1.1 : 1;
  const complexity = champion.info.difficulty;
  const profilePower = champion.info.attack * 0.08 + champion.info.magic * 0.08 + champion.info.defense * 0.04;
  const variance = ((championHash % 900) - 450) / 100;
  const winRate = clamp(49 + profilePower - complexity * 0.13 + variance * 0.55, 46.2, 54.6);
  const pickRate = clamp((0.8 + ((championHash >>> 3) % 850) / 100) * rolePickBoost, 0.35, 18.5);
  const banRate = clamp(0.25 + ((championHash >>> 7) % 1250) / 100 + Math.max(0, winRate - 51) * 1.15, 0.1, 35);
  const games = Math.round(4200 + pickRate * 1850 + ((championHash >>> 11) % 5800));
  const wins = Math.round((games * winRate) / 100);
  const metaScore = winRate - 50 + pickRate * 0.22 + banRate * 0.18;

  return {
    championId: Number(champion.key),
    championKey: champion.id,
    championName: champion.name,
    role,
    winRate: Number(winRate.toFixed(2)),
    pickRate: Number(pickRate.toFixed(2)),
    banRate: Number(banRate.toFixed(2)),
    games,
    wins,
    tier: pickTier(metaScore),
    trend: Number((((championHash >>> 17) % 500) / 100 - 2.5).toFixed(2)),
  };
});

const sampleSize = metrics.reduce((sum, champion) => sum + champion.games, 0);
const snapshot = {
  generatedAt: new Date().toISOString(),
  patch,
  source: {
    kind: "demo-estimate",
    label: "Demo estimate",
    region: "GLOBAL",
    queue: "RANKED_SOLO_5x5",
    sampleSize,
    notes:
      "This bundled snapshot is generated from the current Riot Data Dragon champion list with deterministic estimates, so the dashboard remains reviewable without exposing a Riot API key. Run npm run data:riot with RIOT_API_KEY to replace it with a real Match-V5 sample.",
  },
  champions: metrics.sort((a, b) => b.winRate - a.winRate),
};

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, `${JSON.stringify(snapshot, null, 2)}\n`, "utf8");
console.log(`Wrote ${metrics.length} champion rows for patch ${patch} to ${outputPath}`);

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Request failed ${response.status}: ${url}`);
  }
  return response.json();
}
