import type {
  CatalogChangesData, CatalogChangeSetData, DateData, PresetData,
} from '@/application/collections/changes/';

export type PresetLevel = PresetData | 'none';

/** Presets by script names. */
export type CatalogSnapshot = ReadonlyMap<string, PresetLevel>;

/**
 * Applies the recorded changes to the catalog that they start from.
 *
 * @returns The catalog that the changes lead to, and every entry that does not fit the catalog of
 * its day.
 */
export function replayCatalogChanges(
  baseline: CatalogSnapshot,
  data: CatalogChangesData,
): { readonly recorded: CatalogSnapshot, readonly mistakes: readonly string[] } {
  const mistakes = new Array<string>();
  let recorded = new Map(baseline);
  let previousDay = '';
  for (const changeSet of data.changes) {
    const day = formatDay(changeSet.date);
    if (day <= previousDay) {
      mistakes.push(`${day}: has to come after ${previousDay}, and each day can be used once`);
    }
    previousDay = day;
    recorded = replayChangeSet(recorded, changeSet, (mistake) => {
      mistakes.push(`${day}: ${mistake}`);
    });
  }
  return { recorded, mistakes };
}

function replayChangeSet(
  before: CatalogSnapshot,
  changeSet: CatalogChangeSetData,
  report: (mistake: string) => void,
): Map<string, PresetLevel> {
  const newNames = new Map((changeSet.renamed ?? []).map(({ from, to }) => [from, to]));
  [...newNames.keys()]
    .filter((name) => !before.has(name))
    .forEach((name) => report(`renamed: "${name}" did not exist`));
  const catalog = new Map([
    ...[...before]
      .filter(([name]) => newNames.has(name))
      .map(([name, level]): [string, PresetLevel] => [newNames.get(name) ?? name, level]),
    // Last, because a script that another one was merged into keeps its own preset
    ...[...before].filter(([name]) => !newNames.has(name)),
  ]);
  (changeSet.removed ?? []).forEach(({ name, reason }) => {
    if (!catalog.delete(name)) {
      report(`removed: "${name}" did not exist`);
    }
    if (!isFilledIn(reason)) {
      report(`removed: "${name}" needs a reason`);
    }
  });
  (changeSet.added ?? []).forEach(({ name, recommend }) => {
    if (catalog.has(name)) {
      report(`added: "${name}" existed already`);
    }
    catalog.set(name, recommend ?? 'none');
  });
  (changeSet.leftPresets ?? []).forEach(({ name, reason }) => {
    const level = catalog.get(name);
    if (!level) {
      report(`leftPresets: "${name}" did not exist (use its new name)`);
      return;
    }
    if (level === 'none') {
      report(`leftPresets: "${name}" was not in a preset`);
    }
    if (!isFilledIn(reason)) {
      report(`leftPresets: "${name}" needs a reason`);
    }
    catalog.set(name, 'none');
  });
  (changeSet.levelChanged ?? []).forEach(({
    name, from, to, reason,
  }) => {
    const level = catalog.get(name);
    if (!level) {
      report(`levelChanged: "${name}" did not exist (use its new name)`);
      return;
    }
    if (level !== from) {
      report(`levelChanged: "${name}" was "${level}", not "${from}"`);
    }
    if (!['standard', 'strict'].includes(to) || from === to) {
      report(`levelChanged: "${name}" cannot move from "${from}" to "${to}"`);
    }
    if (from === 'standard' && !isFilledIn(reason)) {
      report(`levelChanged: "${name}" needs a reason`);
    }
    catalog.set(name, to);
  });
  return catalog;
}

const Todo = 'TODO';

function isFilledIn(reason: string | undefined): boolean {
  return Boolean(reason?.trim()) && !reason?.includes(Todo);
}

function formatDay(date: DateData): string {
  return date instanceof Date ? date.toISOString().slice(0, 10) : date;
}

/**
 * Writes the entries that are missing in the change file, ready to be pasted.
 *
 * @returns An empty text if nothing is missing.
 */
export function writeMissingEntries(recorded: CatalogSnapshot, current: CatalogSnapshot): string {
  const goneNames = [...recorded.keys()].filter((name) => !current.has(name));
  const newNames = [...current.keys()].filter((name) => !recorded.has(name));
  const renamed = guessRenames(goneNames, newNames);
  const oldNames = new Map(renamed.map(({ from, to }) => [to, from]));
  const levelChanges = [...current]
    .map(([name, to]) => ({ name, from: recorded.get(oldNames.get(name) ?? name), to }))
    .filter(({ from, to }) => from !== undefined && from !== to);
  return [
    ...writeSection('renamed', renamed),
    ...writeSection('removed', goneNames
      .filter((name) => !renamed.some(({ from }) => from === name))
      .map((name) => ({ name, reason: Todo }))),
    ...writeSection('added', newNames
      .filter((name) => !oldNames.has(name))
      .map((name) => ({ name, recommend: withoutNone(current.get(name)) }))),
    ...writeSection('leftPresets', levelChanges
      .filter(({ to }) => to === 'none')
      .map(({ name }) => ({ name, reason: Todo }))),
    ...writeSection('levelChanged', levelChanges
      .filter(({ to }) => to !== 'none')
      .map(({ name, from, to }) => ({
        name, from, to, reason: from === 'standard' ? Todo : undefined,
      }))),
  ].join('\n');
}

/* Most renames only add or change what a script breaks, in parentheses at the end. */
function guessRenames(goneNames: readonly string[], newNames: readonly string[]) {
  const withoutNote = (name: string) => name.split(' (')[0];
  return goneNames.flatMap((from) => {
    const candidates = newNames.filter((name) => withoutNote(name) === withoutNote(from));
    return candidates.length === 1 ? [{ from, to: candidates[0] }] : [];
  });
}

function withoutNone(level: PresetLevel | undefined): PresetData | undefined {
  return level === 'none' ? undefined : level;
}

function writeSection(
  title: keyof CatalogChangeSetData,
  entries: readonly Readonly<Record<string, string | undefined>>[],
): readonly string[] {
  if (entries.length === 0) {
    return [];
  }
  return [
    `    ${title}:`,
    ...entries.flatMap((entry) => Object.entries(entry)
      .filter(([, value]) => value !== undefined)
      .map(([key, value], index) => `      ${index === 0 ? '-' : ' '} ${key}: ${quoteIfNeeded(value ?? '')}`)),
  ];
}

function quoteIfNeeded(text: string): string {
  const isPlainYaml = /^[a-z]/i.test(text) && !/: | #|:$/.test(text);
  return isPlainYaml ? text : JSON.stringify(text);
}
