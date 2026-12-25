import { indentText } from '@/application/Common/Text/IndentText';

export interface UrlStatus {
  readonly url: string;
  readonly error?: string;
  /** Code of the network error behind a request that got no response, such as `ENOTFOUND`. */
  readonly errorCode?: string;
  readonly code?: number;
}

export function formatUrlStatus(status: UrlStatus): string {
  return [
    `URL: ${status.url}`,
    ...status.code !== undefined ? [
      `Response code: ${status.code}`,
    ] : [],
    ...status.errorCode !== undefined ? [
      `Error code: ${status.errorCode}`,
    ] : [],
    ...status.error ? [
      `Error:\n${indentText(status.error)}`,
    ] : [],
  ].join('\n');
}
