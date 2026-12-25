import { describe, it, expect } from 'vitest';
import { OperatingSystem } from '@/domain/OperatingSystem';
import { AllSupportedOperatingSystems } from '@tests/shared/TestCases/SupportedOperatingSystems';
import { loadCatalogChanges } from '@/application/Application/Loader/Collections/DataProvider/CatalogChangesLoader';

describe('loadCatalogChanges', () => {
  AllSupportedOperatingSystems.forEach((os) => {
    it(`loads: ${OperatingSystem[os]}`, async () => {
      // act
      const { baselineDay, changeSets } = await loadCatalogChanges(os);
      // assert
      expect(baselineDay).to.match(/^\d{4}-\d{2}-\d{2}$/);
      expect(changeSets).to.not.have.lengthOf(0);
    });
  });
  it('rejects an operating system without a catalog', async () => {
    // act
    const act = () => loadCatalogChanges(OperatingSystem.Android);
    // assert
    await expect(act()).rejects.toThrow('No catalog changes for operating system: "Android".');
  });
});
