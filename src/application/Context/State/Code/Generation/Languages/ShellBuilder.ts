import { CodeBuilder } from '@/application/Context/State/Code/Generation/CodeBuilder';

export class ShellBuilder extends CodeBuilder {
  protected getCommentDelimiter(): string {
    return '#';
  }

  protected writeStandardOut(text: string): string {
    return `echo '${escapeForEcho(text)}'`;
  }

  protected getNewLineTerminator(): string {
    return '\n';
  }
}

export function escapeForEcho(text: string): string {
  return text
    .replace(/'/g, EscapedSingleQuote);
}

/** Reads back text written by {@link escapeForEcho}. */
export function unescapeFromEcho(escapedText: string): string {
  return escapedText
    .replaceAll(EscapedSingleQuote, '\'');
}

/* Closes the quoted string, adds a quote character and opens the string again. */
const EscapedSingleQuote = '\'\\\'\'';
