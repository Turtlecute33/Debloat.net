import { OperatingSystem } from '@/domain/OperatingSystem';
import baselineScripts from './baseline-scripts.json';
import type { CatalogSnapshot, PresetLevel } from './CatalogChangeReplay';

/** The scripts of v0.14.0, where the recorded history of the catalogs starts. Never changes. */
export function getBaselineScripts(os: OperatingSystem): CatalogSnapshot {
  const namesByLevel = BaselineScripts[os];
  if (!namesByLevel) {
    throw new Error(`No baseline for operating system: "${OperatingSystem[os]}".`);
  }
  return new Map(Object.entries(namesByLevel).flatMap(
    ([level, names]) => names.map((name): [string, PresetLevel] => [name, level as PresetLevel]),
  ));
}

const BaselineScripts: Partial<Record<
OperatingSystem,
Readonly<Record<PresetLevel, readonly string[]>>
>> = {
  [OperatingSystem.Windows]: baselineScripts.windows,
  [OperatingSystem.macOS]: baselineScripts.macos,
  [OperatingSystem.Linux]: baselineScripts.linux,
};
