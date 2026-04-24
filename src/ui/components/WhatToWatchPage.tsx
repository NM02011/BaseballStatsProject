import { useState, useEffect, useMemo } from 'react';
import { Team } from '../../models/Team';
import { League } from '../../models/League';
import { GameDay, ScheduledGame } from '../../data/ScheduleRepository';
import { AiInsight } from '../../services/AiInsightsService';
import {
  teamRepository,
  playerRepository,
  scheduleRepository,
  aiInsightsService,
} from '../services';

interface WhatToWatchPageProps {
  watchlist: Set<string>;
  onWatchlistToggle: (key: string) => void;
  onTeamSelect: (team: Team) => void;
}

type RawLeader = { id: number; name: string; team: string; value: string };

// ── Date helpers ──────────────────────────────────────────────────────────────

function todayDateStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function tomorrowDateStr(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

function formatDayLabel(dateStr: string, todayStr: string): string {
  const label = dateStr === todayStr ? 'Today' : 'Tomorrow';
  const [, m, day] = dateStr.split('-');
  const months = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${label} · ${months[parseInt(m, 10)]} ${parseInt(day, 10)}`;
}

function formatGameTime(date: Date): string {
  if (isNaN(date.getTime())) return 'TBD';
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  });
}

function formatTodayLong(): string {
  return new Date().toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });
}

// ── Context builders for AI ───────────────────────────────────────────────────

function buildStandingsSummary(leagues: League[]): string {
  return leagues.map(league => {
    const divLines = league.getDivisions().map(div => {
      const top = div.getRankedTeams().slice(0, 3).map(t => {
        const s = t.getStanding();
        return `${t.getDisplayName()} (${s?.getRecord() ?? '?-?'})`;
      });
      return `  ${div.getName()}: ${top.join(', ')}`;
    });
    return `${league.getName()}:\n${divLines.join('\n')}`;
  }).join('\n\n');
}

function buildScheduleText(gameDays: GameDay[], todayStr: string): string {
  if (!gameDays.length) return 'No games scheduled.';
  return gameDays.map(day => {
    const label = day.date === todayStr ? 'TODAY' : 'TOMORROW';
    const lines = day.games.map(g => {
      const time = formatGameTime(g.gameDate);
      return `  ${g.awayTeam.name} (${g.awayTeam.record}) @ ${g.homeTeam.name} (${g.homeTeam.record}) — ${g.status === 'Scheduled' ? time : g.status}`;
    });
    return `${label} (${day.games.length} games):\n${lines.join('\n')}`;
  }).join('\n\n');
}

function buildLeadersText(hrLeaders: RawLeader[], eraLeaders: RawLeader[]): string {
  const hrLines  = hrLeaders.map((l, i)  => `  ${i + 1}. ${l.name} (${l.team}): ${l.value} HR`).join('\n');
  const eraLines = eraLeaders.map((l, i) => `  ${i + 1}. ${l.name} (${l.team}): ${l.value} ERA`).join('\n');
  return `Home Runs:\n${hrLines || '  (none)'}\n\nERA:\n${eraLines || '  (none)'}`;
}

function buildWatchlistText(
  watchlist: Set<string>,
  teamById: Map<number, Team>,
  hrLeaders: RawLeader[],
  eraLeaders: RawLeader[],
): string {
  if (!watchlist.size) return '(empty — user has not pinned any players or teams)';

  const lines: string[] = [];
  for (const key of watchlist) {
    if (key.startsWith('team:')) {
      const id   = parseInt(key.slice(5), 10);
      const team = teamById.get(id);
      if (team) lines.push(`Team: ${team.getDisplayName()} (${team.getAbbreviation()})`);
    } else if (key.startsWith('player:')) {
      const id     = parseInt(key.slice(7), 10);
      const inHR   = hrLeaders.find(l => l.id === id);
      const inERA  = eraLeaders.find(l => l.id === id);
      if (inHR)  lines.push(`Player: ${inHR.name}  (${inHR.team}) — currently ${inHR.value} HR`);
      else if (inERA) lines.push(`Player: ${inERA.name} (${inERA.team}) — currently ${inERA.value} ERA`);
      else lines.push(`Player ID: ${id} (not in current leaderboards)`);
    }
  }
  return lines.join('\n') || '(empty)';
}

// ── Game card ─────────────────────────────────────────────────────────────────

interface GameCardProps {
  game: ScheduledGame;
  teamById: Map<number, Team>;
  highlight?: boolean;
}

function GameCard({ game, teamById, highlight }: GameCardProps) {
  const awayAbbr = teamById.get(game.awayTeam.id)?.getAbbreviation() ?? game.awayTeam.abbreviation;
  const homeAbbr = teamById.get(game.homeTeam.id)?.getAbbreviation() ?? game.homeTeam.abbreviation;

  const isLive  = game.statusCode === 'I' || game.status.toLowerCase().includes('progress');
  const isFinal = game.statusCode === 'F' || game.statusCode === 'O' || game.status.toLowerCase().includes('final');
  const hasScore = (isLive || isFinal) && game.awayTeam.score !== undefined && game.homeTeam.score !== undefined;

  const awayScore = game.awayTeam.score ?? 0;
  const homeScore = game.homeTeam.score ?? 0;
  const awayLeads = hasScore && awayScore > homeScore;
  const homeLeads = hasScore && homeScore > awayScore;

  let statusDisplay: React.ReactNode;
  if (isLive) {
    statusDisplay = <span className="game-status game-status--live">● LIVE</span>;
  } else if (isFinal) {
    statusDisplay = <span className="game-status game-status--final">Final</span>;
  } else {
    statusDisplay = <span className="game-time">{formatGameTime(game.gameDate)}</span>;
  }

  return (
    <div className={`game-card${highlight ? ' game-card--highlight' : ''}`}>
      <div className="game-teams">
        <div className="game-team game-team--away">
          <span className="game-team-abbr">{awayAbbr || game.awayTeam.name.slice(0, 3).toUpperCase()}</span>
          <div className="game-team-info">
            <span className="game-team-name">{game.awayTeam.name}</span>
            <span className="game-team-record">{game.awayTeam.record}</span>
          </div>
          {hasScore && (
            <span className={`game-score${awayLeads ? ' game-score--leader' : ''}`}>{awayScore}</span>
          )}
        </div>

        <div className="game-center">
          {!hasScore && <span className="game-vs">@</span>}
          {statusDisplay}
          {game.venueName && (
            <span className="game-venue">{game.venueName}</span>
          )}
        </div>

        <div className="game-team game-team--home">
          {hasScore && (
            <span className={`game-score game-score--home${homeLeads ? ' game-score--leader' : ''}`}>{homeScore}</span>
          )}
          <div className="game-team-info game-team-info--right">
            <span className="game-team-name">{game.homeTeam.name}</span>
            <span className="game-team-record">{game.homeTeam.record}</span>
          </div>
          <span className="game-team-abbr">{homeAbbr || game.homeTeam.name.slice(0, 3).toUpperCase()}</span>
        </div>
      </div>
    </div>
  );
}

// ── AI Insight card ───────────────────────────────────────────────────────────

function InsightCard({ insight }: { insight: AiInsight }) {
  return (
    <div className="insight-card">
      <span className="insight-category-badge">{insight.category}</span>
      <p className="insight-headline">{insight.headline}</p>
      <p className="insight-explanation">{insight.explanation}</p>
    </div>
  );
}

// ── Watchlist highlights ──────────────────────────────────────────────────────

interface WatchlistHighlightsProps {
  watchlist: Set<string>;
  gameDays: GameDay[];
  teamById: Map<number, Team>;
  hrLeaders: RawLeader[];
  eraLeaders: RawLeader[];
}

function WatchlistHighlights({
  watchlist, gameDays, teamById, hrLeaders, eraLeaders,
}: WatchlistHighlightsProps) {
  const watchlistTeamIds = useMemo(
    () => [...watchlist].filter(k => k.startsWith('team:')).map(k => parseInt(k.slice(5), 10)),
    [watchlist],
  );
  const watchlistPlayerIds = useMemo(
    () => [...watchlist].filter(k => k.startsWith('player:')).map(k => parseInt(k.slice(7), 10)),
    [watchlist],
  );

  const allGames     = gameDays.flatMap(d => d.games);
  const wlGames      = allGames.filter(g =>
    watchlistTeamIds.includes(g.awayTeam.id) || watchlistTeamIds.includes(g.homeTeam.id),
  );
  const wlHrLeaders  = hrLeaders.filter(l => watchlistPlayerIds.includes(l.id));
  const wlEraLeaders = eraLeaders.filter(l => watchlistPlayerIds.includes(l.id));

  if (!wlGames.length && !wlHrLeaders.length && !wlEraLeaders.length) return null;

  return (
    <section className="wtw-section">
      <h2 className="wtw-section-title">Your Watchlist</h2>

      {wlGames.length > 0 && (
        <div className="wl-sub">
          <p className="wl-sub-label">Teams playing today or tomorrow</p>
          <div className="game-list">
            {wlGames.map(g => (
              <GameCard key={g.gamePk} game={g} teamById={teamById} highlight />
            ))}
          </div>
        </div>
      )}

      {(wlHrLeaders.length > 0 || wlEraLeaders.length > 0) && (
        <div className="wl-sub">
          <p className="wl-sub-label">Players in stat leaderboards</p>
          <div className="wl-leader-list">
            {wlHrLeaders.map(l => (
              <div key={`hr-${l.id}`} className="wl-leader-card">
                <span className="wl-leader-name">{l.name}</span>
                <span className="wl-leader-team">{l.team}</span>
                <span className="wl-leader-stat"><strong>{l.value}</strong> HR</span>
              </div>
            ))}
            {wlEraLeaders.map(l => (
              <div key={`era-${l.id}`} className="wl-leader-card">
                <span className="wl-leader-name">{l.name}</span>
                <span className="wl-leader-team">{l.team}</span>
                <span className="wl-leader-stat"><strong>{l.value}</strong> ERA</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export function WhatToWatchPage({ watchlist, onWatchlistToggle: _onWatchlistToggle, onTeamSelect: _onTeamSelect }: WhatToWatchPageProps) {
  const todayStr    = useMemo(todayDateStr,    []);
  const tomorrowStr = useMemo(tomorrowDateStr, []);

  // Schedule + supporting data
  const [gameDays, setGameDays]         = useState<GameDay[]>([]);
  const [leagues, setLeagues]           = useState<League[]>([]);
  const [teamById, setTeamById]         = useState<Map<number, Team>>(new Map());
  const [hrLeaders, setHrLeaders]       = useState<RawLeader[]>([]);
  const [eraLeaders, setEraLeaders]     = useState<RawLeader[]>([]);
  const [scheduleLoading, setSchedLoad] = useState(true);
  const [scheduleError, setSchedError]  = useState<string | null>(null);

  // AI insights — loaded from localStorage; only refreshed on explicit user action
  const [insights, setInsights]           = useState<AiInsight[]>(() => {
    try {
      const raw = localStorage.getItem('wtw_insights');
      return raw ? (JSON.parse(raw) as AiInsight[]) : [];
    } catch { return []; }
  });
  const [insightsLoading, setAiLoading]   = useState(false);
  const [insightsError, setAiError]       = useState<string | null>(null);
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(() => {
    try {
      const ts = localStorage.getItem('wtw_insights_ts');
      return ts ? new Date(ts) : null;
    } catch { return null; }
  });

  // ── Load schedule + data ────────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [days, leagueData, hrData, eraData] = await Promise.all([
          scheduleRepository.fetchSchedule([todayStr, tomorrowStr]),
          teamRepository.fetchLeagues(),
          playerRepository.fetchRawLeaders('homeRuns', 5),
          playerRepository.fetchRawLeaders('era', 5),
        ]);
        if (cancelled) return;
        setGameDays(days);
        setLeagues(leagueData);
        const teams = leagueData.flatMap(l => l.getAllTeams());
        setTeamById(new Map(teams.map(t => [t.getId(), t])));
        setHrLeaders(hrData);
        setEraLeaders(eraData);
      } catch (e) {
        if (!cancelled) setSchedError(String((e as Error).message));
      } finally {
        if (!cancelled) setSchedLoad(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  // ── Insight fetch / refresh ─────────────────────────────────────────────────
  async function fetchInsights(
    leagueData: League[],
    days: GameDay[],
    hrData: RawLeader[],
    eraData: RawLeader[],
  ) {
    const apiKey = (import.meta.env.VITE_ANTHROPIC_API_KEY as string | undefined) ?? '';
    if (!apiKey || apiKey === 'your_api_key_here') {
      setAiError('Anthropic API key not configured. Add VITE_ANTHROPIC_API_KEY to your .env file.');
      return;
    }

    setAiLoading(true);
    setAiError(null);
    try {
      const tById = new Map(leagueData.flatMap(l => l.getAllTeams()).map(t => [t.getId(), t]));
      const context = {
        today:            formatTodayLong(),
        standingsSummary: buildStandingsSummary(leagueData),
        scheduleText:     buildScheduleText(days, todayStr),
        leadersText:      buildLeadersText(hrData, eraData),
        watchlistText:    buildWatchlistText(watchlist, tById, hrData, eraData),
      };
      const result = await aiInsightsService.generateInsights(context, apiKey);
      const refreshedAt = new Date();
      setInsights(result);
      setLastRefreshed(refreshedAt);
      try {
        localStorage.setItem('wtw_insights', JSON.stringify(result));
        localStorage.setItem('wtw_insights_ts', refreshedAt.toISOString());
      } catch { /* storage unavailable */ }
    } catch (e) {
      setAiError(String((e as Error).message));
    } finally {
      setAiLoading(false);
    }
  }

  function handleRefresh() {
    void fetchInsights(leagues, gameDays, hrLeaders, eraLeaders);
  }

  // ── Schedule grouped by date ────────────────────────────────────────────────
  const todayGames    = gameDays.find(d => d.date === todayStr)?.games    ?? [];
  const tomorrowGames = gameDays.find(d => d.date === tomorrowStr)?.games ?? [];

  return (
    <div className="page">

      {/* ── Page header ──────────────────────────────────────── */}
      <div className="page-header">
        <div>
          <h1 className="page-title">What to Watch</h1>
          <p className="page-subtitle">{formatTodayLong()}</p>
        </div>
        <button
          className="wtw-refresh-btn"
          onClick={handleRefresh}
          disabled={insightsLoading || scheduleLoading}
          title="Refresh AI insights"
        >
          <svg viewBox="0 0 20 20" width="14" height="14" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"
            style={{ transform: insightsLoading ? 'rotate(360deg)' : undefined, transition: insightsLoading ? 'transform 1s linear infinite' : undefined }}>
            <path d="M4.34 4.343A8 8 0 1 1 2.16 8.5H4a.75.75 0 0 0 0-1.5H1.25a.75.75 0 0 0-.75.75V10.5a.75.75 0 0 0 1.5 0V8.995A9.5 9.5 0 1 0 4.343 3.282a.75.75 0 0 0 1.06 1.061z"
              fill="currentColor" />
          </svg>
          {insightsLoading ? 'Refreshing…' : 'Refresh Insights'}
        </button>
      </div>

      {lastRefreshed && (
        <p className="wtw-last-refreshed">
          AI insights last updated at {lastRefreshed.toLocaleTimeString()}
        </p>
      )}

      {/* ── Watchlist highlights ──────────────────────────────── */}
      {!scheduleLoading && watchlist.size > 0 && (
        <WatchlistHighlights
          watchlist={watchlist}
          gameDays={gameDays}
          teamById={teamById}
          hrLeaders={hrLeaders}
          eraLeaders={eraLeaders}
        />
      )}

      {/* ── AI Insights ───────────────────────────────────────── */}
      <section className="wtw-section">
        <h2 className="wtw-section-title">AI-Powered Insights</h2>

        {insightsLoading && (
          <div className="insights-loading">
            <div className="insights-loading-spinner" />
            <span>Claude is analyzing today's games and standings…</span>
          </div>
        )}

        {insightsError && !insightsLoading && (
          <div className="state-error" style={{ marginTop: 0 }}>
            <strong>Could not load AI insights:</strong> {insightsError}
            <button className="insights-retry-btn" onClick={handleRefresh}>Try again</button>
          </div>
        )}

        {!insightsLoading && !insightsError && insights.length > 0 && (
          <div className="insights-grid">
            {insights.map((insight, i) => (
              <InsightCard key={i} insight={insight} />
            ))}
          </div>
        )}

        {!insightsLoading && !insightsError && insights.length === 0 && !scheduleLoading && (
          <p className="wtw-empty-insights">Click "Refresh Insights" to generate today's AI analysis.</p>
        )}
      </section>

      {/* ── Schedule: Today ───────────────────────────────────── */}
      {scheduleLoading && (
        <div className="state-loading" style={{ paddingTop: 32, paddingBottom: 32 }}>
          Loading today's schedule…
        </div>
      )}

      {scheduleError && (
        <div className="state-error">Failed to load schedule: {scheduleError}</div>
      )}

      {!scheduleLoading && !scheduleError && (
        <>
          <section className="wtw-section">
            <h2 className="wtw-section-title">{formatDayLabel(todayStr, todayStr)}</h2>
            {todayGames.length === 0 ? (
              <p className="wtw-no-games">No games scheduled today.</p>
            ) : (
              <div className="game-list">
                {todayGames.map(g => (
                  <GameCard key={g.gamePk} game={g} teamById={teamById} />
                ))}
              </div>
            )}
          </section>

          {tomorrowGames.length > 0 && (
            <section className="wtw-section">
              <h2 className="wtw-section-title">{formatDayLabel(tomorrowStr, todayStr)}</h2>
              <div className="game-list">
                {tomorrowGames.map(g => (
                  <GameCard key={g.gamePk} game={g} teamById={teamById} />
                ))}
              </div>
            </section>
          )}
        </>
      )}

    </div>
  );
}
