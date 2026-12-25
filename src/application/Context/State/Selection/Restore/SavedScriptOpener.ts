import type { Application } from '@/domain/Application/Application';
import type { OperatingSystem } from '@/domain/OperatingSystem';
import { loadCatalogChanges, type CatalogChangesLoader } from '@/application/Application/Loader/Collections/DataProvider/CatalogChangesLoader';
import { parseSavedScript, type SavedScriptParser } from './SavedScriptParser';
import { detectSavedScriptCatalog, type CatalogHistory, type SavedScriptCatalogDetector } from './SavedScriptCatalogDetector';
import { createRestorePlan, type RestorePlan, type RestorePlanner } from './RestorePlanner';

export type OpenSavedScriptOutcome = {
  readonly plan: RestorePlan;
  readonly errorType?: undefined;
} | {
  readonly plan?: undefined;
  readonly errorType: OpenSavedScriptErrorType;
};

export type OpenSavedScriptErrorType =
  | 'FileTooLarge'
  | 'FileReadError'
  | 'NoKnownScript'
  | 'CatalogChangesLoadError';

export interface SavedScriptOpener {
  (
    text: string,
    application: Application,
    currentOs: OperatingSystem,
    utilities?: SavedScriptOpenerUtilities,
  ): Promise<OpenSavedScriptOutcome>;
}

interface SavedScriptOpenerUtilities {
  readonly parseSavedScript: SavedScriptParser;
  readonly loadCatalogChanges: CatalogChangesLoader;
  readonly detectCatalog: SavedScriptCatalogDetector;
  readonly createRestorePlan: RestorePlanner;
}

/** Compares the text of a saved script with the current catalogs. Changes nothing. */
export const openSavedScript: SavedScriptOpener = async (
  text,
  application,
  currentOs,
  utilities = DefaultUtilities,
) => {
  const savedScript = utilities.parseSavedScript(text);
  if (!savedScript) {
    return { errorType: 'NoKnownScript' };
  }
  let catalogs: readonly CatalogHistory[];
  try {
    catalogs = await Promise.all(
      application.collections.map(async (collection): Promise<CatalogHistory> => ({
        collection,
        changes: await utilities.loadCatalogChanges(collection.os),
      })),
    );
  } catch {
    /* The server can have a newer version of the site, without the files of this one. */
    return { errorType: 'CatalogChangesLoadError' };
  }
  const catalog = utilities.detectCatalog(savedScript, catalogs, currentOs);
  if (!catalog) {
    return { errorType: 'NoKnownScript' };
  }
  return {
    plan: utilities.createRestorePlan(savedScript, catalog.collection, catalog.changes),
  };
};

const DefaultUtilities: SavedScriptOpenerUtilities = {
  parseSavedScript,
  loadCatalogChanges,
  detectCatalog: detectSavedScriptCatalog,
  createRestorePlan,
};
