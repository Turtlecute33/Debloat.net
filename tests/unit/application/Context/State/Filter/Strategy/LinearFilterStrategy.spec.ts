import { describe, it, expect } from 'vitest';
import { CategoryStub } from '@tests/unit/shared/Stubs/CategoryStub';
import { ScriptStub } from '@tests/unit/shared/Stubs/ScriptStub';
import { CategoryCollectionStub } from '@tests/unit/shared/Stubs/CategoryCollectionStub';
import type { CategoryCollection } from '@/domain/Collection/CategoryCollection';
import type { Category } from '@/domain/Executables/Category/Category';
import type { Script } from '@/domain/Executables/Script/Script';
import type { FilterResult } from '@/application/Context/State/Filter/Result/FilterResult';
import { LinearFilterStrategy } from '@/application/Context/State/Filter/Strategy/LinearFilterStrategy';
import { expectArrayEquals } from '@tests/shared/Assertions/ExpectArrayEquals';

describe('LinearFilterStrategy', () => {
  describe('applyFilter', () => {
    describe('query', () => {
      it('returns provided filter', () => {
        // arrange
        const expectedQuery = 'non matching filter';
        const strategy = new FilterStrategyTestBuilder()
          .withFilter(expectedQuery);
        // act
        const result = strategy.applyFilter();
        // assert
        expect(result.query).to.equal(expectedQuery);
      });
    });
    describe('hasAnyMatches', () => {
      it('returns false when there are no matches', () => {
        // arrange
        const strategy = new FilterStrategyTestBuilder()
          .withFilter('non matching filter')
          .withCollection(new CategoryCollectionStub());
        // act
        const result = strategy.applyFilter();
        // assert
        expect(result.hasAnyMatches()).be.equal(false);
      });
      it('returns true for a script match', () => {
        // arrange
        const matchingFilter = 'matching filter';
        const collection = new CategoryCollectionStub()
          .withAction(
            new CategoryStub('parent-category-of-matching-script')
              .withScript(createMatchingScript(matchingFilter)),
          );
        const strategy = new FilterStrategyTestBuilder()
          .withFilter(matchingFilter)
          .withCollection(collection);
        // act
        const result = strategy.applyFilter();
        // assert
        expect(result.hasAnyMatches()).be.equal(true);
      });
      it('returns true for a category match', () => {
        // arrange
        const matchingFilter = 'matching filter';
        const collection = new CategoryCollectionStub()
          .withAction(createMatchingCategory(matchingFilter));
        const strategy = new FilterStrategyTestBuilder()
          .withFilter(matchingFilter)
          .withCollection(collection);
        // act
        const result = strategy.applyFilter();
        // assert
        expect(result.hasAnyMatches()).be.equal(true);
      });
      it('returns true for script and category matches', () => {
        // arrange
        const matchingFilter = 'matching filter';
        const collection = new CategoryCollectionStub()
          .withAction(createMatchingCategory(matchingFilter))
          .withAction(new CategoryStub('matching-script-parent').withScript(createMatchingScript(matchingFilter)));
        const strategy = new FilterStrategyTestBuilder()
          .withFilter(matchingFilter)
          .withCollection(collection);
        // act
        const result = strategy.applyFilter();
        // assert
        expect(result.hasAnyMatches()).be.equal(true);
      });
    });
    describe('scriptMatches', () => {
      it('returns empty when there are no matches', () => {
        // arrange
        const strategy = new FilterStrategyTestBuilder()
          .withFilter('non matching filter')
          .withCollection(new CategoryCollectionStub());
        // act
        const result = strategy.applyFilter();
        // assert
        expect(result.scriptMatches).to.have.lengthOf(0);
      });
      describe('returns single matching script', () => {
        interface ScriptMatchTestScenario {
          readonly description: string;
          readonly filter: string;
          readonly matchingScript: Script;
        }
        const testScenarios: readonly ScriptMatchTestScenario[] = [
          {
            description: 'case-insensitive code',
            filter: 'Hello WoRLD',
            matchingScript: new ScriptStub('id').withCode('HELLO world'),
          },
          {
            description: 'case-insensitive revert code',
            filter: 'Hello WoRLD',
            matchingScript: new ScriptStub('id').withRevertCode('HELLO world'),
          },
          {
            description: 'case-insensitive name',
            filter: 'Hello WoRLD',
            matchingScript: new ScriptStub('id').withName('HELLO world'),
          },
          {
            description: 'name as it is shown, without markdown markers',
            filter: 'disable x (svc) service',
            matchingScript: new ScriptStub('id').withName('Disable **X** (`Svc`) service'),
          },
          {
            description: 'name with markdown markers',
            filter: 'x (`svc`)',
            matchingScript: new ScriptStub('id').withName('Disable X (`Svc`) service'),
          },
          {
            description: 'words of the shown name in another order',
            filter: 'service (svc) disable',
            matchingScript: new ScriptStub('id').withName('Disable X (`Svc`) service'),
          },
          {
            description: 'case-insensitive documentation',
            filter: 'MaTChing doC',
            matchingScript: new ScriptStub('id').withDocs(['unrelated docs', 'matching Docs']),
          },
        ];
        testScenarios.forEach(({
          description, filter, matchingScript,
        }) => {
          it(description, () => {
            // arrange
            const expectedMatches = [matchingScript];
            const collection = new CategoryCollectionStub()
              .withAction(new CategoryStub('matching-script-parent').withScript(matchingScript));
            const strategy = new FilterStrategyTestBuilder()
              .withFilter(filter)
              .withCollection(collection);
            // act
            const result = strategy.applyFilter();
            // assert
            expectScriptMatches(result, expectedMatches);
          });
        });
      });
      it('returns multiple matching scripts', () => {
        // arrange
        const filter = 'matching filter';
        const matchingScripts: readonly Script[] = [
          createMatchingScript(filter),
          createMatchingScript(filter),
        ];
        const expectedMatches = [...matchingScripts];
        const collection = new CategoryCollectionStub()
          .withAction(new CategoryStub('matching-scripts-parent').withScripts(...matchingScripts));
        const strategy = new FilterStrategyTestBuilder()
          .withFilter(filter)
          .withCollection(collection);
        // act
        const result = strategy.applyFilter();
        // assert
        expectScriptMatches(result, expectedMatches);
      });
    });
    describe('words in another order', () => {
      it('ignores spaces around the query', () => {
        // arrange
        // In the code, because only the phrase search looks there
        const matchingScript = new ScriptStub('matching').withName('Sync').withCode('stop onedrive');
        const strategy = new FilterStrategyTestBuilder()
          .withFilter(' stop onedrive ')
          .withCollection(createCollectionOf(matchingScript));
        // act
        const result = strategy.applyFilter();
        // assert
        expectScriptMatches(result, [matchingScript]);
      });
      it('returns only phrase matches when there are any', () => {
        // arrange
        const phraseMatch = new ScriptStub('phrase').withName('Remove OneDrive');
        const wordMatch = new ScriptStub('words').withName('OneDrive: remove files');
        const strategy = new FilterStrategyTestBuilder()
          .withFilter('remove onedrive')
          .withCollection(createCollectionOf(phraseMatch, wordMatch));
        // act
        const result = strategy.applyFilter();
        // assert
        expectScriptMatches(result, [phraseMatch]);
      });
      it('returns scripts with every word in the name', () => {
        // arrange
        const nameMatch = new ScriptStub('name').withName('Remove OneDrive');
        const strategy = new FilterStrategyTestBuilder()
          .withFilter('onedrive  remove')
          .withCollection(createCollectionOf(
            nameMatch,
            new ScriptStub('one-word').withName('Remove Edge'),
            new ScriptStub('docs').withName('Stop sync').withDocs(['Remove the OneDrive client']),
          ));
        // act
        const result = strategy.applyFilter();
        // assert
        expectScriptMatches(result, [nameMatch]);
      });
      it('returns scripts with every word in the name or documentation when no name matches', () => {
        // arrange
        const docsMatch = new ScriptStub('docs').withName('Stop sync').withDocs(['OneDrive client']);
        const strategy = new FilterStrategyTestBuilder()
          .withFilter('onedrive stop')
          .withCollection(createCollectionOf(
            docsMatch,
            new ScriptStub('one-word').withName('Stop Edge'),
          ));
        // act
        const result = strategy.applyFilter();
        // assert
        expectScriptMatches(result, [docsMatch]);
      });
      it('does not look up single words in the code', () => {
        // arrange
        const strategy = new FilterStrategyTestBuilder()
          .withFilter('onedrive stop')
          .withCollection(createCollectionOf(
            new ScriptStub('code').withName('Sync').withCode('stop onedrive'),
          ));
        // act
        const result = strategy.applyFilter();
        // assert
        expect(result.hasAnyMatches()).to.equal(false);
      });
    });
    describe('categoryMatches', () => {
      it('returns empty when there are no matches', () => {
        // arrange
        const strategy = new FilterStrategyTestBuilder()
          .withFilter('non matching filter')
          .withCollection(new CategoryCollectionStub());
        // act
        const result = strategy.applyFilter();
        // assert
        expect(result.categoryMatches).to.have.lengthOf(0);
      });
      describe('returns single matching category', () => {
        interface CategoryMatchTestScenario {
          readonly description: string;
          readonly filter: string;
          readonly matchingCategory: Category;
        }
        const testScenarios: readonly CategoryMatchTestScenario[] = [
          {
            description: 'match with case-insensitive name',
            filter: 'Hello WoRLD',
            matchingCategory: new CategoryStub('matching-script-parent').withName('HELLO world'),
          },
          {
            description: 'name as it is shown, without markdown markers',
            filter: 'disable x that',
            matchingCategory: new CategoryStub('matching-script-parent').withName('Disable `x` that'),
          },
          {
            description: 'case-sensitive documentation',
            filter: 'Hello WoRLD',
            matchingCategory: new CategoryStub('matching-script-parent').withDocs(['unrelated-docs', 'HELLO world']),
          },
        ];
        testScenarios.forEach(({
          description, filter, matchingCategory,
        }) => {
          it(description, () => {
            // arrange
            const expectedMatches = [matchingCategory];
            const collection = new CategoryCollectionStub()
              .withAction(matchingCategory);
            const strategy = new FilterStrategyTestBuilder()
              .withFilter(filter)
              .withCollection(collection);
            // act
            const result = strategy.applyFilter();
            // assert
            expectCategoryMatches(result, expectedMatches);
          });
        });
      });
      it('returns multiple matching categories', () => {
        // arrange
        const filter = 'matching filter';
        const matchingCategories: readonly Category[] = [
          createMatchingCategory(filter),
          createMatchingCategory(filter),
        ];
        const expectedMatches = [...matchingCategories];
        const collection = new CategoryCollectionStub()
          .withActions(...matchingCategories);
        const strategy = new FilterStrategyTestBuilder()
          .withFilter(filter)
          .withCollection(collection);
        // act
        const result = strategy.applyFilter();
        // assert
        expectCategoryMatches(result, expectedMatches);
      });
    });
  });
});

