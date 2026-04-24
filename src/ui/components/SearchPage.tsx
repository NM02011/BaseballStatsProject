import { useState, useEffect, useRef } from 'react';
import { Team } from '../../models/Team';
import { Player } from '../../models/Player';
import { BattingStats } from '../../stats/BattingStats';
import { PitchingStats } from '../../stats/PitchingStats';
import { teamRepository, playerRepository, searchService } from '../services';
import { SearchResults } from '../../services/SearchService';

interface SearchPageProps {
  onTeamSelect: (team: Team) => void;
  watchlist: Set<string>;
  onWatchlistToggle: (key: string) => void;
}

/** ".285" not "0.285" */
function fmt(n: number, digits: number): string {
  const s = n.toFixed(digits);
  return s.startsWith('0.') ? s.slice(1) : s;
}

// ── Pin icon ──────────────────────────────────────────────────────────────────

function PinIcon({ active }: { active: boolean }) {
  return active ? (
    <svg viewBox="0 0 16 16" width="13" height="13" xmlns="http://www.w3.org/2000/svg">
      <path d="M3 2a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v12.586l-5-5-5 5V2z" fill="#D50032" />
    </svg>
  ) : (
    <svg viewBox="0 0 16 16" width="13" height="13" xmlns="http://www.w3.org/2000/svg">
      <path d="M3 2a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v12.586l-5-5-5 5V2zm1 0v10.914l4-4 4 4V2H4z" fill="#8A8F9A" />
    </svg>
  );
}

// ── Stat blocks (used in expanded player panel) ───────────────────────────────

function StatBlock({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="search-stat-block">
      <span className="search-stat-value">{value}</span>
      <span className="search-stat-label">{label}</span>
    </div>
  );
}

// ── Player expanded stats panel ───────────────────────────────────────────────

type PlayerStatsState = 'idle' | 'loading' | 'loaded' | 'error';

interface PlayerStatsPanelProps {
  playerId: number;
  statsCache: Map<number, Player | null>;
  loadingIds: Set<number>;
}

function PlayerStatsPanel({ playerId, statsCache, loadingIds }: PlayerStatsPanelProps) {
  if (loadingIds.has(playerId)) {
    return <div className="search-stats-loading">Loading stats…</div>;
  }

  const player = statsCache.get(playerId);
  if (player === undefined) return null; // shouldn't happen once expanded

  const batting  = player?.getBattingStats() as BattingStats | null;
  const pitching = player?.getPitchingStats() as PitchingStats | null;

  if (!batting && !pitching) {
    return <div className="search-stats-empty">No 2026 stats available yet.</div>;
  }

  if (pitching) {
    return (
      <div className="search-stats-row">
        <StatBlock label="ERA"  value={pitching.getERA().toFixed(2)} />
        <StatBlock label="WHIP" value={pitching.getWHIP().toFixed(2)} />
        <StatBlock label="W"    value={pitching.getWins()} />
        <StatBlock label="L"    value={pitching.getLosses()} />
        <StatBlock label="K"    value={pitching.getStrikeOuts()} />
        <StatBlock label="IP"   value={pitching.getInningsPitchedDisplay()} />
        <StatBlock label="BB"   value={pitching.getWalks()} />
        <StatBlock label="SV"   value={pitching.getSaves()} />
      </div>
    );
  }

  return (
    <div className="search-stats-row">
      <StatBlock label="AVG" value={fmt(batting!.getAverage(), 3)} />
      <StatBlock label="OBP" value={fmt(batting!.getOnBasePct(), 3)} />
      <StatBlock label="SLG" value={fmt(batting!.getSlugging(), 3)} />
      <StatBlock label="OPS" value={fmt(batting!.getOPS(), 3)} />
      <StatBlock label="HR"  value={batting!.getHomeRuns()} />
      <StatBlock label="RBI" value={batting!.getRBI()} />
      <StatBlock label="H"   value={batting!.getHits()} />
      <StatBlock label="SB"  value={batting!.getStolenBases()} />
    </div>
  );
}

// ── Team result card ──────────────────────────────────────────────────────────

interface TeamResultCardProps {
  team: Team;
  isPinned: boolean;
  onSelect: () => void;
  onPin: (e: React.MouseEvent) => void;
}

