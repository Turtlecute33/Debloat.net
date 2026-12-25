import { describe, it, expect } from 'vitest';
import { OperatingSystem } from '@/domain/OperatingSystem';
import { readRequestedOperatingSystem, readRequestedSearch } from '@/application/Context/RequestedOperatingSystem';

describe('RequestedOperatingSystem', () => {
  describe('readRequestedOperatingSystem', () => {
    describe('reads the operating system the static catalog pages link to', () => {
      const testScenarios: readonly {
        readonly description: string;
        readonly search: string;
        readonly expected: OperatingSystem;
      }[] = [
        { description: 'windows', search: '?os=windows', expected: OperatingSystem.Windows },
        { description: 'macos', search: '?os=macos', expected: OperatingSystem.macOS },
        { description: 'linux', search: '?os=linux', expected: OperatingSystem.Linux },
        { description: 'uppercase slug', search: '?os=Windows', expected: OperatingSystem.Windows },
        { description: 'mixed case slug', search: '?os=macOS', expected: OperatingSystem.macOS },
        {
          description: 'alongside other parameters',
          search: '?utm_source=github&os=linux',
          expected: OperatingSystem.Linux,
        },
      ];
      testScenarios.forEach(({ description, search, expected }) => {
        it(description, () => {
          // act
          const actual = readRequestedOperatingSystem(search);
          // assert
          expect(actual).to.equal(expected);
        });
      });
    });
    describe('falls back to detection', () => {
      const testScenarios: readonly {
        readonly description: string;
        readonly search: string | undefined;
      }[] = [
        { description: 'no query string', search: undefined },
        { description: 'empty query string', search: '' },
        { description: 'unrelated parameters only', search: '?ref=hn' },
        { description: 'empty value', search: '?os=' },
        { description: 'unsupported operating system', search: '?os=android' },
        { description: 'operating system without a collection', search: '?os=freebsd' },
        { description: 'nonsense value', search: '?os=%20%20' },
        /*
         * `Object.prototype` keys must not resolve through the slug lookup. Without a
         * null-prototype or own-property guard, `?os=constructor` would return a function.
         */
        { description: 'prototype key as value', search: '?os=constructor' },
        { description: 'prototype method as value', search: '?os=toString' },
      ];
      testScenarios.forEach(({ description, search }) => {
        it(description, () => {
          // act
          const actual = readRequestedOperatingSystem(search);
          // assert
          expect(actual).to.equal(undefined);
        });
      });
    });
  });
  describe('readRequestedSearch', () => {
    const testScenarios: readonly {
      readonly description: string;
      readonly search: string | undefined;
      readonly expected: string | undefined;
    }[] = [
      { description: 'plain word', search: '?os=windows&search=recall', expected: 'recall' },
      { description: 'encoded words', search: '?search=click%20to+do', expected: 'click to do' },
      { description: 'surrounding spaces', search: '?search=%20recall%20', expected: 'recall' },
      { description: 'too long value', search: `?search=${'a'.repeat(500)}`, expected: 'a'.repeat(100) },
      { description: 'markup is kept as text', search: '?search=%3Cb%3E', expected: '<b>' },
      { description: 'first of several values', search: '?search=one&search=two', expected: 'one' },
      { description: 'no query string', search: undefined, expected: undefined },
      { description: 'no search parameter', search: '?os=windows', expected: undefined },
      { description: 'empty value', search: '?search=', expected: undefined },
      { description: 'only spaces', search: '?search=%20%20', expected: undefined },
    ];
    testScenarios.forEach(({ description, search, expected }) => {
      it(description, () => {
        // act
        const actual = readRequestedSearch(search);
        // assert
        expect(actual).to.equal(expected);
      });
    });
  });
});
