import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test, expect } from 'vitest';
import { loadApplicationComposite } from '@/application/Application/Loader/CompositeApplicationLoader';
import { UserScriptGenerator } from '@/application/Context/State/Code/Generation/UserScriptGenerator';
import { UserSelectedScript } from '@/application/Context/State/Selection/Script/UserSelectedScript';
import { OperatingSystem } from '@/domain/OperatingSystem';
import { RecommendationLevel } from '@/domain/Executables/Script/RecommendationLevel';
import type { Script } from '@/domain/Executables/Script/Script';

/*
  Writes every macOS and Linux script as the shell file the site would hand a visitor who selected
  only that script, and the "Standard" and "Strict" presets as whole files, once to apply and once
  to revert. `run.mjs` then runs them on a disposable machine (see `checks.unix-scripts` workflow).
*/

const outputDirectory = resolve(process.env.UNIX_SCRIPTS_DIR ?? 'dist-unix-scripts');

const systems = [
  { name: 'macos', os: OperatingSystem.macOS },
  { name: 'linux', os: OperatingSystem.Linux },
] as const;

test.each(systems)('writes the script files for $name', ({ name, os }) => {
  // arrange
  const collection = loadApplicationComposite().getCollection(os);
  const generator = new UserScriptGenerator();
  const scripts = collection.getAllScripts();
  const directory = join(outputDirectory, name);
  rmSync(directory, { recursive: true, force: true });
  mkdirSync(directory, { recursive: true });
  const write = (file: string, selection: readonly Script[], revert: boolean) => {
    const { code } = generator.buildCode(
      selection.map((script) => new UserSelectedScript(script, revert)),
      collection.scriptMetadata,
    );
    writeFileSync(join(directory, file), code, 'utf-8');
  };
  // act
  const manifest = scripts.map((script, position) => {
    const file = String(position + 1).padStart(4, '0');
    write(`${file}.apply.sh`, [script], false);
    if (script.canRevert()) {
      write(`${file}.revert.sh`, [script], true);
    }
    return {
      index: position + 1,
      name: script.name,
      level: script.level === undefined ? null : RecommendationLevel[script.level],
      reversible: script.canRevert(),
    };
  });
  const presets = {
    standard: scripts.filter((script) => script.level === RecommendationLevel.Standard),
    strict: scripts.filter((script) => script.level !== undefined),
  };
  for (const [preset, selection] of Object.entries(presets)) {
    write(`${preset}.apply.sh`, selection, false);
    write(`${preset}.revert.sh`, selection.filter((script) => script.canRevert()), true);
  }
  writeFileSync(join(directory, 'manifest.json'), JSON.stringify(manifest), 'utf-8');
  // assert
  expect(manifest.length).to.be.greaterThan(0);
});