function TeamResultCard({ team, isPinned, onSelect, onPin }: TeamResultCardProps) {
  const standing = team.getStanding();
  return (
    <div className="search-result-card search-result-card--team" onClick={onSelect} role="button" tabIndex={0}
      onKeyDown={e => e.key === 'Enter' && onSelect()}>
      <div className="search-result-left">
        <span className="search-team-abbr">{team.getAbbreviation()}</span>
        <div className="search-result-info">
          <span className="search-result-name">{team.getDisplayName()}</span>
          <span className="search-result-meta">
            {team.getDivisionName().replace('American League', 'AL').replace('National League', 'NL')}
            {standing && <> · <strong>{standing.getRecord()}</strong></>}
          </span>
        </div>
      </div>
      <div className="search-result-right">
        <span className="search-team-goto" aria-hidden="true">View roster →</span>
        <button className={`pin-btn${isPinned ? ' pin-btn--active' : ''}`} onClick={onPin}
          title={isPinned ? 'Remove from Watchlist' : 'Add to Watchlist'}
          aria-label={isPinned ? `Remove ${team.getDisplayName()} from Watchlist` : `Add ${team.getDisplayName()} to Watchlist`}>
          <PinIcon active={isPinned} />
        </button>
      </div>
    </div>
  );
}

// ── Player result card ────────────────────────────────────────────────────────

interface PlayerResultCardProps {
  player: Player;
  teamName: string;
  isExpanded: boolean;
  isPinned: boolean;
  statsCache: Map<number, Player | null>;
  loadingIds: Set<number>;
  onToggle: () => void;
  onPin: (e: React.MouseEvent) => void;
}

function PlayerResultCard({
  player, teamName, isExpanded, isPinned, statsCache, loadingIds, onToggle, onPin,
}: PlayerResultCardProps) {
  return (
    <div className={`search-result-card search-result-card--player${isExpanded ? ' search-result-card--expanded' : ''}`}>
      <div className="search-result-main" onClick={onToggle} role="button" tabIndex={0}
        onKeyDown={e => e.key === 'Enter' && onToggle()}>
        <div className="search-result-left">
          <div className="search-result-info">
            <span className="search-result-name">{player.getDisplayName()}</span>
            <span className="search-result-meta">
              <span className="player-pos-badge">{player.getPosition()}</span>
              {teamName && <> · {teamName}</>}
            </span>
          </div>
        </div>
        <div className="search-result-right">
          <span className="search-expand-caret" aria-hidden="true">{isExpanded ? '▲' : '▼'}</span>
          <button className={`pin-btn${isPinned ? ' pin-btn--active' : ''}`} onClick={onPin}
            title={isPinned ? 'Remove from Watchlist' : 'Add to Watchlist'}
            aria-label={isPinned ? `Remove ${player.getDisplayName()} from Watchlist` : `Add ${player.getDisplayName()} to Watchlist`}>
            <PinIcon active={isPinned} />
          </button>
        </div>
      </div>
      {isExpanded && (
        <div className="search-result-stats">
          <PlayerStatsPanel
            playerId={player.getId()}
            statsCache={statsCache}
            loadingIds={loadingIds}
          />
        </div>
      )}
    </div>
  );
}

// ── Main SearchPage ───────────────────────────────────────────────────────────

