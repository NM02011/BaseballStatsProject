import { BaseStats } from '../core/BaseStats';

/**
 * INHERITANCE: Adds the player-specific contract (gamesPlayed, statType) on top
 * of BaseStats, without duplicating season/asOf/rankable logic.
 * BattingStats and PitchingStats both extend this.
 */
export abstract class BasePlayerStats extends BaseStats {
  private readonly _playerId: number;
  private readonly _gamesPlayed: number;

  constructor(
    rawPayload: Record<string, unknown>,
    season: number,
    playerId: number,
    gamesPlayed: number,
  ) {
    super(rawPayload, season);
    this._playerId = playerId;
    this._gamesPlayed = gamesPlayed;
  }

  getPlayerId(): number {
    return this._playerId;
  }

  getGamesPlayed(): number {
    return this._gamesPlayed;
  }

  abstract getStatType(): 'batting' | 'pitching';
}
