import { StatLine } from '../core/types';
import { BaseStats } from '../core/BaseStats';

/**
 * ENCAPSULATION: The raw standings record (pct as string ".580", gamesBack as
 * "-") is parsed once; callers get typed number/string values.
 * POLYMORPHISM: StandingsService can sort TeamStanding objects using the same
 * computeRankableValue interface as batting/pitching stats.
 */
export class TeamStanding extends BaseStats {
  private readonly _teamId: number;
  private readonly _teamName: string;
  private readonly _wins: number;
  private readonly _losses: number;
  private readonly _winPct: number;
  private readonly _gamesBack: string;
  private readonly _divisionRank: number;
  private readonly _wildCardRank: number;
  private readonly _leagueRank: number;
  private readonly _streak: string;
  private readonly _lastTenWins: number;
  private readonly _lastTenLosses: number;
  private readonly _runDifferential: number;
  private readonly _wildCardGamesBack: string;

  constructor(rawPayload: Record<string, unknown>, season: number) {
    super(rawPayload, season);
    const s = rawPayload as Record<string, unknown>;
    const team = (s['team'] ?? {}) as Record<string, unknown>;

    this._teamId = parseInt(String(team['id'] ?? '0'), 10);
    this._teamName = String(team['name'] ?? '');
    this._wins = parseInt(String(s['wins'] ?? '0'), 10);
    this._losses = parseInt(String(s['losses'] ?? '0'), 10);
    this._winPct = parseFloat(String(s['winningPercentage'] ?? s['pct'] ?? '0')) || 0;
    this._gamesBack = String(s['gamesBack'] ?? '-');
    this._divisionRank = parseInt(String(s['divisionRank'] ?? '0'), 10);
    this._wildCardRank = parseInt(String(s['wildCardRank'] ?? '0'), 10);
    this._leagueRank = parseInt(String(s['leagueRank'] ?? '0'), 10);
    this._wildCardGamesBack = String(s['wildCardGamesBack'] ?? '-');

    const streakObj = (s['streak'] ?? {}) as Record<string, unknown>;
    this._streak = String(streakObj['streakCode'] ?? '');

    const recordsObj = (s['records'] ?? {}) as Record<string, unknown>;
    const splitRecords = (recordsObj['splitRecords'] ?? []) as unknown[];
    const lastTenEntry = splitRecords.find(
      (r): r is Record<string, unknown> =>
        typeof r === 'object' && r !== null && (r as Record<string, unknown>)['type'] === 'lastTen',
    ) as Record<string, unknown> | undefined;
    this._lastTenWins = parseInt(String(lastTenEntry?.['wins'] ?? '0'), 10);
    this._lastTenLosses = parseInt(String(lastTenEntry?.['losses'] ?? '0'), 10);
    this._runDifferential = parseInt(String(s['runDifferential'] ?? '0'), 10);
  }

  getTeamId(): number { return this._teamId; }
  getTeamName(): string { return this._teamName; }
  getWins(): number { return this._wins; }
  getLosses(): number { return this._losses; }
  getWinPct(): number { return this._winPct; }
  getRecord(): string { return `${this._wins}-${this._losses}`; }
  getGamesBack(): string { return this._gamesBack; }
  getDivisionRank(): number { return this._divisionRank; }
  getWildCardRank(): number { return this._wildCardRank; }
  getLeagueRank(): number { return this._leagueRank; }
  getWildCardGamesBack(): string { return this._wildCardGamesBack; }
  getStreak(): string { return this._streak; }
  getLastTen(): string { return `${this._lastTenWins}-${this._lastTenLosses}`; }
  getRunDifferential(): number { return this._runDifferential; }

  computeRankableValue(statKey: string): number {
    const map: Record<string, number> = {
      wins: this._wins,
      losses: this._losses,
      winPct: this._winPct,
      divisionRank: this._divisionRank,
      leagueRank: this._leagueRank,
    };
    return map[statKey] ?? 0;
  }

  getHighlightedStats(): StatLine[] {
    return [
      { label: 'W',   key: 'wins',        value: this._wins },
      { label: 'L',   key: 'losses',      value: this._losses },
      { label: 'PCT', key: 'winPct',      value: this._winPct.toFixed(3) },
      { label: 'GB',  key: 'gamesBack',   value: this._gamesBack },
    ];
  }
}
