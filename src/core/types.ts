// Shared value-object types used across all layers.

export interface EntitySummary {
  id: number;
  displayName: string;
  category: 'player' | 'team';
  metadata: Record<string, string | number>;
}

export interface StatLine {
  label: string;
  key: string;
  value: string | number;
}

export interface MilestoneThreshold {
  statKey: string;
  targetValue: number;
  description: string;
}

export interface MilestoneEvent {
  entityId: number;
  entityName: string;
  entityCategory: 'player' | 'team';
  statKey: string;
  previousValue: number;
  newValue: number;
  threshold: number;
  description: string;
  detectedAt: Date;
}

export interface QueryParams {
  [key: string]: string | number | boolean | undefined;
}

export interface CacheEntry {
  data: unknown;
  expiresAt: number;
}

// Param bags used by domain model constructors to avoid long positional arg lists.

export interface PlayerParams {
  id: number;
  displayName: string;
  firstName: string;
  lastName: string;
  jerseyNumber: string;
  position: string;
  positionType: string;
  teamId: number;
}

export interface TeamParams {
  id: number;
  displayName: string;
  abbreviation: string;
  divisionId: number;
  divisionName: string;
  leagueId: number;
  leagueName: string;
}
