/*
 * Build-time generation of the static catalog and article pages, the 404 page, the sitemap, and
 * the `llms.txt` / `llms-full.txt` summaries for AI answer engines (see llms.mjs).
 *
 * Why static HTML written into `dist-web` rather than routes in the SPA: GitHub Pages has no
 * rewrite rules, so client-side routing needs the `404.html` trick, and that serves an HTTP 404
 * status before any JavaScript runs, which is what a crawler records. A real directory with an
 * `index.html` answers 200. These pages also carry no JavaScript at all, so they do not inherit the
 * app's mount cost.
 *
 * Runs after `vite build` (which empties the output directory) and is independent of
 * `scripts/prerender.mjs`, which only rewrites the app's own index.html.
 */
import { execFile } from 'node:child_process';
import { writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import distDirs from '../../dist-dirs.json' with { type: 'json' };
import { OPERATING_SYSTEMS, readCollection } from './collection-reader.mjs';
import { renderNotFoundPage } from './pages.mjs';
import { GUIDES } from './guides.mjs';
import { HOME_PAGE, renderPages, renderSitemap } from './site.mjs';
import { renderLlmsFullTxt, renderLlmsTxt } from './llms.mjs';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..');
const DIST_DIR = resolve(ROOT, distDirs.web);
const COLLECTIONS_DIR = join(ROOT, 'src/application/collections');

/* Dates the full tweak index, so take it from the build. Defaults to now. */
function today(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

/*
 * The day of the last commit that changed one of the files, or `undefined` if git cannot tell, for
 * example in a source download without a repository. It needs the full history: in a shallow clone
 * every file looks as if the latest commit changed it (see `fetch-depth` in deploy.pages.yaml).
 */
async function readLastCommitDate(files) {
  try {
    const { stdout } = await promisify(execFile)(
      'git',
      ['log', '-1', '--format=%cs', '--', ...files],
      { cwd: ROOT },
    );
    return stdout.trim() || undefined;
  } catch {
    return undefined;
  }
}

async function writePage(path, html) {
  const directory = join(DIST_DIR, path);
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, 'index.html'), html, 'utf8');
  return Buffer.byteLength(html);
}

async function writeTextFile(fileName, text) {
  await writeFile(join(DIST_DIR, fileName), text, 'utf8');
  console.log(`Wrote /${fileName.padEnd(29)} ${(Buffer.byteLength(text) / 1024).toFixed(0)} KB`);
}

async function generate() {
  if (!existsSync(join(DIST_DIR, 'index.html'))) {
    throw new Error(`Build output not found in ${DIST_DIR}. Run \`npm run build\` first.`);
  }
  const collections = [];
  for (const operatingSystem of OPERATING_SYSTEMS) {
    collections.push(await readCollection(COLLECTIONS_DIR, operatingSystem));
  }
  const pages = renderPages(collections);
  for (const page of pages) {
    const bytes = await writePage(page.path, page.html);
    console.log(`Wrote ${page.path.padEnd(30)} ${(bytes / 1024).toFixed(0)} KB`);
  }
  /* Not in the sitemap, and a file of its own: GitHub Pages looks for exactly this name. */
  await writeTextFile('404.html', renderNotFoundPage(collections, GUIDES));
  const sitemapEntries = await Promise.all([HOME_PAGE, ...pages].map(async (page) => ({
    path: page.path,
    lastModified: await readLastCommitDate(page.sourceFiles),
  })));
  await writeFile(join(DIST_DIR, 'sitemap.xml'), renderSitemap(sitemapEntries), 'utf8');
  console.log(`Wrote /sitemap.xml with ${sitemapEntries.length} URLs.`);
  await writeTextFile('llms.txt', renderLlmsTxt(collections, pages));
  await writeTextFile('llms-full.txt', renderLlmsFullTxt(collections, today()));
  const totalScripts = collections.reduce((sum, collection) => sum + collection.totalScripts, 0);
  console.log(
    `Indexed ${totalScripts} scripts: `
    + `${collections.map((c) => `${c.totalScripts} ${c.name}`).join(', ')}.`,
  );
}

generate().catch((error) => {
  console.error('Catalog page generation failed:', error);
  process.exit(1);
});
