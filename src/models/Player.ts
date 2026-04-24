import { BaseEntity } from '../core/BaseEntity';
import { EntitySummary, MilestoneThreshold, PlayerParams } from '../core/types';
import { Searchable } from '../core/interfaces/Searchable';
import { Watchable } from '../core/interfaces/Watchable';
import { MilestoneCapable } from '../core/interfaces/MilestoneCapable';
import { BattingStats } from '../stats/BattingStats';
import { PitchingStats } from '../stats/PitchingStats';
import { BasePlayerStats } from '../stats/BasePlayerStats';

/**
 * INHERITANCE: Extends BaseEntity for shared identity behaviour.
 * POLYMORPHISM: Implements Searchable, Watchable, and MilestoneCapable so the
 *   same Player object participates uniformly in search, watchlist, and milestone
 *   detection without any of those services knowing the concrete type.
 * ENCAPSULATION: All raw fields are private; stats are exposed only through
 *   typed accessors that prevent callers from depending on the API payload shape.
 */
export class Player extends BaseEntity implements Searchable, Watchable, MilestoneCapable {
  private readonly _firstName: string;
  private readonly _lastName: string;
  private readonly _jerseyNumber: string;
  private readonly _position: string;
  private readonly _positionType: string;
  private readonly _teamId: number;
  private _stats: BattingStats | PitchingStats | null;

  constructor(params: PlayerParams, stats: BattingStats | PitchingStats | null = null) {
    super(params.id, params.displayName);
    this._firstName = params.firstName;
    this._lastName = params.lastName;
    this._jerseyNumber = params.jerseyNumber;
    this._position = params.position;
    this._positionType = params.positionType;
    this._teamId = params.teamId;
    this._stats = stats;
  }

  // ── identity accessors ─────────────────────────────────────────────────────

  getFirstName(): string { return this._firstName; }
  getLastName(): string { return this._lastName; }
  getJerseyNumber(): string { return this._jerseyNumber; }
  getPosition(): string { return this._position; }
  getPositionType(): string { return this._positionType; }
  getTeamId(): number { return this._teamId; }
  isPitcher(): boolean { return this._positionType === 'Pitcher'; }

  // ── stats accessors ────────────────────────────────────────────────────────

  getStats(): BasePlayerStats | null { return this._stats; }

  getBattingStats(): BattingStats | null {
    return this._stats instanceof BattingStats ? this._stats : null;
  }

  getPitchingStats(): PitchingStats | null {
    return this._stats instanceof PitchingStats ? this._stats : null;
  }

  // ── BaseEntity ─────────────────────────────────────────────────────────────

  toSummary(): EntitySummary {
    return {
      id: this.getId(),
      displayName: this.getDisplayName(),
      category: 'player',
      metadata: {
        position: this._position,
        teamId: this._teamId,
        jerseyNumber: this._jerseyNumber,
      },
    };
  }

  getSearchTokens(): string[] {
    return [
      this._firstName,
      this._lastName,
      this.getDisplayName(),
      `#${this._jerseyNumber}`,
    ].filter(Boolean);
  }

  // ── Searchable ─────────────────────────────────────────────────────────────

  getSearchCategory(): 'player' { return 'player'; }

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

  getWatchKey(): string { return `player:${this.getId()}`; }
  getWatchLabel(): string { return this.getDisplayName(); }
  getWatchCategory(): 'player' { return 'player'; }

  // ── MilestoneCapable ───────────────────────────────────────────────────────

  getTrackedStats(): Record<string, number> {
    if (!this._stats) return {};
    const out: Record<string, number> = { gamesPlayed: this._stats.getGamesPlayed() };
    if (this._stats instanceof BattingStats) {
      out['homeRuns'] = this._stats.getHomeRuns();
      out['hits'] = this._stats.getHits();
      out['avg'] = this._stats.getAverage();
      out['rbi'] = this._stats.getRBI();
    } else if (this._stats instanceof PitchingStats) {
      out['strikeOuts'] = this._stats.getStrikeOuts();
      out['wins'] = this._stats.getWins();
      out['era'] = this._stats.getERA();
    }
    return out;
  }

  getMilestoneThresholds(): MilestoneThreshold[] {
    if (this.isPitcher()) {
      return [
        { statKey: 'strikeOuts', targetValue: 200, description: '200 K season' },
        { statKey: 'strikeOuts', targetValue: 300, description: '300 K season' },
        { statKey: 'wins', targetValue: 20, description: '20-win season' },
      ];
    }
    return [
      { statKey: 'homeRuns', targetValue: 30, description: '30 HR season' },
      { statKey: 'homeRuns', targetValue: 40, description: '40 HR season' },
      { statKey: 'homeRuns', targetValue: 50, description: '50 HR season' },
      { statKey: 'hits', targetValue: 200, description: '200-hit season' },
      { statKey: 'rbi', targetValue: 100, description: '100-RBI season' },
    ];
  }
}
