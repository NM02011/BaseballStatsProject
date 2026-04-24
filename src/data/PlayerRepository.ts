import { QueryParams } from '../core/types';
import { Player } from '../models/Player';
import { BattingStats } from '../stats/BattingStats';
import { PitchingStats } from '../stats/PitchingStats';
import { ApiResponseCache } from './ApiResponseCache';
import { DataRepository } from './DataRepository';
import { MlbApiClient } from './MlbApiClient';

// TTLs for each endpoint category (milliseconds).
const TTL_PLAYER_INFO = 60 * 60 * 1000;      // 1 hour  — identity rarely changes
const TTL_PLAYER_STATS = 5 * 60 * 1000;       // 5 min   — stats update daily
const TTL_ROSTER = 30 * 60 * 1000;            // 30 min  — roster moves are infrequent
const TTL_LEADERS = 5 * 60 * 1000;            // 5 min

const DEFAULT_SEASON = 2026;

export class PlayerRepository extends DataRepository<Player> {
  constructor(client: MlbApiClient, cache: ApiResponseCache) {
    super(client, cache);
  }

  // ── DataRepository contract ────────────────────────────────────────────────

  /**
   * Fetches full player identity + season stats.
   * Makes two API calls (person info, then stats) and merges them into one Player.
   */
  async fetchById(playerId: number): Promise<Player> {
    return this.getCachedOrFetch(
      `player:${playerId}:${DEFAULT_SEASON}`,
      TTL_PLAYER_STATS,
      () => this.fetchPlayerWithStats(playerId),
    );
  }

  /** Fetches the active roster for a team. Returns Players without stats. */
  async fetchMany(params?: QueryParams): Promise<Player[]> {
    const teamId = params?.['teamId'];
    if (typeof teamId !== 'number') {
      throw new Error('PlayerRepository.fetchMany requires a numeric teamId param');
    }
    return this.fetchRosterForTeam(teamId);
  }

  // Subclasses of DataRepository<Player> must implement this even though our
  // two-step fetch (person + stats) doesn't use it directly.  It handles the
  // single-payload case (e.g. roster entries that already have person info).
  protected hydrateFromPayload(payload: unknown): Player {
    return PlayerRepository.hydratePerson(payload as Record<string, unknown>);
  }

  // ── public helpers ─────────────────────────────────────────────────────────

  async fetchRosterForTeam(teamId: number): Promise<Player[]> {
    return this.getCachedOrFetch(
      `roster:${teamId}:${DEFAULT_SEASON}`,
      TTL_ROSTER,
      async () => {
        const raw = await this.client.get('/teams/' + teamId + '/roster', {
          season: String(DEFAULT_SEASON),
        });
        const roster = ((raw as Record<string, unknown>)['roster'] ?? []) as unknown[];
        return roster.map(entry => {
          const e = entry as Record<string, unknown>;
          const person = (e['person'] ?? {}) as Record<string, unknown>;
          const pos = (e['position'] ?? {}) as Record<string, unknown>;
          return new Player({
            id: parseInt(String(person['id'] ?? '0'), 10),
            displayName: String(person['fullName'] ?? ''),
            firstName: '',   // roster endpoint only gives fullName
            lastName: '',
            jerseyNumber: String(e['jerseyNumber'] ?? ''),
            position: String(pos['name'] ?? ''),
            positionType: String(pos['type'] ?? ''),
            teamId,
          });
        });
      },
    );
  }

  /**
   * Returns the top-N players for a given stat category.
   * statKey must match an MLB API leaderCategory value (e.g. "homeRuns", "era").
   */
  async fetchStatLeaders(statKey: string, limit: number = 10): Promise<Player[]> {
    return this.getCachedOrFetch(
      `leaders:${statKey}:${DEFAULT_SEASON}:${limit}`,
      TTL_LEADERS,
      async () => {
        const raw = await this.client.get('/stats/leaders', {
          leaderCategories: statKey,
          season: String(DEFAULT_SEASON),
          sportId: '1',
          limit: String(limit),
        });
        const leagueLeaders = ((raw as Record<string, unknown>)['leagueLeaders'] ?? []) as unknown[];
        if (!leagueLeaders.length) return [];

        const leaders = ((leagueLeaders[0] as Record<string, unknown>)['leaders'] ?? []) as unknown[];
        return leaders.map(entry => {
          const e = entry as Record<string, unknown>;
          const person = (e['person'] ?? {}) as Record<string, unknown>;
          const team = (e['team'] ?? {}) as Record<string, unknown>;
          return new Player({
            id: parseInt(String(person['id'] ?? '0'), 10),
            displayName: String(person['fullName'] ?? ''),
            firstName: '',
            lastName: '',
            jerseyNumber: '',
            position: '',
            positionType: '',
            teamId: parseInt(String(team['id'] ?? '0'), 10),
          });
        });
      },
    );
  }

