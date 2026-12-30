import type { CategoryCollection } from '@/domain/Collection/CategoryCollection';
import type { Script } from '@/domain/Executables/Script/Script';
import type { OperatingSystem } from '@/domain/OperatingSystem';
import { RecommendationLevel } from '@/domain/Executables/Script/RecommendationLevel';
import { Version } from '@/domain/Version';
import {
  followRenames, getChangesSince, PresetDropLevel, toCalendarDay,
  type CatalogChanges, type CatalogChangeSet, type PresetDrop,
} from './CatalogChanges';
import type { SavedScript, SavedScriptHeading } from './SavedScriptParser';

/** What restoring a saved script would do. Creating a plan does not change the selection. */
export interface RestorePlan {
  readonly os: OperatingSystem;
  readonly savedVersion?: string;
  readonly savedDate?: Date;
  /** In file order. */
  readonly restored: readonly RestoredScript[];
  readonly unavailable: readonly UnavailableScript[];
  /** Saved to be reverted, but their revert code is gone. They are never applied instead. */
  readonly revertUnavailable: readonly Script[];
  readonly leftPresets: readonly DroppedScript[];
  readonly movedToStrict: readonly DroppedScript[];
  /** Highest preset first. Empty if the file has no date. */
  readonly addedSince: readonly Script[];
  /** Set if the file is older than the first recorded change. Earlier changes are not known. */
  readonly unrecordedBefore?: Date;
}

export interface RestoredScript {
  readonly script: Script;
  readonly isReverted: boolean;
  /** Its names in the file: an old one after a rename, several if scripts were merged into it. */
  readonly savedNames: readonly string[];
}

export interface UnavailableScript {
  /** Comes from the file. Show it only as plain text. */
  readonly name: string;
  readonly reason?: string;
}

export interface DroppedScript {
  readonly script: Script;
  readonly reason: string;
}

export interface RestorePlanner {
  (
    savedScript: SavedScript,
    collection: CategoryCollection,
    changes: CatalogChanges,
  ): RestorePlan;
}

export const createRestorePlan: RestorePlanner = (savedScript, collection, changes) => {
  const savedDay = savedScript.date && toCalendarDay(savedScript.date);
  const savedVersion = savedScript.version ? new Version(savedScript.version) : undefined;
  // Every change can be news for a file without a date
  const newerChanges = savedDay
    ? getChangesSince(savedDay, savedVersion, changes)
    : changes.changeSets;
  const scriptsByName = new Map(collection.getAllScripts().map((script) => [script.name, script]));
  const headings = resolveHeadings(savedScript.headings, {
    scriptsByName,
    newerChanges,
    allChanges: changes.changeSets,
  });
  const appliedScripts = headings.restored
    .filter((restored) => !restored.isReverted)
    .map((restored) => restored.script);
  const presetDrops = findPresetDrops(newerChanges);
  return {
    os: collection.os,
    savedVersion: savedScript.version,
    savedDate: savedScript.date,
    ...headings,
    leftPresets: matchDroppedScripts(appliedScripts, presetDrops, PresetDropLevel.None),
    movedToStrict: matchDroppedScripts(appliedScripts, presetDrops, PresetDropLevel.Strict),
    addedSince: savedDay
      ? findAddedScripts(newerChanges, scriptsByName, new Set([
        ...headings.restored.map((restored) => restored.script),
        ...headings.revertUnavailable,
      ]))
      : [],
    unrecordedBefore: savedDay && savedDay < changes.baselineDay
      ? new Date(changes.baselineDay)
      : undefined,
  };
};

interface NameResolutionContext {
  readonly scriptsByName: ReadonlyMap<string, Script>;
  readonly newerChanges: readonly CatalogChangeSet[];
  readonly allChanges: readonly CatalogChangeSet[];
}

