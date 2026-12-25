import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { extractUrlsExcludingInlineCode } from './DocumentationUrlExtractor';

/** Reads the links of every Markdown file that is tracked by git. */
export function extractMarkdownFileUrls(): string[] {
  const files = execFileSync('git', ['ls-files', '-z', '--', '*.md'], { encoding: 'utf-8' })
    .split('\0')
    .filter((file) => file !== '' && existsSync(file)); // A deleted file stays listed until commit
  return files.flatMap((file) => extractMarkdownUrls(readFileSync(file, 'utf-8')));
}

export function extractMarkdownUrls(markdown: string): string[] {
  return extractUrlsExcludingInlineCode(removeCodeSpans(removeFencedCodeBlocks(markdown)))
    .map((url) => url.replaceAll('&amp;', '&')); // As written in the attributes of HTML tags
}

function removeCodeSpans(markdown: string): string {
  return markdown.replace(/(?<!`)(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)/g, '');
}

function removeFencedCodeBlocks(markdown: string): string {
  return markdown.replace(/^( *)(`{3,}|~{3,})[^\n]*\n[\s\S]*?^ *\2[`~]* *$/gm, '');
}
