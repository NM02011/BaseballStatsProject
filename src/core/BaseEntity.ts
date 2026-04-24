import { EntitySummary } from './types';

/**
 * ABSTRACTION: Defines the identity contract for every domain object.
 * ENCAPSULATION: id, displayName, and lastUpdated are private; only typed
 *   getters are exposed so subclasses can never accidentally mutate identity.
 * INHERITANCE: Player and Team both extend this class.
 */
export abstract class BaseEntity {
  private readonly _id: number;
  private readonly _displayName: string;
  private _lastUpdated: Date;

  constructor(id: number, displayName: string) {
    this._id = id;
    this._displayName = displayName;
    this._lastUpdated = new Date();
  }

  getId(): number {
    return this._id;
  }

  getDisplayName(): string {
    return this._displayName;
  }

  getLastUpdated(): Date {
    return this._lastUpdated;
  }

  protected touchLastUpdated(): void {
    this._lastUpdated = new Date();
  }

  // POLYMORPHISM: every entity can produce a card-ready summary but the
  // shape of that summary differs — enforced by making this abstract.
  abstract toSummary(): EntitySummary;

  // Drives universal search without the SearchService knowing the concrete type.
  abstract getSearchTokens(): string[];
}
