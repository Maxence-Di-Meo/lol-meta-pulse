import {
  AlertTriangle,
  BarChart3,
  DatabaseZap,
  LineChart,
  RefreshCw,
  Search,
  ShieldCheck,
  Swords,
  Trophy,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DashboardChampion, DashboardData, Role } from "./data/types";
import { loadDashboardData } from "./services/lolData";

const roles: Array<Role | "ALL"> = ["ALL", "TOP", "JUNGLE", "MIDDLE", "BOTTOM", "UTILITY"];

const roleLabels: Record<Role | "ALL", string> = {
  ALL: "All lanes",
  TOP: "Top",
  JUNGLE: "Jungle",
  MIDDLE: "Mid",
  BOTTOM: "Bot",
  UTILITY: "Support",
};

const tierColors: Record<DashboardChampion["tier"], string> = {
  S: "#f5c84c",
  A: "#36d399",
  B: "#38bdf8",
  C: "#a78bfa",
  D: "#fb7185",
};

function formatPercent(value: number) {
  return `${value.toFixed(1)}%`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export default function App() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [role, setRole] = useState<Role | "ALL">("ALL");
  const [sortBy, setSortBy] = useState<"metaScore" | "winRate" | "pickRate" | "banRate">("metaScore");

  useEffect(() => {
    loadDashboardData()
      .then(setData)
      .catch((reason: unknown) => {
        setError(reason instanceof Error ? reason.message : "Unable to load League data.");
      });
  }, []);

  const filteredChampions = useMemo(() => {
    if (!data) {
      return [];
    }

    const normalizedQuery = query.trim().toLowerCase();
    return data.champions
      .filter((champion) => role === "ALL" || champion.role === role)
      .filter((champion) => {
        const searchable = `${champion.championName} ${champion.role} ${champion.tags.join(" ")}`.toLowerCase();
        return !normalizedQuery || searchable.includes(normalizedQuery);
      })
      .sort((a, b) => b[sortBy] - a[sortBy]);
  }, [data, query, role, sortBy]);

  const topChampions = filteredChampions.slice(0, 10);
  const topWinRates = [...filteredChampions].sort((a, b) => b.winRate - a.winRate).slice(0, 8);
  const topContest = [...filteredChampions].sort((a, b) => b.contestRate - a.contestRate).slice(0, 8);
  const roleBreakdown = useMemo(() => buildRoleBreakdown(data?.champions ?? []), [data]);
  const patchMismatch = data ? data.latestPatch !== data.snapshot.patch : false;

  const strongest = topChampions[0];
  const mostPicked = [...filteredChampions].sort((a, b) => b.pickRate - a.pickRate)[0];
  const mostBanned = [...filteredChampions].sort((a, b) => b.banRate - a.banRate)[0];

  if (error) {
    return (
      <main className="state-page">
        <AlertTriangle size={34} aria-hidden="true" />
        <h1>Data loading failed</h1>
        <p>{error}</p>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="state-page">
        <RefreshCw className="spin" size={34} aria-hidden="true" />
        <h1>Fetching current League patch</h1>
        <p>Loading Riot Data Dragon and local meta snapshot.</p>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <header className="dashboard-header">
        <div>
          <p className="eyebrow">League of Legends data dashboard</p>
          <h1>LoL Meta Pulse</h1>
          <p className="subtitle">
            Current patch champions from Riot Data Dragon, merged with a reproducible meta snapshot for win, pick and ban analytics.
          </p>
        </div>
        <div className="patch-card">
          <DatabaseZap size={20} aria-hidden="true" />
          <div>
            <span>Live patch</span>
            <strong>{data.latestPatch}</strong>
          </div>
        </div>
      </header>

      <section className="quality-strip" aria-label="Data quality">
        <InfoPill label="Stats source" value={data.snapshot.source.label} icon={<ShieldCheck size={17} />} />
        <InfoPill label="Snapshot patch" value={data.snapshot.patch} icon={<BarChart3 size={17} />} />
        <InfoPill label="Sample" value={`${data.snapshot.source.sampleSize.toLocaleString()} champion rows`} icon={<Swords size={17} />} />
        <InfoPill label="Updated" value={formatDate(data.snapshot.generatedAt)} icon={<LineChart size={17} />} />
      </section>

      {patchMismatch ? (
        <div className="warning-band">
          <AlertTriangle size={18} aria-hidden="true" />
          Riot Data Dragon is on patch {data.latestPatch}, while the meta snapshot is patch {data.snapshot.patch}. Run the data pipeline to refresh the stats.
        </div>
      ) : null}

      <section className="kpi-grid" aria-label="Meta highlights">
        <MetricCard icon={<Trophy size={20} />} label="Best meta score" champion={strongest} value={strongest?.metaScore.toFixed(2)} />
        <MetricCard icon={<Swords size={20} />} label="Highest pick rate" champion={mostPicked} value={mostPicked ? formatPercent(mostPicked.pickRate) : undefined} />
        <MetricCard icon={<ShieldCheck size={20} />} label="Highest ban rate" champion={mostBanned} value={mostBanned ? formatPercent(mostBanned.banRate) : undefined} />
      </section>

      <section className="control-panel" aria-label="Dashboard controls">
        <label className="search-field">
          <Search size={17} aria-hidden="true" />
          <span className="sr-only">Search champion</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search champion or tag" type="search" />
        </label>

        <div className="segmented" aria-label="Role filter">
          {roles.map((item) => (
            <button className={role === item ? "active" : ""} key={item} onClick={() => setRole(item)} type="button">
              {roleLabels[item]}
            </button>
          ))}
        </div>

        <label className="select-field">
          <span>Sort by</span>
          <select value={sortBy} onChange={(event) => setSortBy(event.target.value as typeof sortBy)}>
            <option value="metaScore">Meta score</option>
            <option value="winRate">Win rate</option>
            <option value="pickRate">Pick rate</option>
            <option value="banRate">Ban rate</option>
          </select>
        </label>
      </section>

      <section className="chart-grid" aria-label="League meta charts">
        <article className="panel wide">
          <PanelHeader title="Top winrates" detail="Filtered champion pool" />
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={topWinRates} margin={{ top: 8, right: 12, left: 0, bottom: 18 }}>
              <CartesianGrid stroke="#27313f" strokeDasharray="4 4" />
              <XAxis dataKey="championName" angle={-25} height={58} interval={0} textAnchor="end" tick={{ fill: "#b8c2d6", fontSize: 12 }} />
              <YAxis domain={[45, 56]} tickFormatter={(value) => `${value}%`} tick={{ fill: "#b8c2d6", fontSize: 12 }} />
              <Tooltip content={<ChartTooltip />} />
              <Bar dataKey="winRate" radius={[6, 6, 0, 0]}>
                {topWinRates.map((champion) => (
                  <Cell fill={tierColors[champion.tier]} key={champion.championName} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </article>

        <article className="panel">
          <PanelHeader title="Role balance" detail="Average by lane" />
          <ResponsiveContainer width="100%" height={280}>
            <ComposedChart data={roleBreakdown} margin={{ top: 8, right: 12, left: 0, bottom: 12 }}>
              <CartesianGrid stroke="#27313f" strokeDasharray="4 4" />
              <XAxis dataKey="label" tick={{ fill: "#b8c2d6", fontSize: 12 }} />
              <YAxis yAxisId="left" tick={{ fill: "#b8c2d6", fontSize: 12 }} />
              <YAxis yAxisId="right" orientation="right" tick={{ fill: "#b8c2d6", fontSize: 12 }} />
              <Tooltip content={<ChartTooltip />} />
              <Legend />
              <Bar yAxisId="left" dataKey="avgPick" fill="#38bdf8" name="Pick %" radius={[6, 6, 0, 0]} />
              <Line yAxisId="right" type="monotone" dataKey="avgWin" stroke="#f5c84c" strokeWidth={3} name="Win %" />
            </ComposedChart>
          </ResponsiveContainer>
        </article>

        <article className="panel">
          <PanelHeader title="Pick vs ban pressure" detail="Bubble = games" />
          <ResponsiveContainer width="100%" height={280}>
            <ScatterChart margin={{ top: 8, right: 16, left: 0, bottom: 12 }}>
              <CartesianGrid stroke="#27313f" strokeDasharray="4 4" />
              <XAxis dataKey="pickRate" name="Pick" unit="%" tick={{ fill: "#b8c2d6", fontSize: 12 }} />
              <YAxis dataKey="banRate" name="Ban" unit="%" tick={{ fill: "#b8c2d6", fontSize: 12 }} />
              <Tooltip content={<ScatterTooltip />} />
              <Scatter data={topContest} fill="#36d399" />
            </ScatterChart>
          </ResponsiveContainer>
        </article>
      </section>

      <section className="table-panel" aria-label="Champion ranking table">
        <PanelHeader title="Champion ranking" detail={`${filteredChampions.length} rows`} />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Champion</th>
                <th>Lane</th>
                <th>Tier</th>
                <th>Win</th>
                <th>Pick</th>
                <th>Ban</th>
                <th>Games</th>
                <th>Meta</th>
              </tr>
            </thead>
            <tbody>
              {filteredChampions.slice(0, 18).map((champion) => (
                <tr key={`${champion.championId}-${champion.role}`}>
                  <td>
                    <div className="champion-cell">
                      <img alt="" src={champion.iconUrl} />
                      <div>
                        <strong>{champion.championName}</strong>
                        <span>{champion.tags.join(" / ") || champion.title}</span>
                      </div>
                    </div>
                  </td>
                  <td>{roleLabels[champion.role]}</td>
                  <td>
                    <span className="tier-badge" style={{ "--tier-color": tierColors[champion.tier] } as CSSProperties}>
                      {champion.tier}
                    </span>
                  </td>
                  <td>{formatPercent(champion.winRate)}</td>
                  <td>{formatPercent(champion.pickRate)}</td>
                  <td>{formatPercent(champion.banRate)}</td>
                  <td>{champion.games.toLocaleString()}</td>
                  <td>{champion.metaScore.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <footer className="data-note">
        <strong>{data.snapshot.source.kind === "demo-estimate" ? "Demo snapshot:" : "Riot sample:"}</strong> {data.snapshot.source.notes}
      </footer>
    </main>
  );
}

function InfoPill({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="info-pill">
      {icon}
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function MetricCard({ champion, icon, label, value }: { champion?: DashboardChampion; icon: ReactNode; label: string; value?: string }) {
  return (
    <article className="metric-card">
      <div className="metric-icon">{icon}</div>
      <div>
        <span>{label}</span>
        <strong>{value ?? "-"}</strong>
        <p>{champion ? `${champion.championName} · ${roleLabels[champion.role]}` : "No data"}</p>
      </div>
      {champion ? <img alt="" src={champion.iconUrl} /> : null}
    </article>
  );
}

function PanelHeader({ detail, title }: { detail: string; title: string }) {
  return (
    <div className="panel-header">
      <h2>{title}</h2>
      <span>{detail}</span>
    </div>
  );
}

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ value: number; name: string }>; label?: string }) {
  if (!active || !payload?.length) {
    return null;
  }

  return (
    <div className="chart-tooltip">
      <strong>{label}</strong>
      {payload.map((item) => (
        <span key={item.name}>
          {item.name}: {typeof item.value === "number" ? item.value.toFixed(2) : item.value}
        </span>
      ))}
    </div>
  );
}

function ScatterTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: DashboardChampion }> }) {
  if (!active || !payload?.length) {
    return null;
  }

  const champion = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <strong>{champion.championName}</strong>
      <span>Pick: {formatPercent(champion.pickRate)}</span>
      <span>Ban: {formatPercent(champion.banRate)}</span>
      <span>Games: {champion.games.toLocaleString()}</span>
    </div>
  );
}

function buildRoleBreakdown(champions: DashboardChampion[]) {
  return roles
    .filter((item): item is Role => item !== "ALL")
    .map((item) => {
      const laneChampions = champions.filter((champion) => champion.role === item);
      const count = Math.max(laneChampions.length, 1);
      const avgWin = laneChampions.reduce((sum, champion) => sum + champion.winRate, 0) / count;
      const avgPick = laneChampions.reduce((sum, champion) => sum + champion.pickRate, 0) / count;

      return {
        label: roleLabels[item],
        avgWin: Number(avgWin.toFixed(2)),
        avgPick: Number(avgPick.toFixed(2)),
      };
    });
}
