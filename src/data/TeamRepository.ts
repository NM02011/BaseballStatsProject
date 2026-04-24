import { QueryParams } from '../core/types';
import { Division } from '../models/Division';
import { League } from '../models/League';
import { Team } from '../models/Team';
import { TeamStanding } from '../stats/TeamStanding';
import { ApiResponseCache } from './ApiResponseCache';
import { DataRepository } from './DataRepository';
import { MlbApiClient } from './MlbApiClient';

const TTL_TEAMS = 60 * 60 * 1000;       // 1 hour — team identity is stable
const TTL_STANDINGS = 5 * 60 * 1000;    // 5 min  — standings update daily

const DEFAULT_SEASON = 2026;

// MLB league IDs.
const AL_ID = 103;
const NL_ID = 104;

export class TeamRepository extends DataRepository<Team> {
  constructor(client: MlbApiClient, cache: ApiResponseCache) {
    super(client, cache);
  }

  // ── DataRepository contract ────────────────────────────────────────────────

  async fetchById(teamId: number): Promise<Team> {
    return this.getCachedOrFetch(
      `team:${teamId}`,
      TTL_TEAMS,
      async () => {
        const raw = await this.client.get(`/teams/${teamId}`);
        const teams = ((raw as Record<string, unknown>)['teams'] ?? []) as unknown[];
        if (!teams.length) throw new Error(`Team ${teamId} not found`);
        return this.hydrateFromPayload(teams[0]);
      },
    );
  }

  async fetchMany(params?: QueryParams): Promise<Team[]> {
    return this.fetchAllTeams();
  }

  protected hydrateFromPayload(payload: unknown): Team {
    return TeamRepository.hydrateTeam(payload as Record<string, unknown>);
  }

  // ── public helpers ─────────────────────────────────────────────────────────

  /** Returns all 30 MLB teams with full identity info (no standings). */
  async fetchAllTeams(): Promise<Team[]> {
    return this.getCachedOrFetch(
      `teams:all`,
      TTL_TEAMS,
      async () => {
        const raw = await this.client.get('/teams', {
          sportId: '1',
          season: String(DEFAULT_SEASON),
        });
        const teams = ((raw as Record<string, unknown>)['teams'] ?? []) as unknown[];
        return teams.map(t => this.hydrateFromPayload(t));
      },
    );
  }

  /**
   * Returns Division objects for the given leagues (defaults to both AL + NL).
   * Each Division contains Team objects with their TeamStanding attached.
   * Merges two API calls so Teams have full identity (abbreviation, etc.)
   * plus live standings.
   */
  async fetchStandings(leagueIds: number[] = [AL_ID, NL_ID]): Promise<Division[]> {
    const cacheKey = `standings:${leagueIds.join(',')}:${DEFAULT_SEASON}`;
    return this.getCachedOrFetch(cacheKey, TTL_STANDINGS, async () => {
      // Build lookup maps from the teams endpoint, which returns full division
      // and league names.  The standings endpoint only returns {id, link} for
      // those objects — no name field — so we resolve names from here instead.
      const allTeams = await this.fetchAllTeams();
      const teamMap = new Map<number, Team>(allTeams.map(t => [t.getId(), t]));

      const divisionMeta = new Map<number, { name: string; leagueId: number; leagueName: string }>();
      for (const team of allTeams) {
        if (!divisionMeta.has(team.getDivisionId())) {
          divisionMeta.set(team.getDivisionId(), {
            name: team.getDivisionName(),
            leagueId: team.getLeagueId(),
            leagueName: team.getLeagueName(),
          });
        }
      }

      const raw = await this.client.get('/standings', {
        leagueId: leagueIds.join(','),
        season: String(DEFAULT_SEASON),
      });

      const records = ((raw as Record<string, unknown>)['records'] ?? []) as unknown[];

      return records.map(record => {
        const r = record as Record<string, unknown>;
        const divisionInfo = (r['division'] ?? {}) as Record<string, unknown>;
        const leagueInfo = (r['league'] ?? {}) as Record<string, unknown>;
        const teamRecords = (r['teamRecords'] ?? []) as unknown[];

        const divisionId = parseInt(String(divisionInfo['id'] ?? '0'), 10);
        const meta = divisionMeta.get(divisionId);

        // Fall back to the standings payload values if no team matched the division.
        const divisionName = meta?.name ?? String(divisionInfo['name'] ?? '');
        const leagueId = meta?.leagueId ?? parseInt(String(leagueInfo['id'] ?? '0'), 10);
        const leagueName = meta?.leagueName ?? String(leagueInfo['name'] ?? '');

        const teamsInDivision = teamRecords.map(tr => {
          const trRaw = tr as Record<string, unknown>;
          const teamInfo = (trRaw['team'] ?? {}) as Record<string, unknown>;
          const teamId = parseInt(String(teamInfo['id'] ?? '0'), 10);

          const standing = new TeamStanding(trRaw, DEFAULT_SEASON);

          // Prefer the full team from the teams endpoint; fall back to a minimal
          // Team built from the standings data if the team wasn't found.
          const existingTeam = teamMap.get(teamId);
          if (existingTeam) {
            return new Team(
              {
                id: existingTeam.getId(),
                displayName: existingTeam.getDisplayName(),
                abbreviation: existingTeam.getAbbreviation(),
                divisionId: existingTeam.getDivisionId(),
                divisionName: existingTeam.getDivisionName(),
                leagueId: existingTeam.getLeagueId(),
                leagueName: existingTeam.getLeagueName(),
              },
              standing,
            );
          }

          // Fallback: build from standings data alone.
          return new Team(
            {
              id: teamId,
              displayName: String(teamInfo['name'] ?? ''),
              abbreviation: '',
              divisionId,
              divisionName,
              leagueId,
              leagueName,
            },
            standing,
          );
        });

        return new Division(divisionId, divisionName, leagueId, leagueName, teamsInDivision);
      });
    });
  }

  /**
   * Groups the fetched divisions into League objects (AL and NL).
   */
  async fetchLeagues(): Promise<League[]> {
    const divisions = await this.fetchStandings();
    const leagueMap = new Map<number, { name: string; divisions: Division[] }>();

    for (const div of divisions) {
      const entry = leagueMap.get(div.getLeagueId()) ?? {
        name: div.getLeagueName(),
        divisions: [],
      };
      entry.divisions.push(div);
      leagueMap.set(div.getLeagueId(), entry);
    }

    return Array.from(leagueMap.entries()).map(
      ([id, { name, divisions: divs }]) => new League(id, name, divs),
    );
  }

  // ── private helpers ────────────────────────────────────────────────────────

  private static hydrateTeam(t: Record<string, unknown>): Team {
    const division = (t['division'] ?? {}) as Record<string, unknown>;
    const league = (t['league'] ?? {}) as Record<string, unknown>;

    return new Team({
      id: parseInt(String(t['id'] ?? '0'), 10),
      displayName: String(t['name'] ?? ''),
      abbreviation: String(t['abbreviation'] ?? ''),
      divisionId: parseInt(String(division['id'] ?? '0'), 10),
      divisionName: String(division['name'] ?? ''),
      leagueId: parseInt(String(league['id'] ?? '0'), 10),
      leagueName: String(league['name'] ?? ''),
    });
  }
}
