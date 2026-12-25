import { sleep } from '@tests/shared/AsyncSleep';
import { getUrlStatus, type RequestOptions } from './Requestor';
import { groupUrlsByDomain } from './UrlDomainProcessing';
import type { FollowOptions } from './FetchFollow';
import type { UrlStatus } from './UrlStatus';

export async function getUrlStatusesInParallel(
  urls: string[],
  options?: BatchRequestOptions,
): Promise<UrlStatus[]> {
  // urls = ['https://privacy.sexy']; // Comment out this line to use a hardcoded URL for testing.
  const uniqueUrls = Array.from(new Set(urls));
  const defaultedDomainOptions: Required<DomainOptions> = {
    ...DefaultDomainOptions,
    ...options?.domainOptions,
  };
  console.log('Batch request options applied:', defaultedDomainOptions);
  const results = await request(uniqueUrls, defaultedDomainOptions, options);
  return results;
}

export interface BatchRequestOptions {
  readonly domainOptions?: Partial<DomainOptions>;
  readonly requestOptions?: Partial<RequestOptions>;
  readonly followOptions?: Partial<FollowOptions>;
}

interface DomainOptions {
  readonly sameDomainParallelize?: boolean;
  readonly sameDomainDelayInMs?: number;
  readonly timeLimitInMs?: number;
}

const DefaultDomainOptions: Required<DomainOptions> = {
  sameDomainParallelize: false,
  sameDomainDelayInMs: 3 /* sec */ * 1000,
  timeLimitInMs: Infinity,
};

function request(
  urls: string[],
  domainOptions: Required<DomainOptions>,
  options?: BatchRequestOptions,
): Promise<UrlStatus[]> {
  if (!domainOptions.sameDomainParallelize) {
    return runOnEachDomainWithDelay(
      urls,
      (url) => getUrlStatus(url, options?.requestOptions, options?.followOptions),
      domainOptions.sameDomainDelayInMs,
      domainOptions.timeLimitInMs,
    );
  }
  return Promise.all(
    urls.map((url) => getUrlStatus(url, options?.requestOptions, options?.followOptions)),
  );
}

async function runOnEachDomainWithDelay(
  urls: string[],
  action: (url: string) => Promise<UrlStatus>,
  delayInMs: number | undefined,
  timeLimitInMs: number,
): Promise<UrlStatus[]> {
  const endTime = Date.now() + timeLimitInMs;
  const grouped = groupUrlsByDomain(urls);
  const tasks = grouped.map(async (group) => {
    const results = new Array<UrlStatus>();
    /* eslint-disable no-await-in-loop, no-continue */
    for (const url of group) {
      if (Date.now() >= endTime) {
        // Reported instead of dropped, so that the results of the other URLs are not lost either.
        results.push({ url, error: 'Not requested, the time limit was reached.' });
        continue;
      }
      const status = await action(url);
      results.push(status);
      if (results.length !== group.length) {
        if (delayInMs !== undefined) {
          await sleep(delayInMs);
        }
      }
    }
    /* eslint-enable no-await-in-loop, no-continue */
    return results;
  });
  const r = await Promise.all(tasks);
  return r.flat();
}
