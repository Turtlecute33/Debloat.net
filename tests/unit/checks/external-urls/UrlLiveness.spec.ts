import { describe, expect, it } from 'vitest';
import { getUrlLiveness, UrlLiveness } from '@tests/checks/external-urls/UrlLiveness';
import type { UrlStatus } from '@tests/checks/external-urls/StatusChecker/UrlStatus';

describe('UrlLiveness', () => {
  describe('getUrlLiveness', () => {
    const scenarios: readonly {
      readonly name: string;
      readonly statuses: readonly Omit<UrlStatus, 'url'>[];
      readonly expected: UrlLiveness;
    }[] = [
      {
        name: 'a successful response is alive',
        statuses: [200, 204].map((code) => ({ code })),
        expected: UrlLiveness.Alive,
      },
      {
        name: 'a removed page is dead',
        statuses: [404, 410].map((code) => ({ code })),
        expected: UrlLiveness.Dead,
      },
      {
        name: 'a domain that does not exist is dead',
        statuses: [{ error: 'fetch failed', errorCode: 'ENOTFOUND' }],
        expected: UrlLiveness.Dead,
      },
      {
        name: 'a refusal is unverified',
        statuses: [401, 403, 406, 429, 501].map((code) => ({ code })),
        expected: UrlLiveness.Unverified,
      },
      {
        name: 'a server error is unverified',
        statuses: [500, 502, 503, 504, 530].map((code) => ({ code })),
        expected: UrlLiveness.Unverified,
      },
      {
        name: 'a failed connection is unverified',
        statuses: [
          { error: 'fetch failed', errorCode: 'ECONNRESET' },
          { error: 'fetch failed', errorCode: 'EAI_AGAIN' },
          { error: 'The operation was aborted due to timeout' },
        ],
        expected: UrlLiveness.Unverified,
      },
    ];
    scenarios.forEach(({ name, statuses, expected }) => {
      statuses.forEach((status) => {
        it(`${name}: ${status.code ?? status.errorCode ?? status.error}`, () => {
          // act
          const actual = getUrlLiveness({ url: 'https://example.com', ...status });
          // assert
          expect(actual).to.equal(expected);
        });
      });
    });
  });
});
