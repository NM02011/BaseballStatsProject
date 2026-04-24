/**
 * POLYMORPHISM: WatchlistService stores and renders Watchable[] without knowing
 * whether each item is a Player or Team.
 */
export interface Watchable {
  /** Stable, unique key used for persistence (e.g. "player:592450"). */
  getWatchKey(): string;
  getWatchLabel(): string;
  getWatchCategory(): 'player' | 'team';
}
