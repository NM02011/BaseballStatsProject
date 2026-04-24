/**
 * Module-level singletons so the cache persists across React renders and
 * component unmounts.  All three classes use only native fetch and Map —
 * they are fully browser-compatible.
 */
import { ApiResponseCache } from '../data/ApiResponseCache';
import { MlbApiClient } from '../data/MlbApiClient';
import { PlayerRepository } from '../data/PlayerRepository';
import { TeamRepository } from '../data/TeamRepository';
import { ScheduleRepository } from '../data/ScheduleRepository';
import { SearchService } from '../services/SearchService';
import { AiInsightsService } from '../services/AiInsightsService';

const client = new MlbApiClient();
const cache  = new ApiResponseCache();

export const teamRepository    = new TeamRepository(client, cache);
export const playerRepository  = new PlayerRepository(client, cache);
export const scheduleRepository = new ScheduleRepository(client, cache);
export const searchService     = new SearchService();
export const aiInsightsService = new AiInsightsService();
