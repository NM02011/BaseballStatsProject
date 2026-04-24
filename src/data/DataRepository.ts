import { BaseEntity } from '../core/BaseEntity';
import { QueryParams } from '../core/types';
import { ApiResponseCache } from './ApiResponseCache';
import { MlbApiClient } from './MlbApiClient';

/**
 * ABSTRACTION: Defines the fetch + cache contract for any entity type T.
 * INHERITANCE: PlayerRepository and TeamRepository extend this, overriding only
 *   the entity-specific hydration and fetch logic.
 * ENCAPSULATION: The client and cache are protected (visible to subclasses)
 *   but not public — callers only ever see the typed fetch methods.
 */
export abstract class DataRepository<T extends BaseEntity> {
  constructor(
    protected readonly client: MlbApiClient,
    protected readonly cache: ApiResponseCache,
  ) {}

  abstract fetchById(id: number): Promise<T>;
  abstract fetchMany(params?: QueryParams): Promise<T[]>;

  protected abstract hydrateFromPayload(payload: unknown): T;

  /**
   * Checks the cache before calling fetcher(); stores the result on a miss.
   * All repository methods should route through this to avoid hammering the
   * free MLB Stats API.
   */
  protected async getCachedOrFetch<R>(
    cacheKey: string,
    ttlMs: number,
    fetcher: () => Promise<R>,
  ): Promise<R> {
    const cached = this.cache.get(cacheKey);
    if (cached !== null) return cached as R;

    const data = await fetcher();
    this.cache.set(cacheKey, data, ttlMs);
    return data;
  }
}
