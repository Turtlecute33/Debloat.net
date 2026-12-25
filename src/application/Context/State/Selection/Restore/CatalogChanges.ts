import type { CatalogChangesData, CatalogChangeSetData, DateData } from '@/application/collections/changes/';

/** The memory of script names and presets that the current collection no longer shows. */
export interface CatalogChanges {
  /** Changes before this day are not recorded. */
  readonly baselineDay: CalendarDay;
  /** Oldest first. */
  readonly changeSets: readonly CatalogChangeSet[];
}

export interface CatalogChangeSet {
  readonly day: CalendarDay;
  readonly added: readonly string[];
  /** New names by old names. */
  readonly renamed: ReadonlyMap<string, string>;
  /** Reasons by names. */
  readonly removed: ReadonlyMap<string, string>;
  readonly presetDrops: readonly PresetDrop[];
}

/** A script that a preset stopped selecting, while the script itself stayed. */
export interface PresetDrop {
  readonly name: string;
  readonly newLevel: PresetDropLevel;
  readonly reason: string;
}

export enum PresetDropLevel {
  Strict,
  None,
}

/** `YYYY-MM-DD` in UTC, so days can be compared as text. */
export type CalendarDay = string;

export function toCalendarDay(date: Date): CalendarDay {
  return date.toISOString().slice(0, 'YYYY-MM-DD'.length);
}

export function parseCatalogChanges(data: CatalogChangesData): CatalogChanges {
  return {
    baselineDay: parseDay(data.baseline.date),
    changeSets: data.changes.map((changeSet) => parseChangeSet(changeSet)),
  };
}

/** Finds the name that a script has after the given changes. */
export function followRenames(
  name: string,
  changeSets: readonly CatalogChangeSet[],
): string {
  /*
    Every change set is used once and in order, so names that were swapped or given back to the
    old name later cannot cause an endless loop.
  */
  return changeSets.reduce(
    (currentName, changeSet) => changeSet.renamed.get(currentName) ?? currentName,
    name,
  );
}

/**
 * A file that was made on the day of a change can come from before or after it, so changes of that
 * day count as later changes.
 */
export function getChangesSince(
  day: CalendarDay,
  changes: CatalogChanges,
): readonly CatalogChangeSet[] {
  return changes.changeSets.filter((changeSet) => changeSet.day >= day);
}

function parseChangeSet(data: CatalogChangeSetData): CatalogChangeSet {
  return {
    day: parseDay(data.date),
    added: (data.added ?? []).map((script) => script.name),
    renamed: new Map((data.renamed ?? []).map((script) => [script.from, script.to])),
    removed: new Map((data.removed ?? []).map((script) => [script.name, script.reason])),
    presetDrops: [
      ...(data.leftPresets ?? []).map((script): PresetDrop => ({
        name: script.name,
        newLevel: PresetDropLevel.None,
        reason: script.reason,
      })),
      ...(data.levelChanged ?? [])
        .filter((script) => script.from === 'standard' && script.to === 'strict')
        .map((script): PresetDrop => ({
          name: script.name,
          newLevel: PresetDropLevel.Strict,
          reason: script.reason ?? '',
        })),
    ],
  };
}

function parseDay(date: DateData): CalendarDay {
  const day = date instanceof Date ? toCalendarDay(date) : date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    throw new Error(`Invalid date in catalog changes: "${day}".`);
  }
  return day;
}
