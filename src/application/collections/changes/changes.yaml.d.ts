/*
  Needs a module of its own, because `collection.yaml.d.ts` types every other file under
  `collections/` as a collection.
*/
declare module '@/application/collections/changes/*' {
  export interface CatalogChangesData {
    readonly baseline: CatalogBaselineData;
    /** Oldest first. */
    readonly changes: readonly CatalogChangeSetData[];
  }

  export interface CatalogBaselineData {
    readonly version: string;
    readonly date: DateData;
  }

  /** `YYYY-MM-DD`. The YAML loader turns it into a date when it is not quoted. */
  export type DateData = string | Date;

  export interface CatalogChangeSetData {
    readonly date: DateData;
    /** `v1.2.3`. Only if the changes were published together with this new version. */
    readonly version?: string;
    readonly renamed?: readonly RenamedScriptData[];
    readonly removed?: readonly RemovedScriptData[];
    readonly added?: readonly AddedScriptData[];
    readonly leftPresets?: readonly LeftPresetsData[];
    readonly levelChanged?: readonly LevelChangedData[];
  }

  export interface RenamedScriptData {
    readonly from: string;
    readonly to: string;
  }

  export interface RemovedScriptData {
    readonly name: string;
    readonly reason: string;
  }

  export interface AddedScriptData {
    readonly name: string;
    readonly recommend?: PresetData;
  }

  export interface LeftPresetsData {
    readonly name: string;
    readonly reason: string;
  }

  export interface LevelChangedData {
    readonly name: string;
    readonly from: PresetData | 'none';
    readonly to: PresetData;
    /** Required for a move from `standard` to `strict`, because the site shows it. */
    readonly reason?: string;
  }

  export type PresetData = 'standard' | 'strict';

  const content: CatalogChangesData;
  export default content;
}
