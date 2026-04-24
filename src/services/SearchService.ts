import { Team } from '../models/Team';
import { Player } from '../models/Player';

export interface SearchResults {
  teams: Team[];
  players: Player[];
}

/**
 * POLYMORPHISM: operates on the shared Searchable interface — no instanceof checks.
 * Both Team and Player implement scoreAgainstQuery so this class never branches
 * on the concrete type when ranking results.
 * ABSTRACTION: callers pass pre-loaded arrays; this class owns only the ranking
 * logic, not data fetching or caching.
 */
export class SearchService {
  private static readonly MAX_TEAMS   = 6;
  private static readonly MAX_PLAYERS = 12;
  private static readonly MIN_LENGTH  = 2;

  search(query: string, allTeams: Team[], allPlayers: Player[]): SearchResults {
    const q = query.trim();
    if (q.length < SearchService.MIN_LENGTH) {
      return { teams: [], players: [] };
    }
    return {
      teams:   this.rank(allTeams,   q, SearchService.MAX_TEAMS),
      players: this.rank(allPlayers, q, SearchService.MAX_PLAYERS),
    };
  }

  private rank<T extends Team | Player>(items: T[], query: string, limit: number): T[] {
    return items
      .map(item => ({ item, score: item.scoreAgainstQuery(query) }))
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(({ item }) => item);
  }
}
