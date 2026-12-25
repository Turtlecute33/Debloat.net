import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('index.html', () => {
  const html = readFileSync(resolve('src/presentation/index.html'), 'utf-8');

  it('keeps the query string and hash of the address out of the analytics', () => {
    expect(html).to.include("s.dataset.excludeSearch = 'true';");
    expect(html).to.include("s.dataset.excludeHash = 'true';");
  });

  it('has valid structured data without hidden questions and answers', () => {
    // arrange
    const [, json] = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/) ?? [];
    // act
    const types = JSON.parse(json)['@graph'].map((node: { readonly '@type': string }) => node['@type']);
    // assert
    expect(types).to.deep.equal(['WebApplication', 'WebSite']);
  });

  it('describes the page with the same text everywhere', () => {
    const contents = [...html.matchAll(/<meta (?:name|property)="(?:og:|twitter:)?description"\s+content="([^"]+)"/g)]
      .map(([, content]) => content);
    expect(contents).to.have.lengthOf(3);
    expect(new Set(contents).size).to.equal(1);
  });
});
