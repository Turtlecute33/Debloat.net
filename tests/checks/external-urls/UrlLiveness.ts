import type { UrlStatus } from './StatusChecker/UrlStatus';

export enum UrlLiveness {
  Alive,
  Dead,
  Unverified,
}

/*
  Only an answer that means "this page is gone" makes a link dead: the server says so (`404`,
  `410`), or the domain does not exist anymore.

  Everything else says something about the moment or about the runner, not about the page:
  - The server refuses automated clients from datacenter addresses: `401`, `403`, `406`, `429`,
    `501`. Each site's bot filter picks a different run to block.
  - The server has a bad moment: `500`, `502`, `503`, `530`, a timeout, a reset connection. GitHub
    itself answered `503` for three live files on 2026-11-29.
  Counting those as dead failed eight runs between 2026-11-09 and 2026-12-06 in which no page was
  gone.
*/
export function getUrlLiveness(status: UrlStatus): UrlLiveness {
  if (status.code !== undefined) {
    if (status.code >= 200 && status.code < 300) {
      return UrlLiveness.Alive;
    }
    return isGone(status.code) ? UrlLiveness.Dead : UrlLiveness.Unverified;
  }
  return status.errorCode === 'ENOTFOUND' ? UrlLiveness.Dead : UrlLiveness.Unverified;
}

function isGone(statusCode: number): boolean {
  return statusCode === 404 || statusCode === 410;
}
