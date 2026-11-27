import { _electron as electron, ElectronApplication, Locator, Page } from '@playwright/test';
import { cp, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeManifest } from '../scripts/bundle-manifest.mjs';

// Запуск десктоп-приложения для e2e: скрытое окно, своя папка данных, свой «сервер обновлений»

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const DIST = path.join(ROOT, 'dist');

export async function launchApp(options: { userData: string; updateUrl: string }) {
  const app = await electron.launch({
    args: [ROOT],
    env: { ...process.env, YK_E2E: '1', YK_USER_DATA: options.userData, YK_UPDATE_URL: options.updateUrl },
  });
  const page = await app.firstWindow();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByText('Запамінанні').waitFor();
  return { app, page };
}

export async function closeApp(app: ElectronApplication) {
  // Приложение могло уже закрыться само (тест кнопки выхода)
  await app.close().catch(() => {});
}

/** Версия игры из bundle.json собранного dist/ */
export async function bundledVersion() {
  return JSON.parse(await readFile(path.join(DIST, 'bundle.json'), 'utf8')).version as number;
}

/**
 * «Публикует» новую версию игры: копия dist/ с пометкой в index.html и изменённым файлом.
 * Так же выглядит обычный выпуск, когда поменяли картинку и сделали npm run deploy.
 */
export async function publishVersion(dir: string, version: number, mark: string) {
  await cp(DIST, dir, { recursive: true });
  const indexPath = path.join(dir, 'index.html');
  const html = await readFile(indexPath, 'utf8');
  await writeFile(indexPath, html.replace('<head>', `<head><meta name="e2e-build" content="${mark}">`));
  return writeManifest(dir, version);
}

// --- настоящие касания через DevTools-протокол Chromium (pointerType === 'touch') ---

type Point = { x: number; y: number };

async function cdp(page: Page) {
  return page.context().newCDPSession(page);
}

export async function touchTap(page: Page, point: Point) {
  const session = await cdp(page);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...point, id: 1 }] });
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  // Окно могло закрыться от этого касания (кнопка выхода)
  await session.detach().catch(() => {});
}

export async function touchDrag(page: Page, from: Point, to: Point, steps = 12) {
  const session = await cdp(page);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...from, id: 1 }] });
  for (let i = 1; i <= steps; i++) {
    const x = from.x + ((to.x - from.x) * i) / steps;
    const y = from.y + ((to.y - from.y) * i) / steps;
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y, id: 1 }] });
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  // Окно могло закрыться от этого касания (кнопка выхода)
  await session.detach().catch(() => {});
}

/** Касание по центру элемента — как click() в Playwright, ждём, пока элемент перестанет двигаться (анимации) */
export async function tapElement(page: Page, locator: Locator) {
  await locator.waitFor({ state: 'visible' });
  let box = await locator.boundingBox();
  for (let i = 0; i < 50; i++) {
    await page.waitForTimeout(50);
    const next = await locator.boundingBox();
    if (box && next && next.x === box.x && next.y === box.y) break;
    box = next;
  }
  if (!box) throw new Error('Элемент не виден');
  await touchTap(page, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
}