  /**
   * Like fetchStatLeaders but preserves the stat value and rank — used for AI
   * context building and watchlist cross-reference.
   */
  async fetchRawLeaders(
    statKey: string,
    limit: number = 5,
  ): Promise<{ id: number; name: string; team: string; value: string }[]> {
    return this.getCachedOrFetch(
      `raw-leaders:${statKey}:${DEFAULT_SEASON}:${limit}`,
      TTL_LEADERS,
      async () => {
        const raw = await this.client.get('/stats/leaders', {
          leaderCategories: statKey,
          season: String(DEFAULT_SEASON),
          sportId: '1',
          limit: String(limit),
        });
        const leagueLeaders = ((raw as Record<string, unknown>)['leagueLeaders'] ?? []) as unknown[];
        if (!leagueLeaders.length) return [];

        const leaders = ((leagueLeaders[0] as Record<string, unknown>)['leaders'] ?? []) as unknown[];
        return leaders.map(entry => {
          const e      = entry as Record<string, unknown>;
          const person = (e['person'] ?? {}) as Record<string, unknown>;
          const team   = (e['team']   ?? {}) as Record<string, unknown>;
          return {
            id:    parseInt(String(person['id'] ?? '0'), 10),
            name:  String(person['fullName'] ?? ''),
            team:  String(team['name'] ?? ''),
            value: String(e['value'] ?? ''),
          };
        });
      },
    );
  }

  // ── private helpers ────────────────────────────────────────────────────────

  private async fetchPlayerWithStats(playerId: number): Promise<Player> {
    // Step 1: fetch identity.
    const personRaw = await this.getCachedOrFetch(
      `person:${playerId}`,
      TTL_PLAYER_INFO,
      () => this.client.get(`/people/${playerId}`),
    );

    const people = ((personRaw as Record<string, unknown>)['people'] ?? []) as unknown[];
    if (!people.length) throw new Error(`Player ${playerId} not found`);

    const person = people[0] as Record<string, unknown>;
    const player = PlayerRepository.hydratePerson(person);
    const isPitcher = player.getPositionType() === 'Pitcher';

    // Step 2: fetch season stats for the correct group.
    const group = isPitcher ? 'pitching' : 'hitting';
    const statsRaw = await this.client.get(`/people/${playerId}/stats`, {
      stats: 'season',
      group,
      season: String(DEFAULT_SEASON),
    });

    const statGroups = ((statsRaw as Record<string, unknown>)['stats'] ?? []) as unknown[];
    const splits = statGroups.length
      ? (((statGroups[0] as Record<string, unknown>)['splits'] ?? []) as unknown[])
      : [];

    if (!splits.length) {
      // Player has no stats for this season — return with null stats.
      return player;
    }

    const statPayload = ((splits[0] as Record<string, unknown>)['stat'] ?? {}) as Record<string, unknown>;
    const stats = isPitcher
      ? new PitchingStats(statPayload, DEFAULT_SEASON, playerId)
      : new BattingStats(statPayload, DEFAULT_SEASON, playerId);

    return new Player(
      {
        id: player.getId(),
        displayName: player.getDisplayName(),
        firstName: player.getFirstName(),
        lastName: player.getLastName(),
        jerseyNumber: player.getJerseyNumber(),
        position: player.getPosition(),
        positionType: player.getPositionType(),
        teamId: player.getTeamId(),
      },
      stats,
    );
  }

  private static hydratePerson(person: Record<string, unknown>): Player {
    const pos = (person['primaryPosition'] ?? {}) as Record<string, unknown>;
    const currentTeam = (person['currentTeam'] ?? {}) as Record<string, unknown>;

    return new Player({
      id: parseInt(String(person['id'] ?? '0'), 10),
      displayName: String(person['fullName'] ?? ''),
      firstName: String(person['firstName'] ?? ''),
      lastName: String(person['lastName'] ?? ''),
      jerseyNumber: String(person['primaryNumber'] ?? ''),
      position: String(pos['name'] ?? ''),
      positionType: String(pos['type'] ?? ''),
      teamId: parseInt(String(currentTeam['id'] ?? '0'), 10),
    });
  }
}