function resolveHeadings(
  headings: readonly SavedScriptHeading[],
  context: NameResolutionContext,
): Pick<RestorePlan, 'restored' | 'unavailable' | 'revertUnavailable'> {
  const restored = new Map<Script, RestoredScript & { readonly savedNames: string[] }>();
  const revertUnavailable = new Set<Script>();
  const unavailable = new Map<string, UnavailableScript>();
  for (const { name, isReverted } of headings) {
    const script = findScript(name, context);
    if (!script) {
      unavailable.set(name, {
        name,
        reason: findRemovalReason(name, context.newerChanges)
          ?? findRemovalReason(name, context.allChanges),
      });
    } else if (restored.has(script) || revertUnavailable.has(script)) {
      // Two old scripts can be one script now. The first one in the file decides.
      const existing = restored.get(script);
      if (existing && !existing.savedNames.includes(name)) {
        if (existing.isReverted === isReverted) {
          existing.savedNames.push(name);
        } else {
          unavailable.set(name, {
            name,
            reason: `It is now part of "${script.name}", which this file has with the opposite setting.`,
          });
        }
      }
    } else if (isReverted && !script.canRevert()) {
      revertUnavailable.add(script);
    } else {
      restored.set(script, { script, isReverted, savedNames: [name] });
    }
  }
  return {
    restored: [...restored.values()],
    unavailable: [...unavailable.values()],
    revertUnavailable: [...revertUnavailable],
  };
}

function findScript(
  savedName: string,
  { scriptsByName, newerChanges, allChanges }: NameResolutionContext,
): Script | undefined {
  const currentName = followRenames(savedName, newerChanges);
  if (currentName !== savedName) {
    // Not found means that it was removed later. The old name can belong to another script now.
    return scriptsByName.get(currentName);
  }
  // The second look is for a file with a wrong date, such as from a computer with a wrong clock.
  return scriptsByName.get(savedName)
    ?? scriptsByName.get(followRenames(savedName, allChanges));
}

function findRemovalReason(
  savedName: string,
  changeSets: readonly CatalogChangeSet[],
): string | undefined {
  let name = savedName;
  let reason: string | undefined;
  for (const changeSet of changeSets) {
    name = changeSet.renamed.get(name) ?? name;
    reason = changeSet.removed.get(name) ?? reason;
  }
  return reason;
}

/* Finds the last drop of every script, by the name that the script has today. */
function findPresetDrops(
  changeSets: readonly CatalogChangeSet[],
): ReadonlyMap<string, PresetDrop> {
  return new Map(
    changeSets.flatMap((changeSet, index) => changeSet.presetDrops.map((drop) => [
      followRenames(drop.name, changeSets.slice(index + 1)),
      drop,
    ])),
  );
}

function matchDroppedScripts(
  scripts: readonly Script[],
  presetDrops: ReadonlyMap<string, PresetDrop>,
  newLevel: PresetDropLevel,
): readonly DroppedScript[] {
  return scripts.flatMap((script): DroppedScript[] => {
    const drop = presetDrops.get(script.name);
    if (drop?.newLevel !== newLevel || script.level !== CurrentLevels[newLevel]) {
      return []; // Not dropped, or back in the preset since then
    }
    return [{ script, reason: drop.reason }];
  });
}

const CurrentLevels: Record<PresetDropLevel, RecommendationLevel | undefined> = {
  [PresetDropLevel.Strict]: RecommendationLevel.Strict,
  [PresetDropLevel.None]: undefined,
};

function findAddedScripts(
  changeSets: readonly CatalogChangeSet[],
  scriptsByName: ReadonlyMap<string, Script>,
  savedScripts: ReadonlySet<Script>,
): readonly Script[] {
  const addedNames = changeSets.flatMap((changeSet, index) => changeSet.added.map(
    (name) => followRenames(name, changeSets.slice(index + 1)),
  ));
  return [...new Set(addedNames)]
    .flatMap((name) => scriptsByName.get(name) ?? [])
    .filter((script) => !savedScripts.has(script))
    .sort((a, b) => getLevelOrder(a) - getLevelOrder(b));
}

function getLevelOrder(script: Script): number {
  return script.level ?? Number.MAX_SAFE_INTEGER;
}
