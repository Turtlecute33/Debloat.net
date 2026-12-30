import type { Category } from '@/domain/Executables/Category/Category';
import type { ScriptCode } from '@/domain/Executables/Script/Code/ScriptCode';
import type { Documentable } from '@/domain/Executables/Documentable';
import type { CategoryCollection } from '@/domain/Collection/CategoryCollection';
import type { Script } from '@/domain/Executables/Script/Script';
import { removeMarkdownFormatting } from '@/application/Common/Text/RemoveMarkdownFormatting';
import { AppliedFilterResult } from '../Result/AppliedFilterResult';
import type { FilterStrategy } from './FilterStrategy';
import type { FilterResult } from '../Result/FilterResult';

export class LinearFilterStrategy implements FilterStrategy {
  applyFilter(filter: string, collection: CategoryCollection): FilterResult {
    /*
      Locale-independent on both sides: under a Turkish locale `toLocaleLowerCase` turns "I" into a
      dotless "ı", so a query such as "IPv6" would never match text lowered with `toLowerCase`.
    */
    const filterLowercase = filter.trim().toLowerCase();
    const filteredScripts = collection.getAllScripts().filter(
      (script) => matchesScript(script, filterLowercase),
    );
    const filteredCategories = collection.getAllCategories().filter(
      (category) => matchesCategory(category, filterLowercase),
    );
    const phraseResult = new AppliedFilterResult(
      filteredScripts,
      filteredCategories,
      filter,
    );
    if (phraseResult.hasAnyMatches()) {
      return phraseResult;
    }
    return new AppliedFilterResult(
      findScriptsWithEveryWord(collection.getAllScripts(), filterLowercase),
      [],
      filter,
    );
  }
}

/*
  Finds "Remove OneDrive" for "onedrive remove". Single words such as "disable" are in the
  documentation of many unrelated scripts, so names come first, and code is not searched at all.
*/
function findScriptsWithEveryWord(
  scripts: readonly Script[],
  filterLowercase: string,
): readonly Script[] {
  const words = filterLowercase.split(/\s+/);
  const scriptsMatchedByName = scripts.filter(
    (script) => words.every((word) => matchName(script.name, word)),
  );
  if (scriptsMatchedByName.length > 0) {
    return scriptsMatchedByName;
  }
  return scripts.filter((script) => words.every((word) => matchesAny(
    () => matchName(script.name, word),
    () => matchDocumentation(script, word),
  )));
}

function matchesCategory(
  category: Category,
  filterLowercase: string,
): boolean {
  return matchesAny(
    () => matchName(category.name, filterLowercase),
    () => matchDocumentation(category, filterLowercase),
  );
}

function matchesScript(
  script: Script,
  filterLowercase: string,
): boolean {
  return matchesAny(
    () => matchName(script.name, filterLowercase),
    // Documentation is already in memory, while reading the code compiles it on first access.
    () => matchDocumentation(script, filterLowercase),
    () => matchCode(script.code, filterLowercase),
  );
}

function matchesAny(
  ...predicates: ReadonlyArray<() => boolean>
): boolean {
  return predicates.some((predicate) => predicate());
}

function matchName(
  name: string,
  filterLowercase: string,
): boolean {
  return matchesAny(
    () => name.toLowerCase().includes(filterLowercase),
    // As shown on the page, so that a copied name finds its script
    () => removeMarkdownFormatting(name).toLowerCase().includes(filterLowercase),
  );
}

function matchCode(
  code: ScriptCode,
  filterLowercase: string,
): boolean {
  if (code.execute.toLowerCase().includes(filterLowercase)) {
    return true;
  }
  if (code.revert?.toLowerCase().includes(filterLowercase)) {
    return true;
  }
  return false;
}

function matchDocumentation(
  documentable: Documentable,
  filterLowercase: string,
): boolean {
  return documentable.docs.some(
    (doc) => doc.toLowerCase().includes(filterLowercase),
  );
}
