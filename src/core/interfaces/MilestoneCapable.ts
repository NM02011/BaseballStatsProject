import { MilestoneThreshold } from '../types';

/**
 * POLYMORPHISM: MilestoneDetector diffs snapshots for any MilestoneCapable
 * entity — players and teams alike — using only this interface.
 */
export interface MilestoneCapable {
  /** Flat map of current tracked stat values, used for snapshot diffing. */
  getTrackedStats(): Record<string, number>;

  /** Thresholds this entity is tracked against (career HR, season wins, etc.). */
  getMilestoneThresholds(): MilestoneThreshold[];
}
