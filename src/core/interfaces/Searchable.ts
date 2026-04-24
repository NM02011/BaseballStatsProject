/**
 * POLYMORPHISM: SearchService operates on Searchable[] and never branches on
 * whether the element is a Player or Team — the interface handles the difference.
 */
export interface Searchable {
  getSearchTokens(): string[];
  getSearchCategory(): 'player' | 'team';
  scoreAgainstQuery(query: string): number;
}
