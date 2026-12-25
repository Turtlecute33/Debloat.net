/*
 * What the generator writes: the list of pages and the sitemap. Kept apart from index.mjs, which
 * writes the files as soon as it is imported, so the unit tests can import this module.
 */
import { GUIDES, renderGuidePages } from './guides.mjs';
import { SITE_ORIGIN } from './layout.mjs';
import { renderAlternativesPage, renderCollectionPage } from './pages.mjs';

const COLLECTIONS_DIRECTORY = 'src/application/collections';
const GENERATOR_DIRECTORY = 'scripts/generate-catalog-pages';

/* The files that decide what a page says. A change in llms.mjs, for example, updates no page. */
const PAGE_TEMPLATE_FILES = ['pages.mjs', 'layout.mjs', 'collection-reader.mjs']
  .map((file) => `${GENERATOR_DIRECTORY}/${file}`);

/*
 * Every page except the home page. `sourceFiles` are the files whose last commit dates the page in
 * the sitemap.
 */
export function renderPages(collections, guides = GUIDES) {
  return [
    ...collections.map((collection) => ({
      ...renderCollectionPage(collection, guides),
      sourceFiles: [`${COLLECTIONS_DIRECTORY}/${collection.file}`, ...PAGE_TEMPLATE_FILES],
    })),
    { ...renderAlternativesPage(collections, guides), sourceFiles: PAGE_TEMPLATE_FILES },
    ...renderGuidePages(collections, guides).map((page) => ({
      ...page,
      sourceFiles: [`${GENERATOR_DIRECTORY}/guides.mjs`],
    })),
  ];
}

export const HOME_PAGE = {
  path: '/',
  sourceFiles: ['src/presentation', COLLECTIONS_DIRECTORY],
};

/* An unknown `lastModified` is left out: Google uses these dates only if they prove accurate. */
export function renderSitemap(entries) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.map(({ path, lastModified }) => `  <url>
    <loc>${SITE_ORIGIN}${path}</loc>${lastModified ? `
    <lastmod>${lastModified}</lastmod>` : ''}
  </url>`).join('\n')}
</urlset>
`;
}
