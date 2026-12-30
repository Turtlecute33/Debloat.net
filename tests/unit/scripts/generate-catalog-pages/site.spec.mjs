/*
 * Renders every static page from the real collections. JavaScript and not TypeScript, because the
 * generator has no type declarations and `vue-tsc` would reject the imports.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  collectScripts, OPERATING_SYSTEMS, readCollection,
} from '../../../../scripts/generate-catalog-pages/collection-reader.mjs';
import {
  findCategory, findScripts, getAppName, GUIDES, renderBuilderLink,
} from '../../../../scripts/generate-catalog-pages/guides.mjs';
import { SITE_ORIGIN } from '../../../../scripts/generate-catalog-pages/layout.mjs';
import { renderLlmsTxt } from '../../../../scripts/generate-catalog-pages/llms.mjs';
import { renderNotFoundPage } from '../../../../scripts/generate-catalog-pages/pages.mjs';
import {
  HOME_PAGE, renderPages, renderSitemap,
} from '../../../../scripts/generate-catalog-pages/site.mjs';

const HUB_GUIDE_PATH = '/debloat-windows-11/';
const FORBIDDEN_STRUCTURED_DATA = /FAQPage|HowTo|aggregateRating|"review"/i;

const collections = await Promise.all(OPERATING_SYSTEMS.map(
  (operatingSystem) => readCollection(resolve('src/application/collections'), operatingSystem),
));
const [windows] = collections;

/* Tests the guide support with guides of more than one system. */
const EXAMPLE_GUIDES = [
  {
    path: HUB_GUIDE_PATH,
    system: 'windows',
    label: 'Example hub guide',
    title: 'Example hub guide title',
    description: 'Example hub guide description',
    h1: 'Example hub guide heading',
    datePublished: '2026-01-02',
    reviewed: '2026-02-03',
    renderBody: (collection) => `<p>${collection.name}: <a href="/windows/#remove-bloatware">list</a></p>`,
  },
  {
    path: '/example-linux-guide/',
    system: 'linux',
    label: 'Example Linux guide',
    title: 'Example Linux guide title',
    description: 'Example Linux guide description',
    h1: 'Example Linux guide heading',
    datePublished: '2026-01-02',
    reviewed: '2026-02-03',
    renderBody: () => '<p>Example</p>',
  },
];

