import { BaseEntity } from '../core/BaseEntity';
import { EntitySummary, MilestoneThreshold, TeamParams } from '../core/types';
import { Searchable } from '../core/interfaces/Searchable';
import { Watchable } from '../core/interfaces/Watchable';
import { MilestoneCapable } from '../core/interfaces/MilestoneCapable';
import { TeamStanding } from '../stats/TeamStanding';

/**
 * INHERITANCE: Extends BaseEntity for shared identity behaviour.
 * POLYMORPHISM: Same Searchable, Watchable, MilestoneCapable contracts as Player,
 *   so all services treat them identically.
 * ENCAPSULATION: Private abbreviation, division/league IDs, and standing — only
 *   accessible through typed getters so callers cannot depend on field layout.
 */
export class Team extends BaseEntity implements Searchable, Watchable, MilestoneCapable {
  private readonly _abbreviation: string;
  private readonly _divisionId: number;
  private readonly _divisionName: string;
  private readonly _leagueId: number;
  private readonly _leagueName: string;
  private _standing: TeamStanding | null;

  constructor(params: TeamParams, standing: TeamStanding | null = null) {
    super(params.id, params.displayName);
    this._abbreviation = params.abbreviation;
    this._divisionId = params.divisionId;
    this._divisionName = params.divisionName;
    this._leagueId = params.leagueId;
    this._leagueName = params.leagueName;
    this._standing = standing;
  }

  // ── identity accessors ─────────────────────────────────────────────────────

  getAbbreviation(): string { return this._abbreviation; }
  getDivisionId(): number { return this._divisionId; }
  getDivisionName(): string { return this._divisionName; }
  getLeagueId(): number { return this._leagueId; }
  getLeagueName(): string { return this._leagueName; }

  // ── standing accessor ──────────────────────────────────────────────────────

  getStanding(): TeamStanding | null { return this._standing; }

  // ── BaseEntity ─────────────────────────────────────────────────────────────

  toSummary(): EntitySummary {
    return {
      id: this.getId(),
      displayName: this.getDisplayName(),
      category: 'team',
      metadata: {
        abbreviation: this._abbreviation,
        divisionId: this._divisionId,
        leagueId: this._leagueId,
        record: this._standing?.getRecord() ?? '–',
      },
    };
  }

  getSearchTokens(): string[] {
    return [
      this.getDisplayName(),
      this._abbreviation,
      this._divisionName,
      this._leagueName,
    ].filter(Boolean);
  }

  // ── Searchable ─────────────────────────────────────────────────────────────

  getSearchCategory(): 'team' { return 'team'; }

  scoreAgainstQuery(query: string): number {
    const q = query.toLowerCase().trim();
    if (!q) return 0;
    let score = 0;
    for (const token of this.getSearchTokens().map(t => t.toLowerCase())) {
      if (token === q) score += 10;
      else if (token.startsWith(q)) score += 5;
      else if (token.includes(q)) score += 2;
    }
    return score;
  }

  // ── Watchable ──────────────────────────────────────────────────────────────

  getWatchKey(): string { return `team:${this.getId()}`; }
  getWatchLabel(): string { return `${this.getDisplayName()} (${this._abbreviation})`; }
  getWatchCategory(): 'team' { return 'team'; }

  // ── MilestoneCapable ───────────────────────────────────────────────────────

  getTrackedStats(): Record<string, number> {
    if (!this._standing) return {};
    return {
      wins: this._standing.getWins(),
      losses: this._standing.getLosses(),
      winPct: this._standing.getWinPct(),
    };
  }

  getMilestoneThresholds(): MilestoneThreshold[] {
    return [
      { statKey: 'wins', targetValue: 90,  description: '90-win season pace' },
      { statKey: 'wins', targetValue: 100, description: '100-win season pace' },
    ];
  }
}
