import type { CatalogBaselineData, CatalogChangesData, CatalogChangeSetData } from '@/application/collections/changes/';

export class CatalogChangesDataStub implements CatalogChangesData {
  public baseline: CatalogBaselineData = {
    version: 'v1.0.0',
    date: '2026-01-01',
  };

  public changes: readonly CatalogChangeSetData[] = [];

  public withChanges(...changes: readonly CatalogChangeSetData[]): this {
    this.changes = changes;
    return this;
  }
}
