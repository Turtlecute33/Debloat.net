import { describe, expect, it } from 'vitest';
import { loadCollections } from '@/application/Application/Loader/Collections/CollectionsLoader';
import { OperatingSystem } from '@/domain/OperatingSystem';
import type { Category } from '@/domain/Executables/Category/Category';
import type { Script } from '@/domain/Executables/Script/Script';
import { ProjectDetailsStub } from '@tests/unit/shared/Stubs/ProjectDetailsStub';

const collections = loadCollections(new ProjectDetailsStub());

function getTopCategories(os: OperatingSystem): readonly Category[] {
  const collection = collections.find((candidate) => candidate.os === os);
  if (!collection) {
    throw new Error(`Missing collection for ${OperatingSystem[os]}`);
  }
  return collection.actions;
}

function getScript(os: OperatingSystem, name: string): Script {
  const script = getTopCategories(os)
    .flatMap((category) => category.getAllScriptsRecursively())
    .find((candidate) => candidate.name === name);
  if (!script) {
    throw new Error(`Missing script "${name}" in ${OperatingSystem[os]}`);
  }
  return script;
}

function findCategory(categories: readonly Category[], name: string): Category | undefined {
  return categories
    .map((category) => (
      category.name === name ? category : findCategory(category.subcategories, name)
    ))
    .find((category) => category !== undefined);
}

describe('privacy cleanup scripts', () => {
  it('deletes the bookmark backups that Firefox would restore', () => {
    // Without `places.sqlite` Firefox imports the newest backup, so the bookmarks came back.
    const name = 'Delete Firefox browsing history, bookmarks, and download history';

    expect(getScript(OperatingSystem.Windows, name).code.execute)
      .to.include('%APPDATA%\\Mozilla\\Firefox\\Profiles\\*\\bookmarkbackups\\*');
    expect(getScript(OperatingSystem.Linux, name).code.execute)
      .to.include('~/.mozilla/firefox/*/bookmarkbackups/*');
  });

  it('empties the Recycle Bin through Windows instead of deleting the listed files', () => {
    // Deleting the listed files left the `$I` records with the original names and paths behind.
    const { execute } = getScript(OperatingSystem.Windows, 'Empty trash (Recycle Bin)').code;

    expect(execute).to.include('Clear-RecycleBin -Force -ErrorAction SilentlyContinue');
    expect(execute).to.not.include('Remove-Item');
  });

  it('deletes the device installation logs that Windows renamed', () => {
    const { execute } = getScript(OperatingSystem.Windows, 'Clear Windows setup logs').code;

    expect(execute).to.include('%SYSTEMROOT%\\inf\\setupapi*.log');
  });

  it('leaves the signature catalog database alone', () => {
    const { execute } = getScript(
      OperatingSystem.Windows,
      'Clear "Cryptographic Services" diagnostic traces',
    ).code;

    expect(execute.match(/\$pathGlobPattern = "\^""[^"]*"\^""/g)).to.deep.equal([
      '$pathGlobPattern = "^""%SYSTEMROOT%\\System32\\catroot2\\dberr.txt"^""',
    ]);
  });

  it('keeps the Listary settings', () => {
    const { execute } = getScript(OperatingSystem.Windows, 'Clear Listary search index').code;

    expect(execute).to.include('%APPDATA%\\Listary\\UserProfile\\Cache');
    expect(execute).to.not.include('%APPDATA%\\Listary\\UserData');
  });

  it('clears the whole SRUM folder while its service is stopped', () => {
    const { execute } = getScript(
      OperatingSystem.Windows,
      'Clear System Resource Usage Monitor (SRUM) data',
    ).code;

    const stop = execute.indexOf('Stop service: DPS');
    const clear = execute.indexOf('%SYSTEMROOT%\\System32\\sru');
    const start = execute.indexOf('Start service: DPS');

    expect(stop).to.be.greaterThan(-1);
    expect(clear).to.be.greaterThan(stop);
    expect(start).to.be.greaterThan(clear);
    expect(execute).to.not.include('SRUDB.dat');
  });

  it('keeps the system temporary folders and deletes only their contents', () => {
    // Installers that run as SYSTEM fail when `SystemTemp` is missing.
    const { execute } = getScript(OperatingSystem.Windows, 'Clear temporary system folder').code;

    expect(execute).to.match(/Clear directory contents\s+: "%SYSTEMROOT%\\Temp"/);
    expect(execute).to.match(/Clear directory contents\s+: "%SYSTEMROOT%\\SystemTemp"/);
    expect(execute).to.not.include('Delete directory');
  });

  it('clears the web cache database, which holds browsing history, with Internet Explorer', () => {
    const category = findCategory(
      getTopCategories(OperatingSystem.Windows),
      'Clear Internet Explorer history',
    );

    expect(category?.scripts.map((script) => script.name))
      .to.include('Clear leftover web cache files (keeps the main database)');
  });
});
