import { Team } from '../../models/Team';
import { Division } from '../../models/Division';
import { TeamRow } from './TeamRow';

interface DivisionCardProps {
  division: Division;
  onTeamSelect: (team: Team) => void;
}

interface TeamRankInfo {
  team: Team;
  rankDisplay: string;
  isTied: boolean;
}

/**
 * Computes per-team rank display strings and tie flags.
 *
 * Two teams are tied when they have the same wins AND the same losses.
 * Tied teams share the rank of the first team in the group:
 *   e.g. if rank-2 and rank-3 both have the same record → both show "T2".
 *
 * The teams array is already sorted by division rank from Division.getRankedTeams().
 */
function buildRankInfo(teams: Team[]): TeamRankInfo[] {
  // Count how many teams share each W-L record key.
  const recordCounts = new Map<string, number>();
  for (const team of teams) {
    const s = team.getStanding();
    const key = s ? `${s.getWins()}-${s.getLosses()}` : '__no_data__';
    recordCounts.set(key, (recordCounts.get(key) ?? 0) + 1);
  }

  // Record the 1-indexed position of the first occurrence of each record.
  const recordFirstRank = new Map<string, number>();
  for (let i = 0; i < teams.length; i++) {
    const s = teams[i].getStanding();
    const key = s ? `${s.getWins()}-${s.getLosses()}` : '__no_data__';
    if (!recordFirstRank.has(key)) recordFirstRank.set(key, i + 1);
  }

  return teams.map((team, idx) => {
    const s = team.getStanding();
    const key = s ? `${s.getWins()}-${s.getLosses()}` : '__no_data__';
    const isTied   = (recordCounts.get(key) ?? 1) > 1;
    const baseRank = recordFirstRank.get(key) ?? idx + 1;
    return {
      team,
      rankDisplay: isTied ? `T${baseRank}` : String(idx + 1),
      isTied,
    };
  });
}

export function DivisionCard({ division, onTeamSelect }: DivisionCardProps) {
  const rankInfos = buildRankInfo(division.getRankedTeams());

  return (
    <div className="division-card">
      <div className="division-card-header">{division.getName()}</div>

      <table className="standings-table standings-table--enhanced">
        <thead>
          <tr>
            <th className="col-rank">#</th>
            <th className="col-team">Team</th>
            <th className="col-w">W</th>
            <th className="col-l">L</th>
            <th className="col-pct">PCT</th>
            <th className="col-gb">GB</th>
            <th className="col-strk">STRK</th>
            <th className="col-l10">L10</th>
            <th className="col-diff">DIFF</th>
          </tr>
        </thead>
        <tbody>
          {rankInfos.map(({ team, rankDisplay, isTied }) => (
            <TeamRow
              key={team.getId()}
              team={team}
              rankDisplay={rankDisplay}
              isTied={isTied}
              showEnhancements
              onSelect={onTeamSelect}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
