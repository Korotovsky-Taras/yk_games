import { expect, test } from '@playwright/test';
import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { makeTempDir, startPagesServer } from '../desktop/__tests__/helpers';
import { bundledVersion, closeApp, launchApp, publishVersion, tapElement } from './app';

// Главный сценарий выпуска: новую версию игры выложили на GitHub Pages,
// установленное приложение обновляется по кнопке «Абнавіць дадатак» без переустановки.

let root: string;
let server: Awaited<ReturnType<typeof startPagesServer>>;

test.beforeEach(async () => {
  root = await makeTempDir('yk-games-e2e-');
  server = await startPagesServer(path.join(root, 'pages'));
});

test.afterEach(async () => {
  await server.close();
  await rm(root, { recursive: true, force: true });
});

// Пометка версии в index.html; во время перезагрузки окна — undefined (опрос просто повторится)
const buildMark = (page: import('@playwright/test').Page) =>
  page
    .evaluate(() => document.querySelector('meta[name="e2e-build"]')?.getAttribute('content') ?? null)
    .catch(() => undefined);

test('кнопка скачивает новую версию и сразу её открывает; после перезапуска она остаётся', async () => {
  const newVersion = (await bundledVersion()) + 3_600_000; // на час новее — видно и по времени сборки на экране
  await publishVersion(path.join(root, 'pages'), newVersion, 'v2');
  const userData = path.join(root, 'userData');

  const { app, page } = await launchApp({ userData, updateUrl: server.url });
  expect(await buildMark(page)).toBeNull();
  // На главном экране видно версию и время сборки открытого бандла
  await expect(page.getByTestId('version')).toContainText('v.1.1.0 · ');
  const versionBefore = await page.getByTestId('version').textContent();

  await tapElement(page, page.getByText('Абнавіць дадатак'));

  // Окно перезагрузилось уже с новой версией
  await expect.poll(() => buildMark(page), { timeout: 15_000 }).toBe('v2');
  expect(await page.evaluate(() => window.desktop!.version())).toBe(newVersion);
  await expect(page.getByText('Запамінанні')).toBeVisible();
  await expect(page.getByTestId('version')).not.toHaveText(versionBefore!);
  await closeApp(app);

  const log = await readFile(path.join(userData, 'logs', 'main.log'), 'utf8');
  expect(log).toContain(`Переключение на версию ${newVersion}`);

  // Перезапуск без интернета — открывается скачанная версия
  await server.close();
  const restarted = await launchApp({ userData, updateUrl: server.url });
  expect(await buildMark(restarted.page)).toBe('v2');
  expect(await restarted.page.evaluate(() => window.desktop!.version())).toBe(newVersion);
  await closeApp(restarted.app);
  server = await startPagesServer(path.join(root, 'pages'));
});

test('новая версия, скачанная в фоне при запуске, открывается при следующем запуске', async () => {
  const newVersion = (await bundledVersion()) + 3_600_000; // на час новее — видно и по времени сборки на экране
  await publishVersion(path.join(root, 'pages'), newVersion, 'v2');
  const userData = path.join(root, 'userData');

  const first = await launchApp({ userData, updateUrl: server.url });
  // Текущий сеанс не перезагружается сам — дети могут играть
  await expect
    .poll(async () => (await readFile(path.join(userData, 'logs', 'main.log'), 'utf8')).includes(`Скачана версия ${newVersion}`))
    .toBe(true);
  expect(await buildMark(first.page)).toBeNull();
  await closeApp(first.app);

  const second = await launchApp({ userData, updateUrl: server.url });
  expect(await buildMark(second.page)).toBe('v2');
  await closeApp(second.app);
});

test('нет новой версии — «Апошняя версія», игра остаётся открытой', async () => {
  await publishVersion(path.join(root, 'pages'), await bundledVersion(), 'same');

  const { app, page } = await launchApp({ userData: path.join(root, 'userData'), updateUrl: server.url });
  await tapElement(page, page.getByText('Абнавіць дадатак'));

  await expect(page.getByText('Апошняя версія')).toBeVisible();
  expect(await buildMark(page)).toBeNull();
  await closeApp(app);
});

test('сервер недоступен — «Памылка абнаўлення», причина в логе, игра работает', async () => {
  const userData = path.join(root, 'userData');
  // В pages ничего не опубликовано — bundle.json отвечает 404
  const { app, page } = await launchApp({ userData, updateUrl: server.url });

  await tapElement(page, page.getByText('Абнавіць дадатак'));
  await expect(page.getByText('Памылка абнаўлення')).toBeVisible();

  await tapElement(page, page.getByText('Пазлы'));
  await expect(page.getByText('Пачаць гульню')).toBeVisible();
  await closeApp(app);

  const log = await readFile(path.join(userData, 'logs', 'main.log'), 'utf8');
  expect(log).toContain('bundle.json: HTTP 404');
});
