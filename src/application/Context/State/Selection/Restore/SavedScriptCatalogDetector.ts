import type { CategoryCollection } from '@/domain/Collection/CategoryCollection';
import type { OperatingSystem } from '@/domain/OperatingSystem';
import type { CatalogChanges } from './CatalogChanges';
import type { SavedScript } from './SavedScriptParser';

export interface CatalogHistory {
  readonly collection: CategoryCollection;
  readonly changes: CatalogChanges;
}

export interface SavedScriptCatalogDetector {
  (
    savedScript: SavedScript,
    catalogs: readonly CatalogHistory[],
    currentOs: OperatingSystem,
  ): CatalogHistory | undefined;
}

/**
 * Finds the catalog that knows most names in the file. macOS and Linux scripts look the same and
 * share some names, so the file type alone does not tell them apart. On a tie the start code of the
 * file decides, then the operating system on screen wins, then the first catalog.
 *
 * @returns `undefined` if no catalog knows any of the names.
 */
export const detectSavedScriptCatalog: SavedScriptCatalogDetector = (
  savedScript,
  catalogs,
  currentOs,
) => {
  const names = new Set(savedScript.headings.map((heading) => heading.name));
  const [bestMatch] = catalogs
    .filter(({ collection }) => collection.scriptMetadata.language === savedScript.language)
    .map((catalog) => ({ catalog, totalKnownNames: countKnownNames(names, catalog) }))
    .filter(({ totalKnownNames }) => totalKnownNames > 0)
    .sort((a, b) => (
      b.totalKnownNames - a.totalKnownNames
      || compareOs(a.catalog, b.catalog, savedScript.startCodeOs)
      || compareOs(a.catalog, b.catalog, currentOs)
    ));
  return bestMatch?.catalog;
};

/* Sorts the catalog of the preferred system first. */
function compareOs(
  a: CatalogHistory,
  b: CatalogHistory,
  preferredOs: OperatingSystem | undefined,
): number {
  return Number(b.collection.os === preferredOs) - Number(a.collection.os === preferredOs);
}

function countKnownNames(names: ReadonlySet<string>, catalog: CatalogHistory): number {
  const knownNames = new Set([
    ...catalog.collection.getAllScripts().map((script) => script.name),
    ...catalog.changes.changeSets.flatMap((changeSet) => [
      ...changeSet.renamed.keys(),
      ...changeSet.removed.keys(),
    ]),
  ]);
  return [...names].filter((name) => knownNames.has(name)).length;
}
