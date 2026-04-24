import { Team } from './Team';

/**
 * ENCAPSULATION: The teams array is stored privately and always returned as a
 *   copy so callers cannot mutate the Division's internal ranking order.
 * Exposes standing-aware helpers (getLeader, getGamesBack) that delegate to
 *   each Team's encapsulated TeamStanding.
 */
export class Division {
  private readonly _divisionId: number;
  private readonly _name: string;
  private readonly _leagueId: number;
  private readonly _leagueName: string;
  private readonly _teams: Team[];

  constructor(
    divisionId: number,
    name: string,
    leagueId: number,
    leagueName: string,
    teams: Team[],
  ) {
    this._divisionId = divisionId;
    this._name = name;
    this._leagueId = leagueId;
    this._leagueName = leagueName;
    // Sort by division rank (ascending) at construction time.
    this._teams = [...teams].sort((a, b) => {
      const ra = a.getStanding()?.getDivisionRank() ?? 99;
      const rb = b.getStanding()?.getDivisionRank() ?? 99;
      return ra - rb;
    });
  }

  getDivisionId(): number { return this._divisionId; }
  getName(): string { return this._name; }
  getLeagueId(): number { return this._leagueId; }
  getLeagueName(): string { return this._leagueName; }

  /** Teams sorted by division rank (1st place first). */
  getRankedTeams(): Team[] {
    return [...this._teams];
  }

  getLeader(): Team | null {
    return this._teams[0] ?? null;
  }

  /** Returns the standing's gamesBack string for the given team, or "-". */
  getGamesBack(team: Team): string {
    return team.getStanding()?.getGamesBack() ?? '-';
  }
}
