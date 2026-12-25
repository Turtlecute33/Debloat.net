import { CodeBuilder } from '@/application/Context/State/Code/Generation/CodeBuilder';

export class BatchBuilder extends CodeBuilder {
  protected getCommentDelimiter(): string {
    return '::';
  }

  protected writeStandardOut(text: string): string {
    return `echo ${escapeForEcho(text)}`;
  }

  protected escapeCommentText(text: string): string {
    /*
      `::` comments are labels, and cmd expands `%` on every line before it recognizes one, so a
      script name such as "100%~ off" aborted the whole batch file with a parse error.
    */
    return escapePercentSigns(text);
  }

  protected getNewLineTerminator(): string {
    return '\r\n';
  }
}

/*
  Outside double quotes, `^ & | < >` are cmd operators and must be escaped with `^`; inside them
  they are printed as they are, and so is a `^`, so escaping there would print a stray caret
  (`"Movies ^& TV"`). `%` is expanded everywhere, quoted or not.
*/
export function escapeForEcho(text: string): string {
  let isInsideQuotes = false;
  let escaped = '';
  for (const character of escapePercentSigns(text)) {
    if (character === '"') {
      isInsideQuotes = !isInsideQuotes;
    } else if (!isInsideQuotes && CmdOperators.has(character)) {
      escaped += '^';
    }
    escaped += character;
  }
  return escaped;
}

/** Reads back text written by {@link escapeForEcho}. */
export function unescapeFromEcho(escapedText: string): string {
  let isInsideQuotes = false;
  let text = '';
  for (let i = 0; i < escapedText.length; i++) {
    let character = escapedText[i];
    if (character === '"') {
      isInsideQuotes = !isInsideQuotes;
    } else if (character === '%' && escapedText[i + 1] === '%') {
      i++;
    } else if (character === '^' && !isInsideQuotes && i + 1 < escapedText.length) {
      i++;
      character = escapedText[i];
    }
    text += character;
  }
  return text;
}

const CmdOperators = new Set(['^', '&', '|', '<', '>']);

function escapePercentSigns(text: string): string {
  return text.replaceAll('%', '%%');
}
