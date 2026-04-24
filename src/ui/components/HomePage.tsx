import { useState, useEffect, Fragment } from 'react';
import { League } from '../../models/League';
import { Team } from '../../models/Team';
import { teamRepository } from '../services';
import { DivisionCard } from './DivisionCard';
import { UnifiedLeaderboard } from './UnifiedLeaderboard';

interface HomePageProps {
  onTeamSelect: (team: Team) => void;
}

type ViewMode = 'division' | 'unified' | 'wild-card';

/** Sort divisions East → Central → West by name. */
function sortedDivisions(league: League) {
  const ORDER = ['East', 'Central', 'West'];
  return [...league.getDivisions()].sort((a, b) => {
    const ai = ORDER.findIndex(o => a.getName().includes(o));
    const bi = ORDER.findIndex(o => b.getName().includes(o));
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });
}

/** Shortens "American League East" → "AL East" */
function shortDiv(name: string): string {
  return name.replace('American League', 'AL').replace('National League', 'NL');
}

function formatPct(pct: number): string {
  const s = pct.toFixed(3);
  return s.startsWith('0.') ? s.slice(1) : s;
}

// ── Wild Card Standings ────────────────────────────────────────────────────────

const WC_SPOTS = 3;

interface WildCardLeagueProps {
  league: League;
  onTeamSelect: (team: Team) => void;
}

function WildCardLeague({ league, onTeamSelect }: WildCardLeagueProps) {
  // All teams sorted by league rank (win pct descending).
  const allTeams = [...league.getAllTeams()].sort((a, b) => {
    const ra = a.getStanding()?.getLeagueRank() ?? 99;
    const rb = b.getStanding()?.getLeagueRank() ?? 99;
    return ra - rb;
  });

  // Division leaders are already in the playoffs; exclude from WC race.
  const divLeaderIds = new Set(
    allTeams.filter(t => t.getStanding()?.getDivisionRank() === 1).map(t => t.getId()),
  );

  const wcTeams = allTeams.filter(t => !divLeaderIds.has(t.getId()));

  return (
    <div className="league-section">
      <h2 className="league-title">{league.getName()}</h2>
      <div className="unified-card">
        <table className="standings-table standings-table--wc">
          <thead>
            <tr>
              <th className="col-rank">#</th>
              <th className="col-team">Team</th>
              <th className="col-div">Division</th>
              <th className="col-w">W</th>
              <th className="col-l">L</th>
              <th className="col-pct">PCT</th>
              <th className="col-gb">WCGB</th>
            </tr>
          </thead>
          <tbody>
            {wcTeams.map((team, idx) => {
              const standing = team.getStanding();
              const wcgb     = idx === 0 ? '—' : (standing?.getWildCardGamesBack() ?? '–');
              const inSpot   = idx < WC_SPOTS;

              return (
                <Fragment key={team.getId()}>
                  <tr
                    className={`team-row${inSpot ? ' team-row--wc-in' : ''}`}
                    onClick={() => onTeamSelect(team)}
                    title={`View ${team.getDisplayName()}`}
                  >
                    <td className="col-rank">{idx + 1}</td>
                    <td className="col-team">
                      <span className="team-abbr">{team.getAbbreviation()}</span>
                      <span className="team-fullname">{team.getDisplayName()}</span>
                    </td>
                    <td className="col-div">{shortDiv(team.getDivisionName())}</td>
                    <td className="col-w">{standing?.getWins() ?? '–'}</td>
                    <td className="col-l">{standing?.getLosses() ?? '–'}</td>
                    <td className="col-pct">{standing ? formatPct(standing.getWinPct()) : '.–––'}</td>
                    <td className="col-gb">{wcgb}</td>
                  </tr>
                  {idx === WC_SPOTS - 1 && (
                    <tr className="wc-cut-row">
                      <td colSpan={7}>
                        <div className="wc-cut-line">
                          <span className="wc-cut-label">Wild Card cut line</span>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
        <div className="unified-footer">Top {WC_SPOTS} non-division-leaders per league earn a Wild Card berth</div>
      </div>
    </div>
  );
}

export function HomePage({ onTeamSelect }: HomePageProps) {
  const [leagues, setLeagues]       = useState<League[]>([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState<string | null>(null);
  const [viewMode, setViewMode]     = useState<ViewMode>('division');
  const [updatedAt, setUpdatedAt]   = useState<Date | null>(null);

  useEffect(() => {
    teamRepository
      .fetchLeagues()
      .then(data => {
        setLeagues(data);
        setUpdatedAt(new Date());
      })
      .catch(err => setError(String((err as Error).message)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="page">
        <div className="state-loading">Loading 2026 MLB Standings…</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page">
        <div className="state-error">Failed to load standings: {error}</div>
      </div>
    );
  }

  // AL (103) before NL (104).
  const sortedLeagues = [...leagues].sort((a, b) => a.getLeagueId() - b.getLeagueId());

  // All 30 teams sorted by win percentage for the unified view.
  const allTeamsByWinPct: Team[] = leagues
    .flatMap(l => l.getAllTeams())
    .sort((a, b) => (b.getStanding()?.getWinPct() ?? 0) - (a.getStanding()?.getWinPct() ?? 0));

  return (
    <div className="page">

      {/* ── Header ─────────────────────────────────────────────── */}
      <div className="page-header">
        <div>
          <h1 className="page-title">2026 MLB Standings</h1>
          {updatedAt && (
            <p className="page-subtitle">
              Live data · Updated {updatedAt.toLocaleTimeString()}
            </p>
          )}
        </div>

        <div className="view-toggle">
          <button
            className={`view-toggle-btn${viewMode === 'division' ? ' view-toggle-btn--active' : ''}`}
            onClick={() => setViewMode('division')}
          >
            Division
          </button>
          <button
            className={`view-toggle-btn${viewMode === 'wild-card' ? ' view-toggle-btn--active' : ''}`}
            onClick={() => setViewMode('wild-card')}
          >
            Wild Card
          </button>
          <button
            className={`view-toggle-btn${viewMode === 'unified' ? ' view-toggle-btn--active' : ''}`}
            onClick={() => setViewMode('unified')}
          >
            Unified
          </button>
        </div>
      </div>

      {/* ── Division view ───────────────────────────────────────── */}
      {viewMode === 'division' && (
        <div>
          {sortedLeagues.map(league => (
            <div key={league.getLeagueId()} className="league-section">
              <h2 className="league-title">{league.getName()}</h2>
              <div className="division-grid">
                {sortedDivisions(league).map(division => (
                  <DivisionCard
                    key={division.getDivisionId()}
                    division={division}
                    onTeamSelect={onTeamSelect}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Wild Card view ──────────────────────────────────────── */}
      {viewMode === 'wild-card' && (
        <div>
          {sortedLeagues.map(league => (
            <WildCardLeague
              key={league.getLeagueId()}
              league={league}
              onTeamSelect={onTeamSelect}
            />
          ))}
        </div>
      )}

      {/* ── Unified leaderboard ─────────────────────────────────── */}
      {viewMode === 'unified' && (
        <UnifiedLeaderboard teams={allTeamsByWinPct} onTeamSelect={onTeamSelect} />
      )}

    </div>
  );
}
