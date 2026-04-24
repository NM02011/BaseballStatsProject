import { Team } from '../../models/Team';

interface TeamRowProps {
  team: Team;
  /**
   * Pre-computed display string for the rank column.
   * Division view:  "1", "T2", "T2", "4"  (tied teams share rank with T prefix)
   * Unified view:   "1" … "30"
   */
  rankDisplay: string;
  /**
   * When true the GB column shows "—" instead of a value, clearly signalling
   * that these teams share a position and games-back is not meaningful between them.
   */
  isTied?: boolean;
  /** Render the Division column — used in unified leaderboard only. */
  showDivision?: boolean;
  /** Render streak, L10, and run differential columns — used in division view. */
  showEnhancements?: boolean;
  /** Called when the user clicks the row. */
  onSelect: (team: Team) => void;
}

/** Converts 0.580 → ".580", 1.000 → "1.000", 0 → ".000" */
function formatPct(pct: number): string {
  const s = pct.toFixed(3);
  return s.startsWith('0.') ? s.slice(1) : s;
}

/** Shortens "American League East" → "AL East", "National League West" → "NL West" */
function shortDivision(name: string): string {
  return name.replace('American League', 'AL').replace('National League', 'NL');
}

/**
 * If the rankDisplay begins with "T" the rank cell renders two spans:
 *   <span class="tied-t">T</span><span>2</span>
 * so the T can be coloured red while the number stays in the default style.
 */
function RankCell({ rankDisplay }: { rankDisplay: string }) {
  if (rankDisplay.startsWith('T')) {
    return (
      <>
        <span className="tied-t">T</span>
        {rankDisplay.slice(1)}
      </>
    );
  }
  return <>{rankDisplay}</>;
}

/** Formats run differential: +12, -5, 0 */
function formatDiff(n: number): string {
  if (n > 0) return `+${n}`;
  return String(n);
}

export function TeamRow({
  team,
  rankDisplay,
  isTied = false,
  showDivision = false,
  showEnhancements = false,
  onSelect,
}: TeamRowProps) {
  const standing = team.getStanding();

  const wins   = standing?.getWins()    ?? '–';
  const losses = standing?.getLosses()  ?? '–';
  const pct    = standing ? formatPct(standing.getWinPct()) : '.–––';

  // Tied teams show an em-dash: their GB relative to the division leader is
  // identical (they ARE tied), so a number adds noise rather than information.
  const gb = isTied ? '—' : (standing?.getGamesBack() ?? '–');

  const handleClick = () => onSelect(team);

  return (
    <tr
      className={`team-row${isTied ? ' team-row--tied' : ''}`}
      onClick={handleClick}
      title={`View ${team.getDisplayName()}`}
    >
      <td className="col-rank">
        <RankCell rankDisplay={rankDisplay} />
      </td>

      <td className="col-team">
        <span className="team-abbr">{team.getAbbreviation()}</span>
        <span className="team-fullname">{team.getDisplayName()}</span>
      </td>

      {showDivision && (
        <td className="col-div">{shortDivision(team.getDivisionName())}</td>
      )}

      <td className="col-w">{wins}</td>
      <td className="col-l">{losses}</td>
      <td className="col-pct">{pct}</td>
      <td className="col-gb">{gb}</td>

      {showEnhancements && (
        <>
          <td className="col-strk">
            {standing ? (
              <span className={`streak-badge${standing.getStreak().startsWith('W') ? ' streak-badge--win' : standing.getStreak().startsWith('L') ? ' streak-badge--loss' : ''}`}>
                {standing.getStreak() || '—'}
              </span>
            ) : '—'}
          </td>
          <td className="col-l10">{standing ? standing.getLastTen() : '—'}</td>
          <td className="col-diff">
            {standing ? (
              <span className={standing.getRunDifferential() > 0 ? 'diff-pos' : standing.getRunDifferential() < 0 ? 'diff-neg' : ''}>
                {formatDiff(standing.getRunDifferential())}
              </span>
            ) : '—'}
          </td>
        </>
      )}
    </tr>
  );
}