function createCollectionOf(...scripts: readonly ScriptStub[]): CategoryCollection {
  return new CategoryCollectionStub()
    .withAction(new CategoryStub('parent').withScripts(...scripts));
}

function createMatchingScript(
  matchingFilter: string,
): ScriptStub {
  return new ScriptStub('matching-script')
    .withCode(matchingFilter)
    .withName(matchingFilter);
}

function createMatchingCategory(
  matchingFilter: string,
): CategoryStub {
  return new CategoryStub('matching-category')
    .withName(matchingFilter)
    .withDocs([matchingFilter]);
}

function expectCategoryMatches(
  actualFilter: FilterResult,
  expectedMatches: readonly Category[],
): void {
  expect(actualFilter.hasAnyMatches()).be.equal(true);
  expectArrayEquals(actualFilter.categoryMatches, expectedMatches, {
    ignoreOrder: true,
  });
}

function expectScriptMatches(
  actualFilter: FilterResult,
  expectedMatches: readonly Script[],
): void {
  expect(actualFilter.hasAnyMatches()).be.equal(true);
  expectArrayEquals(actualFilter.scriptMatches, expectedMatches, {
    ignoreOrder: true,
  });
}

class FilterStrategyTestBuilder {
  private filter: string = `[${FilterStrategyTestBuilder.name}]filter`;

  private collection: CategoryCollection = new CategoryCollectionStub();

  public withCollection(collection: CategoryCollection): this {
    this.collection = collection;
    return this;
  }

  public withFilter(filter: string): this {
    this.filter = filter;
    return this;
  }

  public applyFilter(): ReturnType<LinearFilterStrategy['applyFilter']> {
    const strategy = new LinearFilterStrategy();
    return strategy.applyFilter(
      this.filter,
      this.collection,
    );
  }
}
