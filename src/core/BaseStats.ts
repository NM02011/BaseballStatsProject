import { StatLine } from './types';

/**
 * ABSTRACTION: Hides the raw MLB API payload behind a typed, computed interface.
 * ENCAPSULATION: rawPayload is private — subclasses access it via getRawPayload()
 *   so callers never touch untyped API JSON directly.
 * INHERITANCE: BasePlayerStats and TeamStanding both extend this.
 * POLYMORPHISM: LeaderboardService calls computeRankableValue on any BaseStats
 *   subclass without knowing whether it holds batting, pitching, or team stats.
 */
export abstract class BaseStats {
  private readonly _rawPayload: Record<string, unknown>;
  private readonly _season: number;
  private readonly _asOf: Date;

  constructor(rawPayload: Record<string, unknown>, season: number) {
    this._rawPayload = rawPayload;
    this._season = season;
    this._asOf = new Date();
  }

  getSeason(): number {
    return this._season;
  }

  getAsOf(): Date {
    return this._asOf;
  }

  // Subclasses may read the raw payload for hydration but cannot reassign it.
  protected getRawPayload(): Record<string, unknown> {
    return this._rawPayload;
  }

  // Returns the numeric value for a given stat key so LeaderboardService can
  // sort any stat type with the same call.  Higher = better by convention;
  // for inverted stats (ERA, WHIP) the caller passes ascending:true.
  abstract computeRankableValue(statKey: string): number;

  // The subset of stats surfaced in card and list views.
  abstract getHighlightedStats(): StatLine[];
}
