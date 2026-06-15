# LoL Meta Pulse

League of Legends data dashboard for exploring champion meta metrics by patch.

The app fetches the current League of Legends patch and champion assets from Riot Data Dragon, then visualizes champion-level win rate, pick rate, ban rate, games and meta score through charts and a sortable ranking table.

## Why This Project Exists

Riot Data Dragon provides official patch and champion data, but Riot does not expose a single public endpoint for global champion win rates. This project is structured like a real data product:

- frontend dashboard for exploration
- reproducible local snapshot for public demo usage
- Riot Match-V5 pipeline that can compute real win rates from sampled ranked matches when a `RIOT_API_KEY` is provided

## Features

- Current patch fetch from Riot Data Dragon
- Champion icons and metadata from the live patch
- KPI cards for strongest meta score, highest pick rate and highest ban rate
- Winrate bar chart
- Pick/ban pressure scatter plot
- Role balance chart
- Search, lane filters and sorting
- Data quality strip showing source, patch, sample size and generation time
- Optional Riot API pipeline for real sampled Solo/Duo match aggregation

## Data Sources

- Riot Data Dragon: patch versions, champion metadata and champion images  
  https://developer.riotgames.com/docs/lol#data-dragon
- Bundled demo snapshot: deterministic estimated metrics generated from the current Data Dragon champion list
- Optional Riot API collection: sampled Challenger ranked Solo/Duo matches through Riot Match-V5  
  https://developer.riotgames.com/apis

The bundled snapshot is intentionally labelled as a demo estimate. Run the Riot pipeline with your own key to replace it with a real sampled dataset.

## Run Locally

```bash
npm install
npm run data:demo
npm run dev
```

## Build

```bash
npm run build
```

## Generate A Demo Snapshot

```bash
npm run data:demo
```

This fetches the current patch from Data Dragon and writes `public/data/meta-snapshot.json`.

## Generate A Real Riot API Snapshot

1. Copy `.env.example` to `.env`.
2. Add your Riot development key.
3. Run:

```bash
npm run data:riot
```

The script samples high-ranked Solo/Duo matches, filters games from the current patch and computes champion win rate, pick rate, ban rate and games.

## Notes

Riot API keys must never be committed. The dashboard reads only generated JSON from `public/data/meta-snapshot.json`, so secrets stay in local environment variables.

This project is not endorsed by Riot Games and does not reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties.
