import { OperatingSystem } from '@/domain/OperatingSystem';
import type { CatalogChangesData } from '@/application/collections/changes/';
import { parseCatalogChanges, type CatalogChanges } from '@/application/Context/State/Selection/Restore/CatalogChanges';

export interface CatalogChangesLoader {
  (os: OperatingSystem): Promise<CatalogChanges>;
}

/**
 * Loads the recorded changes of a catalog. They are separate downloads, because only visitors who
 * open a saved script need them.
 */
export const loadCatalogChanges: CatalogChangesLoader = async (os) => {
  const importChanges = ChangesImporters[os];
  if (!importChanges) {
    throw new Error(`No catalog changes for operating system: "${OperatingSystem[os]}".`);
  }
  const { default: data } = await importChanges();
  return parseCatalogChanges(data);
};

const ChangesImporters: Partial<Record<
OperatingSystem,
() => Promise<{ readonly default: CatalogChangesData }>
>> = {
  [OperatingSystem.Windows]: () => import('@/application/collections/changes/windows.yaml'),
  [OperatingSystem.macOS]: () => import('@/application/collections/changes/macos.yaml'),
  [OperatingSystem.Linux]: () => import('@/application/collections/changes/linux.yaml'),
};
