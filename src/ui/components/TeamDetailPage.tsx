import { useState, useEffect } from 'react';
import { Team } from '../../models/Team';
import { Player } from '../../models/Player';
import { BattingStats } from '../../stats/BattingStats';
import { PitchingStats } from '../../stats/PitchingStats';
import { playerRepository } from '../services';

interface TeamDetailPageProps {
  team: Team;
  onBack: () => void;
  watchlist: Set<string>;
  onWatchlistToggle: (key: string) => void;
}

// Position type → display group label, in render order.
const POSITION_GROUPS: { type: string; label: string }[] = [
  { type: 'Pitcher',   label: 'Pitchers' },
  { type: 'Catcher',   label: 'Catchers' },
  { type: 'Infielder', label: 'Infielders' },
  { type: 'Outfielder', label: 'Outfielders' },
  { type: '__other__', label: 'Designated Hitters & Two-Way' },
];

function ordinal(n: number): string {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

/** ".285" not "0.285" */
function formatAvg(n: number): string {
  const s = n.toFixed(3);
  return s.startsWith('0.') ? s.slice(1) : s;
}

/** Bookmark SVG icon — filled when pinned. */
function PinIcon({ active }: { active: boolean }) {
  return active ? (
    <svg viewBox="0 0 16 16" width="14" height="14" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M3 2a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v12.586l-5-5-5 5V2z"
        fill="#D50032"
      />
    </svg>
  ) : (
    <svg viewBox="0 0 16 16" width="14" height="14" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M3 2a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v12.586l-5-5-5 5V2zm1 0v10.914l4-4 4 4V2H4z"
        fill="#8A8F9A"
      />
    </svg>
  );
}

interface PlayerRowProps {
  player: Player;
  isPitcherGroup: boolean;
  isPinned: boolean;
  onPin: () => void;
}

function PlayerRow({ player, isPitcherGroup, isPinned, onPin }: PlayerRowProps) {
  const batting  = player.getBattingStats() as BattingStats | null;
  const pitching = player.getPitchingStats() as PitchingStats | null;
  const jersey   = player.getJerseyNumber();

  const stopPropagation = (e: React.MouseEvent) => e.stopPropagation();

  return (
    <tr className="player-row">
      <td className="player-col-jersey">{jersey ? `#${jersey}` : ''}</td>

      <td className="player-col-name">
        <span className="player-fullname">{player.getDisplayName()}</span>
      </td>

      <td className="player-col-pos">
        <span className="player-pos-badge">{player.getPosition()}</span>
      </td>

      {isPitcherGroup ? (
        <>
          <td className="player-stat-cell">{pitching ? pitching.getERA().toFixed(2) : '—'}</td>
          <td className="player-stat-cell">{pitching ? pitching.getWHIP().toFixed(2) : '—'}</td>
          <td className="player-stat-cell">{pitching ? pitching.getStrikeOuts() : '—'}</td>
          <td className="player-stat-cell">{pitching ? pitching.getWins() : '—'}</td>
        </>
      ) : (
        <>
          <td className="player-stat-cell">{batting ? formatAvg(batting.getAverage()) : '—'}</td>
          <td className="player-stat-cell">{batting ? batting.getHomeRuns() : '—'}</td>
          <td className="player-stat-cell">{batting ? batting.getRBI() : '—'}</td>
          <td className="player-stat-cell">{batting ? formatAvg(batting.getOPS()) : '—'}</td>
        </>
      )}

      <td className="player-col-pin" onClick={stopPropagation}>
        <button
          className={`pin-btn${isPinned ? ' pin-btn--active' : ''}`}
          onClick={onPin}
          title={isPinned ? 'Remove from Watchlist' : 'Add to Watchlist'}
          aria-label={isPinned ? `Remove ${player.getDisplayName()} from Watchlist` : `Add ${player.getDisplayName()} to Watchlist`}
        >
          <PinIcon active={isPinned} />
        </button>
      </td>
    </tr>
  );
}

interface PositionGroupTableProps {
  label: string;
  players: Player[];
  isPitcherGroup: boolean;
  watchlist: Set<string>;
  onWatchlistToggle: (key: string) => void;
}

function PositionGroupTable({ label, players, isPitcherGroup, watchlist, onWatchlistToggle }: PositionGroupTableProps) {
  if (!players.length) return null;

  const statHeaders = isPitcherGroup
    ? ['ERA', 'WHIP', 'K', 'W']
    : ['AVG', 'HR', 'RBI', 'OPS'];

  return (
    <div className="position-group">
      <h3 className="position-group-title">{label}</h3>
      <div className="player-card">
        <table className="player-table">
          <thead>
            <tr>
              <th className="player-col-jersey">#</th>
              <th className="player-col-name">Player</th>
              <th className="player-col-pos">POS</th>
              {statHeaders.map(h => (
                <th key={h} className="player-stat-header">{h}</th>
              ))}
              <th className="player-col-pin" aria-label="Watchlist"></th>
            </tr>
          </thead>
          <tbody>
            {players.map(player => (
              <PlayerRow
                key={player.getId()}
                player={player}
                isPitcherGroup={isPitcherGroup}
                isPinned={watchlist.has(player.getWatchKey())}
                onPin={() => onWatchlistToggle(player.getWatchKey())}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function TeamDetailPage({ team, onBack, watchlist, onWatchlistToggle }: TeamDetailPageProps) {
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading]  = useState(true);
  const [error, setError]      = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const roster = await playerRepository.fetchRosterForTeam(team.getId());
        const results = await Promise.allSettled(
          roster.map(p => playerRepository.fetchById(p.getId()))
        );
        if (cancelled) return;
        const enriched = results.map((r, i) =>
          r.status === 'fulfilled' ? r.value : roster[i]
        );
        setPlayers(enriched);
      } catch (e) {
        if (!cancelled) setError(String((e as Error).message));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, [team]);

  const standing = team.getStanding();

  // Group players by positionType.
  const grouped = new Map<string, Player[]>();
  for (const g of POSITION_GROUPS) grouped.set(g.type, []);

  for (const player of players) {
    const pt = player.getPositionType();
    if (grouped.has(pt)) {
      grouped.get(pt)!.push(player);
    } else {
      grouped.get('__other__')!.push(player);
    }
  }

  // Sort within each group by jersey number (numeric), then name.
  for (const [, arr] of grouped) {
    arr.sort((a, b) => {
      const na = parseInt(a.getJerseyNumber(), 10);
      const nb = parseInt(b.getJerseyNumber(), 10);
      if (!isNaN(na) && !isNaN(nb)) return na - nb;
      return a.getDisplayName().localeCompare(b.getDisplayName());
    });
  }

  return (
    <div className="page">

      {/* ── Back button ──────────────────────────────────────── */}
      <button className="back-btn" onClick={onBack}>
        <svg viewBox="0 0 16 16" width="14" height="14" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <path d="M10.5 3L5.5 8l5 5" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Standings
      </button>

      {/* ── Team header ───────────────────────────────────────── */}
      <div className="team-detail-header">
        <div className="team-detail-identity">
          <span className="team-detail-abbr">{team.getAbbreviation()}</span>
          <div>
            <h1 className="team-detail-name">{team.getDisplayName()}</h1>
            <p className="team-detail-division">
              {team.getDivisionName()} · {team.getLeagueName()}
            </p>
          </div>
        </div>

        {standing && (
          <div className="team-detail-stats-row">
            <div className="team-detail-stat-block">
              <span className="team-detail-stat-value">{standing.getRecord()}</span>
              <span className="team-detail-stat-label">Record</span>
            </div>
            <div className="team-detail-stat-block">
              <span className="team-detail-stat-value">
                {formatAvg(standing.getWinPct())}
              </span>
              <span className="team-detail-stat-label">PCT</span>
            </div>
            <div className="team-detail-stat-block">
              <span className="team-detail-stat-value">
                {ordinal(standing.getDivisionRank())}
              </span>
              <span className="team-detail-stat-label">Div Rank</span>
            </div>
            <div className="team-detail-stat-block">
              <span className="team-detail-stat-value">
                {standing.getGamesBack() === '-' ? '—' : standing.getGamesBack()}
              </span>
              <span className="team-detail-stat-label">GB</span>
            </div>
          </div>
        )}
      </div>

      {/* ── Roster ────────────────────────────────────────────── */}
      {loading && (
        <div className="state-loading">Loading roster…</div>
      )}

      {error && (
        <div className="state-error">Failed to load roster: {error}</div>
      )}

      {!loading && !error && (
        <div className="roster-groups">
          {POSITION_GROUPS.map(g => (
            <PositionGroupTable
              key={g.type}
              label={g.label}
              players={grouped.get(g.type) ?? []}
              isPitcherGroup={g.type === 'Pitcher'}
              watchlist={watchlist}
              onWatchlistToggle={onWatchlistToggle}
            />
          ))}
        </div>
      )}

    </div>
  );
}
