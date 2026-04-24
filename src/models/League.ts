import { Division } from './Division';
import { Team } from './Team';

/**
 * ENCAPSULATION: Holds an immutable snapshot of divisions at construction time.
 * Provides a flattened view of all teams across divisions without exposing the
 * internal division structure.
 */
export class League {
  private readonly _leagueId: number;
  private readonly _name: string;
  private readonly _divisions: Division[];

  constructor(leagueId: number, name: string, divisions: Division[]) {
    this._leagueId = leagueId;
    this._name = name;
    this._divisions = [...divisions];
  }

  getLeagueId(): number { return this._leagueId; }
  getName(): string { return this._name; }

  getDivisions(): Division[] {
    return [...this._divisions];
  }

  /** Flattens all teams across all divisions, preserving per-division rank order. */
  getAllTeams(): Team[] {
    return this._divisions.flatMap(d => d.getRankedTeams());
  }

  /**
   * Returns all teams sorted by win percentage (unified leaderboard view).
   * Teams without a standing are placed last.
   */
  getTeamsByWinPct(): Team[] {
    return this.getAllTeams().sort((a, b) => {
      const pa = a.getStanding()?.getWinPct() ?? -1;
      const pb = b.getStanding()?.getWinPct() ?? -1;
      return pb - pa;
    });
  }
}