describe('generate-catalog-pages', () => {
  [
    { description: 'published pages', guides: GUIDES },
    { description: 'pages with example guides', guides: EXAMPLE_GUIDES },
  ].forEach(({ description, guides }) => {
    describe(description, () => {
      const pages = parsePages(renderPages(collections, guides));

      it('have one heading of the first level each', () => {
        const headingCounts = pages.map((page) => [page.path, page.document.querySelectorAll('h1').length]);
        expect(headingCounts).to.deep.equal(pages.map((page) => [page.path, 1]));
      });

      it('have unique titles and descriptions', () => {
        const titles = pages.map((page) => page.document.title);
        const descriptions = pages.map((page) => getMeta(page, 'description'));
        expect(new Set(titles).size).to.equal(pages.length);
        expect(new Set(descriptions).size).to.equal(pages.length);
      });

      it('have valid structured data without unsupported types', () => {
        pages.forEach((page) => {
          const json = page.document.querySelector('script[type="application/ld+json"]').textContent;
          expect(JSON.parse(json)['@graph'].length, page.path).to.be.greaterThan(1);
          expect(json, page.path).not.to.match(FORBIDDEN_STRUCTURED_DATA);
        });
      });

      it('show names without markdown markers', () => {
        pages.forEach((page) => {
          expect(page.document.querySelector('main').textContent, page.path).not.to.match(/`|\*\*/);
        });
      });
      it('have unique ids', () => {
        pages.forEach((page) => {
          const ids = [...page.document.querySelectorAll('[id]')].map((element) => element.id);
          expect(findDuplicates(ids), page.path).to.deep.equal([]);
        });
      });

      it('link only to pages and sections that exist', () => {
        expect(findBrokenLinks([...pages, parseNotFoundPage(guides)], pages)).to.deep.equal([]);
      });

      it('are all in the sitemap', () => {
        const sitemap = renderSitemap([HOME_PAGE, ...pages]);
        pages.forEach((page) => {
          expect(sitemap).to.include(`<loc>${SITE_ORIGIN}${page.path}</loc>`);
        });
      });
    });
  });

  it('writes no placeholder into a title', () => {
    const [windowsPage] = parsePages(renderPages(collections));
    expect(windowsPage.document.title).to.include(`${windows.totalScripts} tweaks`);
  });

  describe('home page footer', () => {
    const footer = readFileSync(resolve('src/presentation/components/TheFooter/TheFooter.vue'), 'utf8');
    const paths = renderPages(collections).map((page) => page.path);

    it('links only to generated pages', () => {
      const linkedPaths = [...footer.matchAll(/\{ path: '([^']+)'/g)].map(([, path]) => `/${path}`);
      expect(linkedPaths).to.have.length.greaterThan(0);
      expect(linkedPaths.filter((path) => !paths.includes(path))).to.deep.equal([]);
    });

    it('links to the Windows 11 guide once it exists', () => {
      expect(footer.includes(`path: '${HUB_GUIDE_PATH.slice(1)}'`))
        .to.equal(paths.includes(HUB_GUIDE_PATH));
    });
  });

  describe('guides', () => {
    const pages = parsePages(renderPages(collections, EXAMPLE_GUIDES));
    const getPage = (path) => pages.find((page) => page.path === path);

    it('are linked from the footer of every page', () => {
      [...pages, parseNotFoundPage(EXAMPLE_GUIDES)].forEach((page) => {
        EXAMPLE_GUIDES.forEach((guide) => {
          expect(page.document.querySelector(`footer a[href="${guide.path}"]`), page.path).not.to.equal(null);
        });
      });
    });

    it('are linked from the catalog page of their system only', () => {
      const isLinked = (path) => getPage(path).document.querySelector(`main a[href="${HUB_GUIDE_PATH}"]`) !== null;
      expect(isLinked('/windows/')).to.equal(true);
      expect(isLinked('/linux/')).to.equal(false);
    });

    it('put only the hub guide in the masthead', () => {
      const links = [...getPage('/windows/').document.querySelectorAll('header a')]
        .map((link) => link.getAttribute('href'));
      expect(links).to.include(HUB_GUIDE_PATH);
      expect(links).not.to.include('/example-linux-guide/');
    });

    it('show the date of the last check and use it in the structured data', () => {
      const { document } = getPage(HUB_GUIDE_PATH);
      const article = JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)['@graph']
        .find((node) => node['@type'] === 'Article');
      expect(document.querySelector('.checked').textContent).to.equal('Last checked on 3 February 2026');
      expect(article.dateModified).to.equal('2026-02-03');
      expect(article.datePublished).to.equal('2026-01-02');
    });

    it('are listed in llms.txt', () => {
      const llmsTxt = renderLlmsTxt(collections, pages, EXAMPLE_GUIDES);
      expect(llmsTxt).to.include('## Guides');
      expect(llmsTxt).to.include(`(${SITE_ORIGIN}${HUB_GUIDE_PATH})`);
    });

    it('leave no empty section in llms.txt when there are none', () => {
      const llmsTxt = renderLlmsTxt(collections, renderPages(collections, []), []);
      expect(llmsTxt).not.to.include('## Guides');
    });
  });

  describe('findScripts', () => {
    it('returns the scripts in the given order', () => {
      const names = windows.categories.flatMap((category) => collectScripts(category))
        .slice(0, 2)
        .map((script) => script.name)
        .reverse();
      expect(findScripts(windows, names).map((script) => script.name)).to.deep.equal(names);
    });
    it('throws on an unknown name', () => {
      expect(() => findScripts(windows, ['No such script'])).to.throw('No such script');
    });
    it('throws when a script has another tier than expected', () => {
      const script = windows.categories.flatMap((category) => collectScripts(category))
        .find((candidate) => candidate.recommendation.key === 'none');
      expect(findScripts(windows, [script.name], 'none')).to.deep.equal([script]);
      expect(() => findScripts(windows, [script.name], 'standard')).to.throw(script.name);
    });
  });

  describe('findCategory', () => {
    it('returns the category at the end of the path', () => {
      const parent = windows.categories.find((category) => category.subCategories.length > 0);
      const [child] = parent.subCategories;
      expect(findCategory(windows, [parent.name, child.name])).to.equal(child);
    });
    it('throws on an unknown step', () => {
      expect(() => findCategory(windows, [windows.categories[0].name, 'No such category']))
        .to.throw('No such category');
    });
  });

  describe('renderBuilderLink', () => {
    it('links to the builder at a search', () => {
      expect(renderBuilderLink(windows, 'Click to Do', 'Tweak'))
        .to.equal('<a href="/?os=windows&amp;search=Click%20to%20Do">Tweak</a>');
    });
    it('throws when the search finds no name', () => {
      expect(() => renderBuilderLink(windows, 'no such tweak', 'Tweak')).to.throw('no such tweak');
    });
  });

  describe('published guides', () => {
    const guidePages = parsePages(renderPages(collections))
      .filter((page) => GUIDES.some((guide) => guide.path === page.path));

    it('link to each other, to the catalog of their system and to the builder', () => {
      guidePages.forEach((page) => {
        const links = [...page.document.querySelectorAll('main a[href]')]
          .map((link) => link.getAttribute('href').replace(/[?#].*$/, ''));
        const { system } = GUIDES.find((guide) => guide.path === page.path);
        const otherGuides = GUIDES.map((guide) => guide.path).filter((path) => path !== page.path);
        expect(links, page.path).to.include.members([...otherGuides, `/${system}/`, '/']);
      });
    });

    it('list the sources of their facts', () => {
      guidePages.forEach((page) => {
        const sources = page.document.querySelectorAll('main a[href^="https://"][rel="noopener"]');
        expect(sources.length, page.path).to.be.greaterThan(1);
      });
    });

    it('have a column heading in each cell of a table that is stacked on phones', () => {
      const cells = guidePages.flatMap((page) => [...page.document.querySelectorAll('.table--stacked td')]);
      expect(cells).to.have.length.greaterThan(0);
      cells.forEach((cell) => {
        const headings = [...cell.closest('table').querySelectorAll('thead th')];
        expect(cell.dataset.label).to.equal(headings[cell.cellIndex].textContent);
      });
    });

    it('put every app of the catalog into one group of the bloatware list only', () => {
      const { document } = guidePages.find((page) => page.path === '/windows-11-bloatware-list/');
      const names = [
        ...document.querySelectorAll('.names li'),
        ...document.querySelectorAll('.table tbody th'),
      ].map((element) => element.textContent);
      const text = document.querySelector('main').textContent;
      const apps = collectScripts(findCategory(windows, ['Remove bloatware', 'Remove Windows apps']))
        .filter((script) => script.name.startsWith('Remove ')) // The others do not remove an app
        .map((script) => getAppName(script.name).replace(/ \([^)]*\)$/, ''));
      expect(names).to.have.length.greaterThan(0);
      expect(findDuplicates(names)).to.deep.equal([]);
      expect(apps).to.have.length.greaterThan(0);
      expect(apps.filter((app) => !text.includes(app))).to.deep.equal([]);
      expect(names.filter((name) => name.startsWith('automatic '))).to.deep.equal([]);
    });
  });

  describe('renderSitemap', () => {
    it('writes the date of a page', () => {
      expect(renderSitemap([{ path: '/', lastModified: '2026-02-03' }])).to.include('<lastmod>2026-02-03</lastmod>');
    });
    it('leaves out an unknown date', () => {
      expect(renderSitemap([{ path: '/' }])).not.to.include('lastmod');
    });
  });

  it('keeps the 404 page out of search results', () => {
    const page = parseNotFoundPage(GUIDES);
    expect(getMeta(page, 'robots')).to.equal('noindex');
    expect(page.document.querySelector('link[rel="canonical"], meta[property="og:url"], script')).to.equal(null);
  });
});

function parsePages(pages) {
  return pages.map((page) => ({ ...page, document: parseHtml(page.html) }));
}

function parseNotFoundPage(guides) {
  return { path: '/404.html', document: parseHtml(renderNotFoundPage(collections, guides)) };
}

function parseHtml(html) {
  return new DOMParser().parseFromString(html, 'text/html');
}

function getMeta(page, name) {
  return page.document.querySelector(`meta[name="${name}"]`).getAttribute('content');
}

function findDuplicates(values) {
  return values.filter((value, index) => values.indexOf(value) !== index);
}

/* External links, the builder at '/' (with or without a query) and files are not checked. */
function findBrokenLinks(sourcePages, targetPages) {
  return sourcePages.flatMap((page) => [...page.document.querySelectorAll('a[href]')]
    .map((link) => new URL(link.getAttribute('href'), `${SITE_ORIGIN}${page.path}`))
    .filter((url) => url.origin === SITE_ORIGIN && url.pathname !== '/')
    .filter((url) => {
      const target = targetPages.find((candidate) => candidate.path === url.pathname);
      return !target || (url.hash && !target.document.getElementById(url.hash.slice(1)));
    })
    .map((url) => `${page.path} -> ${url.pathname}${url.hash}`));
}