export function SearchPage({ onTeamSelect, watchlist, onWatchlistToggle }: SearchPageProps) {
  const [query, setQuery]             = useState('');
  const [allTeams, setAllTeams]       = useState<Team[]>([]);
  const [allPlayers, setAllPlayers]   = useState<Player[]>([]);
  const [teamById, setTeamById]       = useState<Map<number, Team>>(new Map());
  const [dataLoading, setDataLoading] = useState(true);
  const [dataError, setDataError]     = useState<string | null>(null);
  const [results, setResults]         = useState<SearchResults>({ teams: [], players: [] });

  // Per-player stats fetched on expand
  const [statsCache, setStatsCache]   = useState<Map<number, Player | null>>(new Map());
  const [loadingIds, setLoadingIds]   = useState<Set<number>>(new Set());
  const [expandedId, setExpandedId]   = useState<number | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);

  // ── Load all teams + rosters on mount ──────────────────────────────────────
  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const leagues = await teamRepository.fetchLeagues();
        const teams = leagues.flatMap(l => l.getAllTeams());
        if (cancelled) return;
        setAllTeams(teams);
        setTeamById(new Map(teams.map(t => [t.getId(), t])));

        // Rosters: fetch all 30 in parallel; use cached data if warm.
        const rosterResults = await Promise.allSettled(
          teams.map(t => playerRepository.fetchRosterForTeam(t.getId()))
        );
        if (cancelled) return;
        const players = rosterResults
          .filter((r): r is PromiseFulfilledResult<Player[]> => r.status === 'fulfilled')
          .flatMap(r => r.value);
        setAllPlayers(players);
      } catch (e) {
        if (!cancelled) setDataError(String((e as Error).message));
      } finally {
        if (!cancelled) setDataLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, []);

  // Focus search input once data is ready
  useEffect(() => {
    if (!dataLoading) inputRef.current?.focus();
  }, [dataLoading]);

  // ── Debounced search ───────────────────────────────────────────────────────
  useEffect(() => {
    const timer = setTimeout(() => {
      setResults(searchService.search(query, allTeams, allPlayers));
      setExpandedId(null);
    }, 200);
    return () => clearTimeout(timer);
  }, [query, allTeams, allPlayers]);

  // ── Player expand / stats fetch ────────────────────────────────────────────
  async function handlePlayerToggle(player: Player) {
    const id = player.getId();

    if (expandedId === id) {
      setExpandedId(null);
      return;
    }

    setExpandedId(id);

    if (statsCache.has(id) || loadingIds.has(id)) return;

    // Mark as loading
    setLoadingIds(prev => new Set(prev).add(id));
    try {
      const enriched = await playerRepository.fetchById(id);
      setStatsCache(prev => new Map(prev).set(id, enriched));
    } catch {
      setStatsCache(prev => new Map(prev).set(id, null));
    } finally {
      setLoadingIds(prev => { const next = new Set(prev); next.delete(id); return next; });
    }
  }

  const hasResults  = results.teams.length > 0 || results.players.length > 0;
  const hasQuery    = query.trim().length >= 2;
  const showEmpty   = hasQuery && !dataLoading && !hasResults;

  return (
    <div className="page">

      {/* ── Search bar ─────────────────────────────────────────── */}
      <div className="search-bar-wrapper">
        <div className="search-input-wrap">
          <svg className="search-icon" viewBox="0 0 20 20" width="18" height="18" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M8.5 3a5.5 5.5 0 1 0 3.476 9.683l3.67 3.671a.75.75 0 1 0 1.061-1.06l-3.67-3.672A5.5 5.5 0 0 0 8.5 3zm-4 5.5a4 4 0 1 1 8 0 4 4 0 0 1-8 0z"
              fill="currentColor" fillRule="evenodd" clipRule="evenodd" />
          </svg>
          <input
            ref={inputRef}
            className="search-input"
            type="search"
            placeholder="Search teams or players…"
            value={query}
            onChange={e => setQuery(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            aria-label="Search teams and players"
          />
          {query && (
            <button className="search-clear-btn" onClick={() => { setQuery(''); inputRef.current?.focus(); }} aria-label="Clear search">
              ✕
            </button>
          )}
        </div>

        {dataLoading && (
          <p className="search-data-status">Loading player database…</p>
        )}
        {dataError && (
          <p className="search-data-status search-data-status--error">Could not load data: {dataError}</p>
        )}
      </div>

      {/* ── Idle state (no query) ───────────────────────────────── */}
      {!hasQuery && !dataLoading && (
        <div className="search-idle">
          <div className="search-idle-icon">⚾</div>
          <p className="search-idle-label">Search all 30 MLB teams and their rosters</p>
          <p className="search-idle-sub">Try a team name, city, abbreviation, or player name</p>
        </div>
      )}

      {/* ── Empty state ────────────────────────────────────────── */}
      {showEmpty && (
        <div className="search-idle">
          <div className="search-idle-icon">🔍</div>
          <p className="search-idle-label">No results for "{query.trim()}"</p>
          <p className="search-idle-sub">Try a different name, city, or abbreviation</p>
        </div>
      )}

      {/* ── Results ────────────────────────────────────────────── */}
      {hasResults && (
        <div className="search-results">

          {results.teams.length > 0 && (
            <section className="search-section">
              <h2 className="search-section-title">Teams</h2>
              <div className="search-result-list">
                {results.teams.map(team => (
                  <TeamResultCard
                    key={team.getId()}
                    team={team}
                    isPinned={watchlist.has(team.getWatchKey())}
                    onSelect={() => onTeamSelect(team)}
                    onPin={e => { e.stopPropagation(); onWatchlistToggle(team.getWatchKey()); }}
                  />
                ))}
              </div>
            </section>
          )}

          {results.players.length > 0 && (
            <section className="search-section">
              <h2 className="search-section-title">Players</h2>
              <div className="search-result-list">
                {results.players.map(player => (
                  <PlayerResultCard
                    key={player.getId()}
                    player={player}
                    teamName={teamById.get(player.getTeamId())?.getDisplayName() ?? ''}
                    isExpanded={expandedId === player.getId()}
                    isPinned={watchlist.has(player.getWatchKey())}
                    statsCache={statsCache}
                    loadingIds={loadingIds}
                    onToggle={() => handlePlayerToggle(player)}
                    onPin={e => { e.stopPropagation(); onWatchlistToggle(player.getWatchKey()); }}
                  />
                ))}
              </div>
            </section>
          )}

        </div>
      )}
    </div>
  );
}
