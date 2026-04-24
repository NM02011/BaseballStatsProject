import { StatLine } from '../core/types';
import { BasePlayerStats } from './BasePlayerStats';

/**
 * ENCAPSULATION: ERA/WHIP strings and the fractional innings-pitched format
 * ("182.1" = 182⅓ innings) are normalized at construction; callers see clean numbers.
 * POLYMORPHISM: same computeRankableValue / getHighlightedStats contract as BattingStats.
 */
export class PitchingStats extends BasePlayerStats {
  private readonly _era: number;
  private readonly _whip: number;
  private readonly _wins: number;
  private readonly _losses: number;
  private readonly _saves: number;
  private readonly _strikeOuts: number;
  private readonly _baseOnBalls: number;
  private readonly _hits: number;
  private readonly _homeRuns: number;
  private readonly _inningsPitchedRaw: string;
  private readonly _inningsPitched: number;

  constructor(rawPayload: Record<string, unknown>, season: number, playerId: number) {
    const s = rawPayload as Record<string, unknown>;
    super(rawPayload, season, playerId, PitchingStats.parseIntStat(s['gamesPlayed']));

    this._era = PitchingStats.parseFloat(s['era']);
    this._whip = PitchingStats.parseFloat(s['whip']);
    this._wins = PitchingStats.parseIntStat(s['wins']);
    this._losses = PitchingStats.parseIntStat(s['losses']);
    this._saves = PitchingStats.parseIntStat(s['saves']);
    this._strikeOuts = PitchingStats.parseIntStat(s['strikeOuts']);
    this._baseOnBalls = PitchingStats.parseIntStat(s['baseOnBalls']);
    this._hits = PitchingStats.parseIntStat(s['hits']);
    this._homeRuns = PitchingStats.parseIntStat(s['homeRuns']);
    this._inningsPitchedRaw = String(s['inningsPitched'] ?? '0.0');
    this._inningsPitched = PitchingStats.parseInnings(this._inningsPitchedRaw);
  }

  getStatType(): 'pitching' { return 'pitching'; }

  getERA(): number { return this._era; }
  getWHIP(): number { return this._whip; }
  getWins(): number { return this._wins; }
  getLosses(): number { return this._losses; }
  getSaves(): number { return this._saves; }
  getStrikeOuts(): number { return this._strikeOuts; }
  getWalks(): number { return this._baseOnBalls; }
  getHits(): number { return this._hits; }
  getHomeRunsAllowed(): number { return this._homeRuns; }
  getInningsPitched(): number { return this._inningsPitched; }
  getInningsPitchedDisplay(): string { return this._inningsPitchedRaw; }

  computeRankableValue(statKey: string): number {
    const map: Record<string, number> = {
      era: this._era,
      whip: this._whip,
      wins: this._wins,
      losses: this._losses,
      saves: this._saves,
      strikeOuts: this._strikeOuts,
      baseOnBalls: this._baseOnBalls,
      inningsPitched: this._inningsPitched,
      gamesPlayed: this.getGamesPlayed(),
    };
    return map[statKey] ?? 0;
  }

  getHighlightedStats(): StatLine[] {
    return [
      { label: 'ERA',  key: 'era',        value: this._era.toFixed(2) },
      { label: 'WHIP', key: 'whip',       value: this._whip.toFixed(2) },
      { label: 'K',    key: 'strikeOuts', value: this._strikeOuts },
      { label: 'W',    key: 'wins',       value: this._wins },
    ];
  }

  // ── helpers ────────────────────────────────────────────────────────────────

  private static parseFloat(raw: unknown): number {
    const n = parseFloat(String(raw ?? '0'));
    return isNaN(n) ? 0 : n;
  }

  private static parseIntStat(raw: unknown): number {
    const n = parseInt(String(raw ?? '0'), 10);
    return isNaN(n) ? 0 : n;
  }

  /**
   * MLB API returns innings as "182.1" where the decimal is thirds of an inning,
   * not tenths (i.e. .1 = 1/3, .2 = 2/3). Convert to a true decimal for ranking.
   */
  private static parseInnings(raw: string): number {
    const [whole, frac = '0'] = raw.split('.');
    return parseInt(whole, 10) + parseInt(frac, 10) / 3;
  }
}
