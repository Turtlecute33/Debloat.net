import { readFile } from 'node:fs/promises';
import puppeteer from 'puppeteer';

/*
  Chrome draws the PNG files, as in generate-og-image.mjs. ImageMagick would need an SVG delegate
  for it, and which one it finds differs between machines.
*/
export async function renderPngIcons(sourceSvgFile, icons) {
  const svg = await readFile(sourceSvgFile, 'base64');
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
  try {
    const page = await browser.newPage();
    for (const {
      targetFile, size, logoSize, background,
    } of icons) {
      /* eslint-disable no-await-in-loop */
      await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
      await page.setContent(`<!DOCTYPE html><style>
        body { display: grid; place-items: center; height: 100vh; margin: 0; background: ${background}; }
      </style><img src="data:image/svg+xml;base64,${svg}" width="${logoSize}" height="${logoSize}">`, { waitUntil: 'load' });
      await page.screenshot({ path: targetFile, type: 'png', omitBackground: background === 'transparent' });
      /* eslint-enable no-await-in-loop */
      console.log(`Created ${size}x${size} PNG at ${targetFile}`);
    }
  } finally {
    await browser.close();
  }
}
