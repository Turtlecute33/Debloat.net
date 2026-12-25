import { describe, expect, it } from 'vitest';
import { extractMarkdownUrls } from '@tests/checks/external-urls/MarkdownUrlExtractor';

describe('MarkdownUrlExtractor', () => {
  describe('extractMarkdownUrls', () => {
    const scenarios: readonly {
      readonly name: string;
      readonly markdown: string;
      readonly expected: readonly string[];
    }[] = [
      {
        name: 'inline link',
        markdown: 'See [docs](https://example.com/docs) for more.',
        expected: ['https://example.com/docs'],
      },
      {
        name: 'reference with title',
        markdown: '[1]: https://example.com/a "Title | example.com"',
        expected: ['https://example.com/a'],
      },
      {
        name: 'autolink and HTML attribute',
        markdown: '<https://example.com/b>\n<img src="https://example.com/c.png">',
        expected: ['https://example.com/b', 'https://example.com/c.png'],
      },
      {
        name: 'inline code is ignored',
        markdown: 'Open `http://localhost:8080` first.',
        expected: [],
      },
      {
        name: 'inline code with a URL inside another URL is ignored',
        markdown: 'Use `https://archive.example/https://example.com/a`, `curl https://example.com/b`.',
        expected: [],
      },
      {
        name: 'link with inline code as its text',
        markdown: '[`file.ts`](https://example.com/file.ts)',
        expected: ['https://example.com/file.ts'],
      },
      {
        name: 'escaped ampersand in an HTML attribute',
        markdown: '<img src="https://example.com/badge?a=1&amp;b=2">',
        expected: ['https://example.com/badge?a=1&b=2'],
      },
      {
        name: 'fenced code is ignored, text around it is not',
        markdown: [
          'https://example.com/before',
          '```bash',
          'curl https://example.com/in-code',
          '```',
          '',
          '  ```',
          '  curl https://example.com/in-indented-code',
          '  ```',
          'https://example.com/after',
        ].join('\n'),
        expected: ['https://example.com/before', 'https://example.com/after'],
      },
    ];
    scenarios.forEach(({ name, markdown, expected }) => {
      it(name, () => {
        // act
        const actual = extractMarkdownUrls(markdown);
        // assert
        expect(actual).to.deep.equal(expected);
      });
    });
  });
});
