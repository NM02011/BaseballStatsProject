import { Team } from '../../models/Team';
import { TeamRow } from './TeamRow';

interface UnifiedLeaderboardProps {
  /** All 30 teams pre-sorted by win percentage, highest first. */
  teams: Team[];
  onTeamSelect: (team: Team) => void;
}

export function UnifiedLeaderboard({ teams, onTeamSelect }: UnifiedLeaderboardProps) {
  return (
    <div className="unified-card">
      <div className="division-card-header">All Teams — Ranked by Win Percentage</div>

      <table className="standings-table standings-table--unified">
        <thead>
          <tr>
            <th className="col-rank">#</th>
            <th className="col-team">Team</th>
            <th className="col-div">Division</th>
            <th className="col-w">W</th>
            <th className="col-l">L</th>
            <th className="col-pct">PCT</th>
            <th className="col-gb">GB†</th>
          </tr>
        </thead>
        <tbody>
          {teams.map((team, idx) => (
            <TeamRow
              key={team.getId()}
              team={team}
              rankDisplay={String(idx + 1)}
              showDivision
              onSelect={onTeamSelect}
            />
          ))}
        </tbody>
      </table>

      <div className="unified-footer">† GB reflects games behind each team's division leader</div>
    </div>
  );
}
