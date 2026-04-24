import { useState, useEffect } from 'react';
import { Team } from '../../models/Team';
import { Player } from '../../models/Player';
import { BattingStats } from '../../stats/BattingStats';
import { PitchingStats } from '../../stats/PitchingStats';
import { GameDay, ScheduledGame } from '../../data/ScheduleRepository';
import { teamRepository, playerRepository, scheduleRepository } from '../services';

interface WatchlistPageProps {
  watchlist: Set<string>;
  onWatchlistToggle: (key: string) => void;
  onTeamSelect: (team: Team) => void;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function tomorrowStr(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

function formatGameTime(date: Date): string {
  if (isNaN(date.getTime())) return 'TBD';
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
}

function formatAvg(n: number): string {
  const s = n.toFixed(3);
  return s.startsWith('0.') ? s.slice(1) : s;
}

function shortDiv(name: string): string {
  return name.replace('American League', 'AL').replace('National League', 'NL');
}

function ordinal(n: number): string {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

function findNextGame(teamId: number, gameDays: GameDay[]): ScheduledGame | null {
  for (const day of gameDays) {
    const g = day.games.find(
      game => game.awayTeam.id === teamId || game.homeTeam.id === teamId,
    );
    if (g) return g;
  }
  return null;
}

// ── Pin icon ──────────────────────────────────────────────────────────────────

function PinIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" xmlns="http://www.w3.org/2000/svg">
      <path d="M3 2a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v12.586l-5-5-5 5V2z" fill="#D50032" />
    </svg>
  );
}

// ── Stat cell ─────────────────────────────────────────────────────────────────

function StatCell({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="wl-stat-cell">
      <span className="wl-stat-cell-val">{value}</span>
      <span className="wl-stat-cell-lbl">{label}</span>
    </div>
  );
}

// ── Team card ─────────────────────────────────────────────────────────────────

interface WatchlistTeamCardProps {
  team: Team;
  gameDays: GameDay[];
  onUnpin: () => void;
  onSelect: () => void;
}

function WatchlistTeamCard({ team, gameDays, onUnpin, onSelect }: WatchlistTeamCardProps) {
  const standing  = team.getStanding();
  const nextGame  = findNextGame(team.getId(), gameDays);
  const isLive    = nextGame && (
    nextGame.statusCode === 'I' || nextGame.status.toLowerCase().includes('progress')
  );
  const isFinal   = nextGame && (
    nextGame.statusCode === 'F' || nextGame.statusCode === 'O' || nextGame.status.toLowerCase().includes('final')
  );
  const opponent  = nextGame
    ? (nextGame.awayTeam.id === team.getId() ? nextGame.homeTeam : nextGame.awayTeam)
    : null;
  const isAway    = nextGame?.awayTeam.id === team.getId();

  return (
    <div className="wl-team-card" onClick={onSelect} role="button" tabIndex={0}
      onKeyDown={e => e.key === 'Enter' && onSelect()}>
      <div className="wl-team-card-left">
        <div className="wl-team-abbr-badge">{team.getAbbreviation()}</div>
        <div className="wl-team-identity">
          <span className="wl-team-name">{team.getDisplayName()}</span>
          <span className="wl-team-division">{shortDiv(team.getDivisionName())}</span>
        </div>
      </div>

      <div className="wl-team-card-stats">
        {standing && (
          <>
            <StatCell label="REC" value={standing.getRecord()} />
            <StatCell label="PCT" value={formatAvg(standing.getWinPct())} />
            <StatCell label="DIV" value={ordinal(standing.getDivisionRank())} />
            <StatCell label="GB"  value={standing.getGamesBack() === '-' ? '—' : standing.getGamesBack()} />
          </>
        )}
      </div>

      {nextGame && opponent ? (
        <div className="wl-next-game">
          <span className="wl-next-label">
            {isLive ? '● LIVE' : isFinal ? 'Final' : 'Next'}
          </span>
          <span className="wl-next-matchup">
            {isAway ? '@ ' : 'vs '}{opponent.abbreviation || opponent.name.slice(0, 3).toUpperCase()}
          </span>
          {!isLive && !isFinal && (
            <span className="wl-next-time">{formatGameTime(nextGame.gameDate)}</span>
          )}
          {(isLive || isFinal) && nextGame.awayTeam.score !== undefined && (
            <span className="wl-next-score">
              {isAway ? nextGame.awayTeam.score : nextGame.homeTeam.score}
              {' – '}
              {isAway ? nextGame.homeTeam.score : nextGame.awayTeam.score}
            </span>
          )}
        </div>
      ) : (
        <div className="wl-next-game wl-next-game--empty">
          <span className="wl-next-label">Next</span>
          <span className="wl-next-matchup">No game today</span>
        </div>
      )}

      <button
        className="pin-btn pin-btn--active"
        onClick={e => { e.stopPropagation(); onUnpin(); }}
        title="Remove from Watchlist"
        aria-label={`Remove ${team.getDisplayName()} from Watchlist`}
      >
        <PinIcon />
      </button>
    </div>
  );
}

// ── Player card ───────────────────────────────────────────────────────────────

interface WatchlistPlayerCardProps {
  playerId: number;
  playerCache: Map<number, Player | null>;
  loadingIds: Set<number>;
  teamById: Map<number, Team>;
  onUnpin: () => void;
}

function WatchlistPlayerCard({ playerId, playerCache, loadingIds, teamById, onUnpin }: WatchlistPlayerCardProps) {
  const loading = loadingIds.has(playerId);
  const player  = playerCache.get(playerId);

  const batting  = player?.getBattingStats() as BattingStats | null | undefined;
  const pitching = player?.getPitchingStats() as PitchingStats | null | undefined;
  const teamName = player ? (teamById.get(player.getTeamId())?.getDisplayName() ?? '') : '';

  return (
    <div className="wl-player-card">
      <div className="wl-player-card-left">
        <div className="wl-player-identity">
          {player ? (
            <>
              <span className="wl-player-name">{player.getDisplayName()}</span>
              <span className="wl-player-meta">
                <span className="player-pos-badge">{player.getPosition()}</span>
                {teamName && <> · {teamName}</>}
              </span>
            </>
          ) : loading ? (
            <span className="wl-player-name">Loading…</span>
          ) : (
            <span className="wl-player-name wl-player-unknown">Player #{playerId}</span>
          )}
        </div>
      </div>

      <div className="wl-player-card-stats">
        {loading && (
          <span className="wl-stats-loading">Loading stats…</span>
        )}

        {!loading && batting && (
          <>
            <StatCell label="AVG" value={formatAvg(batting.getAverage())} />
            <StatCell label="HR"  value={batting.getHomeRuns()} />
            <StatCell label="RBI" value={batting.getRBI()} />
            <StatCell label="OPS" value={formatAvg(batting.getOPS())} />
          </>
        )}

        {!loading && pitching && (
          <>
            <StatCell label="ERA"  value={pitching.getERA().toFixed(2)} />
            <StatCell label="WHIP" value={pitching.getWHIP().toFixed(2)} />
            <StatCell label="K"    value={pitching.getStrikeOuts()} />
            <StatCell label="W"    value={pitching.getWins()} />
          </>
        )}

        {!loading && player && !batting && !pitching && (
          <span className="wl-stats-empty">No 2026 stats yet</span>
        )}
      </div>

      <button
        className="pin-btn pin-btn--active"
        onClick={onUnpin}
        title="Remove from Watchlist"
        aria-label={`Remove player from Watchlist`}
      >
        <PinIcon />
      </button>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export function WatchlistPage({ watchlist, onWatchlistToggle, onTeamSelect }: WatchlistPageProps) {
  const [teamById, setTeamById]       = useState<Map<number, Team>>(new Map());
  const [gameDays, setGameDays]       = useState<GameDay[]>([]);
  const [playerCache, setPlayerCache] = useState<Map<number, Player | null>>(new Map());
  const [loadingIds, setLoadingIds]   = useState<Set<number>>(new Set());
  const [baseLoading, setBaseLoading] = useState(true);
  const [baseError, setBaseError]     = useState<string | null>(null);

  const pinnedTeamIds   = [...watchlist].filter(k => k.startsWith('team:')).map(k => parseInt(k.slice(5), 10));
  const pinnedPlayerIds = [...watchlist].filter(k => k.startsWith('player:')).map(k => parseInt(k.slice(7), 10));

  // ── Fetch team + schedule data on mount ──────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [leagues, days] = await Promise.all([
          teamRepository.fetchLeagues(),
          scheduleRepository.fetchSchedule([todayStr(), tomorrowStr()]),
        ]);
        if (cancelled) return;
        const teams = leagues.flatMap(l => l.getAllTeams());
        setTeamById(new Map(teams.map(t => [t.getId(), t])));
        setGameDays(days);
      } catch (e) {
        if (!cancelled) setBaseError(String((e as Error).message));
      } finally {
        if (!cancelled) setBaseLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  // ── Fetch players for any pinned player IDs not yet in cache ─────────────────
  useEffect(() => {
    const missing = pinnedPlayerIds.filter(id => !playerCache.has(id) && !loadingIds.has(id));
    if (!missing.length) return;

    setLoadingIds(prev => {
      const next = new Set(prev);
      missing.forEach(id => next.add(id));
      return next;
    });

    Promise.allSettled(missing.map(id => playerRepository.fetchById(id))).then(results => {
      setPlayerCache(prev => {
        const next = new Map(prev);
        results.forEach((r, i) => {
          next.set(missing[i], r.status === 'fulfilled' ? r.value : null);
        });
        return next;
      });
      setLoadingIds(prev => {
        const next = new Set(prev);
        missing.forEach(id => next.delete(id));
        return next;
      });
    });
  }, [pinnedPlayerIds.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Empty state ──────────────────────────────────────────────────────────────
  if (watchlist.size === 0) {
    return (
      <div className="page">
        <div className="page-header">
          <h1 className="page-title">Watchlist</h1>
        </div>
        <div className="wl-empty">
          <div className="wl-empty-icon">
            <svg viewBox="0 0 24 24" width="40" height="40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <path d="M5 3a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v18.586l-7-7-7 7V3z"
                fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
            </svg>
          </div>
          <p className="wl-empty-label">Your watchlist is empty</p>
          <p className="wl-empty-sub">
            Pin teams and players from the Search tab or any team's roster page to track them here.
          </p>
        </div>
      </div>
    );
  }

  // ── Pinned teams (resolved from teamById) ────────────────────────────────────
  const pinnedTeams = pinnedTeamIds
    .map(id => teamById.get(id))
    .filter((t): t is Team => t !== undefined);

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Watchlist</h1>
          <p className="page-subtitle">
            {watchlist.size} {watchlist.size === 1 ? 'item' : 'items'} pinned
          </p>
        </div>
      </div>

      {baseError && (
        <div className="state-error">Could not load standings data: {baseError}</div>
      )}

      {/* ── Pinned Teams ─────────────────────────────────────── */}
      {pinnedTeamIds.length > 0 && (
        <section className="wl-section">
          <h2 className="wl-section-title">Teams</h2>

          {baseLoading ? (
            <div className="state-loading" style={{ padding: '32px 0' }}>Loading team data…</div>
          ) : (
            <div className="wl-team-list">
              {pinnedTeams.map(team => (
                <WatchlistTeamCard
                  key={team.getId()}
                  team={team}
                  gameDays={gameDays}
                  onUnpin={() => onWatchlistToggle(team.getWatchKey())}
                  onSelect={() => onTeamSelect(team)}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* ── Pinned Players ───────────────────────────────────── */}
      {pinnedPlayerIds.length > 0 && (
        <section className="wl-section">
          <h2 className="wl-section-title">Players</h2>
          <div className="wl-player-list">
            {pinnedPlayerIds.map(id => (
              <WatchlistPlayerCard
                key={id}
                playerId={id}
                playerCache={playerCache}
                loadingIds={loadingIds}
                teamById={teamById}
                onUnpin={() => onWatchlistToggle(`player:${id}`)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
