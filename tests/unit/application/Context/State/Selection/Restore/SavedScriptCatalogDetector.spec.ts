import { describe, it, expect } from 'vitest';
import { detectSavedScriptCatalog, type CatalogHistory } from '@/application/Context/State/Selection/Restore/SavedScriptCatalogDetector';
import { parseCatalogChanges } from '@/application/Context/State/Selection/Restore/CatalogChanges';
import { OperatingSystem } from '@/domain/OperatingSystem';
import { ScriptLanguage } from '@/domain/ScriptMetadata/ScriptLanguage';
import { CatalogChangesDataStub } from '@tests/unit/shared/Stubs/CatalogChangesDataStub';
import { CategoryCollectionStub } from '@tests/unit/shared/Stubs/CategoryCollectionStub';
import { CategoryStub } from '@tests/unit/shared/Stubs/CategoryStub';
import { SavedScriptStub } from '@tests/unit/shared/Stubs/SavedScriptStub';
import { ScriptMetadataStub } from '@tests/unit/shared/Stubs/ScriptMetadataStub';
import { ScriptStub } from '@tests/unit/shared/Stubs/ScriptStub';

describe('detectSavedScriptCatalog', () => {
  const catalogs: readonly CatalogHistory[] = [
    createCatalog(OperatingSystem.macOS, ScriptLanguage.shellscript, {
      names: ['shared', 'mac', 'mac 2'],
    }),
    createCatalog(OperatingSystem.Windows, ScriptLanguage.batchfile, {
      names: ['shared', 'win'],
    }),
    createCatalog(OperatingSystem.Linux, ScriptLanguage.shellscript, {
      names: ['shared', 'linux'],
      oldName: 'renamed linux',
      removedName: 'removed linux',
    }),
  ];
  const testScenarios: Record<string, {
    readonly language: ScriptLanguage;
    readonly names: readonly string[];
    readonly startCodeOs?: OperatingSystem;
    readonly currentOs: OperatingSystem;
    readonly expectedOs: OperatingSystem | undefined;
  }> = {
    'batch file': {
      language: ScriptLanguage.batchfile,
      names: ['shared'],
      currentOs: OperatingSystem.Linux,
      expectedOs: OperatingSystem.Windows,
    },
    'most known names win over the system on screen': {
      language: ScriptLanguage.shellscript,
      names: ['shared', 'mac', 'mac 2', 'linux'],
      currentOs: OperatingSystem.Linux,
      expectedOs: OperatingSystem.macOS,
    },
    'counts old and removed names': {
      language: ScriptLanguage.shellscript,
      names: ['shared', 'mac', 'renamed linux', 'removed linux'],
      currentOs: OperatingSystem.macOS,
      expectedOs: OperatingSystem.Linux,
    },
    'counts a repeated name once': {
      language: ScriptLanguage.shellscript,
      names: ['mac', 'mac', 'mac', 'linux', 'removed linux'],
      currentOs: OperatingSystem.macOS,
      expectedOs: OperatingSystem.Linux,
    },
    'most known names win over the start code': {
      language: ScriptLanguage.shellscript,
      names: ['shared', 'mac'],
      startCodeOs: OperatingSystem.Linux,
      currentOs: OperatingSystem.Linux,
      expectedOs: OperatingSystem.macOS,
    },
    'tie: start code wins over the system on screen': {
      language: ScriptLanguage.shellscript,
      names: ['shared'],
      startCodeOs: OperatingSystem.Linux,
      currentOs: OperatingSystem.macOS,
      expectedOs: OperatingSystem.Linux,
    },
    'tie: start code wins over the first catalog': {
      language: ScriptLanguage.shellscript,
      names: ['shared'],
      startCodeOs: OperatingSystem.Linux,
      currentOs: OperatingSystem.Windows,
      expectedOs: OperatingSystem.Linux,
    },
    'tie: system on screen': {
      language: ScriptLanguage.shellscript,
      names: ['shared'],
      currentOs: OperatingSystem.Linux,
      expectedOs: OperatingSystem.Linux,
    },
    'tie: first catalog when the system on screen has another file type': {
      language: ScriptLanguage.shellscript,
      names: ['shared'],
      currentOs: OperatingSystem.Windows,
      expectedOs: OperatingSystem.macOS,
    },
    'no known name': {
      language: ScriptLanguage.shellscript,
      names: ['win'],
      currentOs: OperatingSystem.Windows,
      expectedOs: undefined,
    },
  };
  Object.entries(testScenarios).forEach(([description, {
    language, names, startCodeOs, currentOs, expectedOs,
  }]) => {
    it(description, () => {
      // arrange
      const savedScript = new SavedScriptStub()
        .withLanguage(language)
        .withStartCodeOs(startCodeOs)
        .withHeadings(...names);
      // act
      const catalog = detectSavedScriptCatalog(savedScript, catalogs, currentOs);
      // assert
      expect(catalog?.collection.os).to.equal(expectedOs);
    });
  });
});

function createCatalog(
  os: OperatingSystem,
  language: ScriptLanguage,
  options: {
    readonly names: readonly string[],
    readonly oldName?: string,
    readonly removedName?: string,
  },
): CatalogHistory {
  return {
    collection: new CategoryCollectionStub()
      .withOs(os)
      .withScriptMetadata(new ScriptMetadataStub().withLanguage(language))
      .withAction(new CategoryStub('parent').withScripts(
        ...options.names.map((name) => new ScriptStub(name).withName(name)),
      )),
    changes: parseCatalogChanges(new CatalogChangesDataStub().withChanges({
      date: '2026-02-02',
      renamed: options.oldName ? [{ from: options.oldName, to: options.names[0] }] : [],
      removed: options.removedName ? [{ name: options.removedName, reason: 'reason' }] : [],
    })),
  };
}
