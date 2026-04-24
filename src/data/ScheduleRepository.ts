import { ApiResponseCache } from './ApiResponseCache';
import { MlbApiClient } from './MlbApiClient';

export interface GameTeam {
  id: number;
  name: string;
  abbreviation: string;
  record: string;
  score?: number;
}

export interface ScheduledGame {
  gamePk: number;
  gameDate: Date;
  /** Human-readable status: "Scheduled", "In Progress", "Final", etc. */
  status: string;
  /** Abstract code: P=preview/scheduled, I=in progress, F=final */
  statusCode: string;
  venueName: string;
  awayTeam: GameTeam;
  homeTeam: GameTeam;
}

export interface GameDay {
  date: string;   // YYYY-MM-DD
  games: ScheduledGame[];
}

const TTL_SCHEDULE = 5 * 60 * 1000; // 5 min

export class ScheduleRepository {
  constructor(
    private readonly client: MlbApiClient,
    private readonly cache: ApiResponseCache,
  ) {}

  async fetchSchedule(dates: string[]): Promise<GameDay[]> {
    const days = await Promise.all(dates.map(d => this.fetchDay(d)));
    return days.filter(d => d.games.length > 0);
  }

  private async fetchDay(date: string): Promise<GameDay> {
    const cacheKey = `schedule:${date}`;
    const cached = this.cache.get(cacheKey);
    if (cached !== null) return cached as GameDay;

    const raw = await this.client.get('/schedule', {
      sportId: '1',
      date,
      hydrate: 'team(record)',
    });

    const datesArr = ((raw as Record<string, unknown>)['dates'] ?? []) as unknown[];
    const dayData  = datesArr.length ? (datesArr[0] as Record<string, unknown>) : null;
    const rawGames = dayData ? ((dayData['games'] ?? []) as unknown[]) : [];

    const games: ScheduledGame[] = rawGames.map(g => {
      const game   = g as Record<string, unknown>;
      const teams  = (game['teams']  ?? {}) as Record<string, unknown>;
      const away   = (teams['away']  ?? {}) as Record<string, unknown>;
      const home   = (teams['home']  ?? {}) as Record<string, unknown>;
      const status = (game['status'] ?? {}) as Record<string, unknown>;
      const venue  = (game['venue']  ?? {}) as Record<string, unknown>;

      return {
        gamePk:     parseInt(String(game['gamePk'] ?? '0'), 10),
        gameDate:   new Date(String(game['gameDate'] ?? '')),
        status:     String(status['detailedState']    ?? 'Scheduled'),
        statusCode: String(status['abstractGameCode'] ?? 'P'),
        venueName:  String(venue['name'] ?? ''),
        awayTeam:   ScheduleRepository.parseTeam(away),
        homeTeam:   ScheduleRepository.parseTeam(home),
      };
    });

    games.sort((a, b) => a.gameDate.getTime() - b.gameDate.getTime());

    const result: GameDay = { date, games };
    this.cache.set(cacheKey, result, TTL_SCHEDULE);
    return result;
  }

  private static parseTeam(entry: Record<string, unknown>): GameTeam {
    const team   = (entry['team']         ?? {}) as Record<string, unknown>;
    const record = (entry['leagueRecord'] ?? {}) as Record<string, unknown>;
    const wins   = parseInt(String(record['wins']   ?? '0'), 10);
    const losses = parseInt(String(record['losses'] ?? '0'), 10);
    const scoreRaw = entry['score'];
    return {
      id:           parseInt(String(team['id'] ?? '0'), 10),
      name:         String(team['name']         ?? ''),
      abbreviation: String(team['abbreviation'] ?? ''),
      record:       `${wins}-${losses}`,
      score:        scoreRaw !== undefined && scoreRaw !== null ? parseInt(String(scoreRaw), 10) : undefined,
    };
  }
}
