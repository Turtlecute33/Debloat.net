import { describe, it, expect } from 'vitest';
import { parseSavedScript } from '@/application/Context/State/Selection/Restore/SavedScriptParser';
import { UserScriptGenerator } from '@/application/Context/State/Code/Generation/UserScriptGenerator';
import { ScriptLanguage } from '@/domain/ScriptMetadata/ScriptLanguage';
import { OperatingSystem } from '@/domain/OperatingSystem';
import { ScriptMetadataStub } from '@tests/unit/shared/Stubs/ScriptMetadataStub';
import { ScriptStub } from '@tests/unit/shared/Stubs/ScriptStub';
import { UserSelectedScript } from '@/application/Context/State/Selection/Script/UserSelectedScript';

describe('parseSavedScript', () => {
  const languages: readonly ScriptLanguage[] = [
    ScriptLanguage.batchfile,
    ScriptLanguage.shellscript,
  ];
  languages.forEach((language) => {
    describe(`reads generated code: ${ScriptLanguage[language]}`, () => {
      const testNames: Record<string, string> = {
        'plain name': 'Clear history',
        'operators outside quotes': 'Clear a & b | c < d > e ^ f',
        'operators inside double quotes': 'Remove "Movies & TV" app',
        'percent signs': 'Disable 100% of %TEMP%',
        'single quotes': 'Disable user\'s "own" app\'s data',
        'markdown and backslashes': 'Disable `CompatTelRunner.exe` in C:\\Windows',
        'starts with hyphens': '--- Clear',
        '57 characters, the longest name between hyphens': 'x'.repeat(57),
        '58 characters, the shortest name without hyphens': 'x'.repeat(58),
        '161 characters': 'x'.repeat(161),
      };
      Object.entries(testNames).forEach(([description, name]) => {
        it(description, () => {
          // arrange
          const code = generateCode(language, [{ name }]);
          // act
          const savedScript = parseSavedScript(code);
          // assert
          expect(savedScript?.language).to.equal(language);
          expect(savedScript?.headings).to.deep.equal([{ name, isReverted: false }]);
        });
      });
      it('revert state and order', () => {
        // arrange
        const expected = [
          { name: 'Second (revert) in catalog', isReverted: true },
          { name: 'First', isReverted: false },
          { name: 'Third', isReverted: true },
        ];
        // act
        const savedScript = parseSavedScript(generateCode(language, expected));
        // assert
        expect(savedScript?.headings).to.deep.equal(expected);
      });
      describe('file changed by an editor or Git', () => {
        const testChanges: Record<string, (code: string) => string> = {
          'Windows line endings': (code) => code.replace(/\r?\n/g, '\r\n'),
          'Unix line endings': (code) => code.replace(/\r?\n/g, '\n'),
          'old Mac line endings': (code) => code.replace(/\r?\n/g, '\r'),
          'byte order mark': (code) => `\uFEFF${code}`,
          'spaces at the end of lines': (code) => code.replace(/\r?\n/g, '  $&'),
        };
        Object.entries(testChanges).forEach(([description, change]) => {
          it(description, () => {
            // arrange
            const code = change(generateCode(language, [{ name: 'First' }, { name: 'Second' }]));
            // act
            const savedScript = parseSavedScript(code);
            // assert
            expect(savedScript?.headings.map((heading) => heading.name)).to.deep.equal(['First', 'Second']);
          });
        });
        it('deleted section', () => {
          // arrange
          const code = generateCode(language, [{ name: 'First' }, { name: 'Second' }, { name: 'Third' }]);
          const sectionStart = code.indexOf('execute-code (First)') + 'execute-code (First)'.length;
          const sectionEnd = code.indexOf('execute-code (Second)') + 'execute-code (Second)'.length;
          const edited = code.slice(0, sectionStart) + code.slice(sectionEnd);
          // act
          const savedScript = parseSavedScript(edited);
          // assert
          expect(savedScript?.headings.map((heading) => heading.name)).to.deep.equal(['First', 'Third']);
        });
      });
    });
  });
  describe('ignores other text', () => {
    const testScenarios: Record<string, string> = {
      'printed text without a comment before it': 'echo --- First\necho \'--- First\'',
      'comment without printed text after it': ':: First\nset x=1\n# First\nx=1',
      'printed text without hyphens': ':: First\necho First\n# First\necho \'First\'',
      'shell text in a comment of the other language': ':: First\necho \'--- First\'',
      'empty text': '',
      'binary data': String.fromCharCode(...Array.from({ length: 512 }, (_, i) => i % 256)),
    };
    Object.entries(testScenarios).forEach(([description, text]) => {
      it(description, () => {
        // act
        const savedScript = parseSavedScript(text);
        // assert
        expect(savedScript).to.equal(undefined);
      });
    });
  });
  it('reads `&` that older versions escaped inside double quotes', () => {
    // arrange
    const text = ':: Remove "Movies & TV" app\necho --- Remove "Movies ^& TV" app';
    // act
    const savedScript = parseSavedScript(text);
    // assert
    expect(savedScript?.headings).to.deep.equal([{ name: 'Remove "Movies & TV" app', isReverted: false }]);
  });
  describe('operating system in the start code', () => {
    const macOsCode = 'target_home="$(dscl . -read "/Users/$target_user" NFSHomeDirectory)"';
    const linuxCode = 'echo \'Administrator privileges are required, but sudo is unavailable.\' >&2';
    const heading = ['# Clear', 'echo \'--- Clear\''];
    const testScenarios: Record<string, {
      readonly lines: readonly string[];
      readonly expectedOs: OperatingSystem | undefined;
    }> = {
      macOS: { lines: [macOsCode, ...heading], expectedOs: OperatingSystem.macOS },
      Linux: { lines: [linuxCode, ...heading], expectedOs: OperatingSystem.Linux },
      'no start code': { lines: heading, expectedOs: undefined },
      'other start code': { lines: ['#!/usr/bin/env bash', ...heading], expectedOs: undefined },
      'two files in one': { lines: [linuxCode, macOsCode, ...heading], expectedOs: undefined },
      'code of a script': { lines: [...heading, macOsCode, ...heading], expectedOs: undefined },
    };
    Object.entries(testScenarios).forEach(([description, { lines, expectedOs }]) => {
      it(description, () => {
        // act
        const savedScript = parseSavedScript(lines.join('\n'));
        // assert
        expect(savedScript).to.not.equal(undefined);
        expect(savedScript?.startCodeOs).to.equal(expectedOs);
      });
    });
  });
  describe('header', () => {
    const headings = [':: Clear', 'echo --- Clear'];
    const testScenarios: Record<string, {
      readonly lines: readonly string[];
      readonly expectedVersion: string | undefined;
      readonly expectedDate: string | undefined;
    }> = {
      'header of this site': {
        lines: ['@echo off', ':: https://debloat.net v0.18.3 (Wed, 18 Nov 2026 16:51:23 GMT)'],
        expectedVersion: '0.18.3',
        expectedDate: '2026-11-18T16:51:23.000Z',
      },
      'header of the original project': {
        lines: ['@echo off', ':: https://privacy.sexy — v0.13.5 — Sat, 09 Mar 2024 10:20:30 GMT'],
        expectedVersion: '0.13.5',
        expectedDate: '2024-03-09T10:20:30.000Z',
      },
      'no header': {
        lines: ['@echo off'],
        expectedVersion: undefined,
        expectedDate: undefined,
      },
      'impossible date': {
        lines: [':: v1.2.3 (Sat, 99 Abc 2026 10:20:30 GMT)'],
        expectedVersion: '1.2.3',
        expectedDate: undefined,
      },
      'version and date after the header': {
        lines: ['', '', '', '', '', ':: v0.18.3 (Wed, 18 Nov 2026 16:51:23 GMT)'],
        expectedVersion: undefined,
        expectedDate: undefined,
      },
    };
    Object.entries(testScenarios).forEach(([
      description, { lines, expectedVersion, expectedDate },
    ]) => {
      it(description, () => {
        // act
        const savedScript = parseSavedScript([...lines, ...headings].join('\r\n'));
        // assert
        expect(savedScript?.version).to.equal(expectedVersion);
        expect(savedScript?.date?.toISOString()).to.equal(expectedDate);
      });
    });
  });
});

function generateCode(
  language: ScriptLanguage,
  scripts: readonly { readonly name: string, readonly isReverted?: boolean }[],
): string {
  const selectedScripts = scripts.map(({ name, isReverted }) => new UserSelectedScript(
    new ScriptStub(name).withName(name),
    isReverted ?? false,
  ));
  return new UserScriptGenerator().buildCode(
    selectedScripts,
    new ScriptMetadataStub().withLanguage(language),
  ).code;
}
