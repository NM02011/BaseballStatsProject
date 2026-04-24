import { StatLine } from '../core/types';
import { BasePlayerStats } from './BasePlayerStats';

/**
 * ENCAPSULATION: Raw stat strings from the MLB API (avg ".322") are parsed
 * once at construction time; callers only see typed numbers.
 * POLYMORPHISM: computeRankableValue and getHighlightedStats are called
 * identically by LeaderboardService regardless of stat type.
 */
export class BattingStats extends BasePlayerStats {
  private readonly _avg: number;
  private readonly _obp: number;
  private readonly _slg: number;
  private readonly _ops: number;
  private readonly _hits: number;
  private readonly _homeRuns: number;
  private readonly _rbi: number;
  private readonly _runs: number;
  private readonly _doubles: number;
  private readonly _triples: number;
  private readonly _stolenBases: number;
  private readonly _strikeOuts: number;
  private readonly _baseOnBalls: number;
  private readonly _atBats: number;

  constructor(rawPayload: Record<string, unknown>, season: number, playerId: number) {
    const s = rawPayload as Record<string, unknown>;
    super(rawPayload, season, playerId, BattingStats.parseIntStat(s['gamesPlayed']));

    this._avg = BattingStats.parseAvg(s['avg']);
    this._obp = BattingStats.parseAvg(s['obp']);
    this._slg = BattingStats.parseAvg(s['slg']);
    this._ops = BattingStats.parseAvg(s['ops']);
    this._hits = BattingStats.parseIntStat(s['hits']);
    this._homeRuns = BattingStats.parseIntStat(s['homeRuns']);
    this._rbi = BattingStats.parseIntStat(s['rbi']);
    this._runs = BattingStats.parseIntStat(s['runs']);
    this._doubles = BattingStats.parseIntStat(s['doubles']);
    this._triples = BattingStats.parseIntStat(s['triples']);
    this._stolenBases = BattingStats.parseIntStat(s['stolenBases']);
    this._strikeOuts = BattingStats.parseIntStat(s['strikeOuts']);
    this._baseOnBalls = BattingStats.parseIntStat(s['baseOnBalls']);
    this._atBats = BattingStats.parseIntStat(s['atBats']);
  }

  getStatType(): 'batting' { return 'batting'; }

  getAverage(): number { return this._avg; }
  getOnBasePct(): number { return this._obp; }
  getSlugging(): number { return this._slg; }
  getOPS(): number { return this._ops; }
  getHits(): number { return this._hits; }
  getHomeRuns(): number { return this._homeRuns; }
  getRBI(): number { return this._rbi; }
  getRuns(): number { return this._runs; }
  getDoubles(): number { return this._doubles; }
  getTriples(): number { return this._triples; }
  getStolenBases(): number { return this._stolenBases; }
  getStrikeOuts(): number { return this._strikeOuts; }
  getWalks(): number { return this._baseOnBalls; }
  getAtBats(): number { return this._atBats; }

  computeRankableValue(statKey: string): number {
    const map: Record<string, number> = {
      avg: this._avg,
      obp: this._obp,
      slg: this._slg,
      ops: this._ops,
      hits: this._hits,
      homeRuns: this._homeRuns,
      rbi: this._rbi,
      runs: this._runs,
      stolenBases: this._stolenBases,
      strikeOuts: this._strikeOuts,
      baseOnBalls: this._baseOnBalls,
      atBats: this._atBats,
      gamesPlayed: this.getGamesPlayed(),
    };
    return map[statKey] ?? 0;
  }

  getHighlightedStats(): StatLine[] {
    return [
      { label: 'AVG', key: 'avg', value: this._avg.toFixed(3) },
      { label: 'HR',  key: 'homeRuns', value: this._homeRuns },
      { label: 'RBI', key: 'rbi', value: this._rbi },
      { label: 'OPS', key: 'ops', value: this._ops.toFixed(3) },
    ];
  }

  // ── helpers ────────────────────────────────────────────────────────────────

  /** Parses MLB API average strings like ".322" or "1.159" to a number. */
  private static parseAvg(raw: unknown): number {
    const n = parseFloat(String(raw ?? '0'));
    return isNaN(n) ? 0 : n;
  }

  private static parseIntStat(raw: unknown): number {
    const n = parseInt(String(raw ?? '0'), 10);
    return isNaN(n) ? 0 : n;
  }
}
